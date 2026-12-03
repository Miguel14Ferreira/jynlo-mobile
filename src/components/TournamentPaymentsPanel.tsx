import React,{useEffect,useRef,useState} from 'react';
import {Alert,AppState,Linking,Pressable,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import {t,useLanguage} from '../lib/i18n';
import {Button} from './UI';
import {C} from '../lib/theme';
import {phoneLabel,type PaymentMethod} from '../lib/session-payments-api';
import {claimTournamentPayment,confirmTournamentPayment,refundTournamentPayment,refundTournamentTeam,setTournamentPayment,tournamentCheckout,tournamentPayments,type TournamentPayments} from '../lib/tournament-payments-api';
import {stripeFeeExample,useOnlinePayments} from './OnlinePaymentChoice';
import {onlinePaymentOnboardingTo} from '../lib/session-payments-api';
import {formatPrice,parsePrice,priceField} from '../lib/venue-jynlo-booking.cjs';
import {bookingError} from './VenueJynloBooking';
import IbanDetails from './IbanDetails';
import {groupIban,normaliseIban,validIban} from '../lib/iban';

/** Tournament entry fee: organisers choose MB WAY to their number or in person; players mark it paid. */
export default function TournamentPaymentsPanel({communityId,tournamentId,token,entryType}:{communityId:number;tournamentId:number;token:string;entryType?:string|null}){
 const {language}=useLanguage();
 const [data,setData]=useState<TournamentPayments|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [fee,setFee]=useState(''),[phone,setPhone]=useState(''),[method,setMethod]=useState<PaymentMethod|null>(null);
 const [iban,setIban]=useState(''),[ibanHolder,setIbanHolder]=useState('');
 const identity=useRef('');
 const awaitingReturn=useRef(false);
 const online=useOnlinePayments(data?.organiser?token:null);
 // Back from Stripe: the webhook usually lands within seconds, so read it again.
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state!=='active'||!awaitingReturn.current)return;
   awaitingReturn.current=false;
   const key=identity.current;
   const refresh=()=>tournamentPayments(communityId,tournamentId,token).then(r=>{if(identity.current===key)apply(r);}).catch(()=>{});
   void refresh();setTimeout(()=>void refresh(),4000);setTimeout(()=>void refresh(),10000);
  });
  return()=>sub.remove();
 },[communityId,tournamentId,token]);
 async function openStripe(action:()=>Promise<{url:string}>){
  if(busy)return;
  setBusy(true);setError('');
  try{const link=await action();if(link?.url?.startsWith('https://')){awaitingReturn.current=true;await Linking.openURL(link.url);}}
  catch(e){setError(bookingError(e,t('Não foi possível abrir o pagamento. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 function askRefundTeam(teamId:number,name:string){
  Alert.alert(t('Devolver pagamento'),t('O valor volta para a equipa {team}. A comissão da Stripe não é devolvida.',{team:name}),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Devolver'),style:'destructive',onPress:()=>void run(()=>refundTournamentTeam(communityId,tournamentId,token,teamId))}]);
 }
 function askRefund(username:string){
  Alert.alert(t('Devolver pagamento'),t('O valor volta para {user}. A comissão da Stripe não é devolvida.',{user:username}),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Devolver'),style:'destructive',onPress:()=>void run(()=>refundTournamentPayment(communityId,tournamentId,token,username))}]);
 }
 useEffect(()=>{
  const key=communityId+'|'+tournamentId+'|'+token;identity.current=key;setData(null);setError('');
  tournamentPayments(communityId,tournamentId,token).then(r=>{if(identity.current===key)apply(r);}).catch(()=>{/* optional panel */});
 },[communityId,tournamentId,token]);
 function apply(r:TournamentPayments){
  setData(r);
  if(r.organiser){
   if(r.method)setMethod(r.method);
   if(r.mbwayPhone)setPhone(phoneLabel(r.mbwayPhone));
   if(r.iban)setIban(groupIban(r.iban));
   if(r.ibanHolder)setIbanHolder(r.ibanHolder);
   if(r.entryFeeCents!==null)setFee(priceField(r.entryFeeCents));
  }
 }
 async function run(action:()=>Promise<TournamentPayments>){
  if(busy)return;
  const key=identity.current;setBusy(true);setError('');
  try{const r=await action();if(identity.current===key)apply(r);}
  catch(e){if(identity.current===key)setError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 function save(){
  const cents=parsePrice(fee);
  if(cents===undefined){setError(t('Indica o preço em euros, por exemplo 24 ou 24,50.'));return;}
  if(method==='TRANSFER'&&!validIban(iban)){setError(t('IBAN inválido. Confirma se o copiaste bem.'));return;}
  if(method==='TRANSFER'&&ibanHolder.trim().length<2){setError(t('Indica o nome do titular da conta.'));return;}
  void run(()=>setTournamentPayment(communityId,tournamentId,token,cents,method,method==='MBWAY'?phone.trim():null,
   method==='TRANSFER'?normaliseIban(iban):null,method==='TRANSFER'?ibanHolder.trim():null));
 }
 if(!data||(!data.organiser&&!data.method))return null;
 const teamEntry=!!data.perTeam||entryType==='TEAM';
 const price=formatPrice(data.entryFeeCents,language);
 return <View style={styles.panel} accessibilityLabel={t('Inscrição')}>
  <View style={styles.head}>
   <Text style={styles.title}>💶 {t('Inscrição')}{price?' · '+price:''}</Text>
   {data.method&&data.playerCount?<Text style={styles.count}>{t('{a} de {b} pagos',{a:data.confirmedCount,b:data.playerCount})}</Text>:null}
  </View>
  {data.organiser?<>
   <Text style={styles.label}>{teamEntry?t('Valor da inscrição por equipa (€)'):t('Valor da inscrição por jogador (€)')}</Text>
   <TextInput value={fee} onChangeText={setFee} placeholder="10" placeholderTextColor={C.muted} keyboardType="decimal-pad"
    maxLength={8} editable={!busy} style={styles.input} accessibilityLabel={t('Valor da inscrição por jogador (€)')}/>
   <Text style={styles.label}>{t('Como se paga a inscrição?')}</Text>
   <View style={styles.row}>
    <Choice label={t('📱 MB WAY')} selected={method==='MBWAY'} disabled={busy} onPress={()=>setMethod('MBWAY')}/>
    <Choice label={'🤝 '+t('No local')} selected={method==='IN_PERSON'} disabled={busy} onPress={()=>setMethod('IN_PERSON')}/>
    <Choice label={'🏦 '+t('Transferência (fora da app)')} selected={method==='TRANSFER'} disabled={busy} onPress={()=>setMethod('TRANSFER')}/>
    <Choice label={'💳 '+t('Na app (MB WAY ou cartão)')} selected={method==='ONLINE'} disabled={busy} onPress={()=>setMethod('ONLINE')}/>
   </View>
   {method==='ONLINE'?<>
    <Text style={styles.muted}>{teamEntry
     ?t('O capitão de cada equipa paga a inscrição da equipa. A equipa só fica inscrita depois de pagar, e o calendário só se gera com todas as equipas pagas. O dinheiro vai direto para a tua conta Stripe.')
     :t('Cada jogador paga ao inscrever-se e a inscrição só fica confirmada depois de pagar. O dinheiro vai direto para a tua conta Stripe.')}</Text>
    <Text style={styles.fee}>💸 {t('A Stripe cobra 1,5% + 0,25 € por cada pagamento. Exemplo: numa inscrição de {price}, a Stripe fica com {fee} e recebes {net}. Se devolveres um pagamento, a comissão não é reembolsada. A Jynlo não cobra nada.',stripeFeeExample(fee||10))}</Text>
    {online&&!online.chargesEnabled?<>
     <Text style={styles.warn}>⚠️ {t('Para receberes na app precisas de uma conta Stripe (gratuita). Cria-a uma vez e depois volta aqui.')}</Text>
     <Button title={t('Ativar pagamentos na app')+' ↗'} disabled={busy} onPress={()=>void openStripe(()=>onlinePaymentOnboardingTo('/menu/edit-profile',token))}/>
    </>:null}
   </>:null}
   {method==='TRANSFER'?<>
    <Text style={styles.label}>{t('IBAN que recebe')}</Text>
    <TextInput value={iban} onChangeText={setIban} placeholder="PT50 0000 0000 0000 0000 0000 0" placeholderTextColor={C.muted}
     autoCapitalize="characters" autoCorrect={false} maxLength={42} editable={!busy} style={styles.input} accessibilityLabel={t('IBAN que recebe')}/>
    <Text style={styles.label}>{t('Nome do titular da conta')}</Text>
    <TextInput value={ibanHolder} onChangeText={setIbanHolder} autoComplete="name" maxLength={70} editable={!busy} style={styles.input} accessibilityLabel={t('Nome do titular da conta')}/>
    <Text style={styles.muted}>{t('Só os jogadores inscritos no torneio veem o IBAN.')}</Text>
   </>:null}
   {method==='MBWAY'?<>
    <Text style={styles.label}>{t('Número MB WAY que recebe os pagamentos')}</Text>
    <TextInput value={phone} onChangeText={setPhone} placeholder="912 345 678" placeholderTextColor={C.muted}
     keyboardType="phone-pad" autoComplete="tel" maxLength={20} editable={!busy} style={styles.input} accessibilityLabel={t('Número MB WAY')}/>
    <Text style={styles.muted}>{t('Só os jogadores inscritos no torneio veem este número.')}</Text>
   </>:null}
   <Button title={t('Guardar')} disabled={busy||!method} onPress={save}/>
   {data.method?<Button secondary title={t('Sem inscrição paga')} disabled={busy}
     onPress={()=>{setMethod(null);void run(()=>setTournamentPayment(communityId,tournamentId,token,null,null,null));}}/>:null}
   {data.perTeam?((data.teams||[]).length===0?<Text style={styles.muted}>{t('Ainda não há equipas inscritas.')}</Text>:
    (data.teams||[]).map(team=><View key={team.id} style={styles.player}>
     <Text style={styles.name} numberOfLines={1}>{team.name}</Text>
     <Text style={[styles.state,team.paidAt?styles.paid:null]}>{team.paidAt?t('✅ Inscrita · paga'):t('Por pagar')}</Text>
     {team.paidOnline?<Pressable accessibilityRole="button" disabled={busy} style={styles.small} onPress={()=>askRefundTeam(team.id,team.name)}>
      <Text style={styles.smallText}>{t('Devolver')}</Text></Pressable>:null}
    </View>))
   :data.method?(data.players.length===0?<Text style={styles.muted}>{t('Ainda não há jogadores inscritos.')}</Text>:
    data.players.map(p=><View key={p.username} style={styles.player}>
     <Text style={styles.name} numberOfLines={1}>{p.fullName||p.username}</Text>
     <Text style={[styles.state,p.confirmedAt?styles.paid:p.claimedAt?styles.claimed:null]}>
      {p.paidOnline?t('✅ Pago na app'):p.confirmedAt?t('✅ Pago'):p.claimedAt?t('⏳ Diz que pagou'):t('Por pagar')}</Text>
     {p.paidOnline?<Pressable accessibilityRole="button" disabled={busy} style={styles.small}
      accessibilityLabel={t('Devolver pagamento de {user}',{user:p.username})} onPress={()=>askRefund(p.username)}>
      <Text style={styles.smallText}>{t('Devolver')}</Text></Pressable>
     :data.method==='ONLINE'?null:<Pressable accessibilityRole="button" disabled={busy} style={[styles.small,!p.confirmedAt&&styles.smallPrimary]}
      accessibilityLabel={p.confirmedAt?t('Anular pagamento de {user}',{user:p.username}):t('Marcar como pago: {user}',{user:p.username})}
      onPress={()=>void run(()=>confirmTournamentPayment(communityId,tournamentId,token,p.username,!p.confirmedAt))}>
      <Text style={[styles.smallText,!p.confirmedAt&&styles.smallTextPrimary]}>{p.confirmedAt?t('Anular'):t('Marcar pago')}</Text>
     </Pressable>}
    </View>)):null}
  </>:(data.participant||data.myTeam)?<>
   {data.perTeam?(data.myTeam?.paidAt?<Text style={styles.ok}>{t('✅ A tua equipa está inscrita e paga.')}</Text>
    :data.myTeam?<>
     <Text style={styles.text}>{t('Como capitão, pagas a inscrição da equipa. A equipa só fica inscrita depois de pagar.')}</Text>
     {data.onlineReady?<Button title={'💳 '+t('Pagar inscrição da equipa')+(price?' · '+price:'')} disabled={busy} onPress={()=>void openStripe(()=>tournamentCheckout(communityId,tournamentId,token))}/>
      :<Text style={styles.muted}>{t('O organizador ainda está a ativar os pagamentos na app. Tenta mais tarde.')}</Text>}
    </>:<Text style={styles.muted}>{t('A inscrição da equipa é paga pelo capitão.')}</Text>)
   :data.mine?.confirmedAt?<Text style={styles.ok}>{data.method==='ONLINE'?t('✅ Inscrição paga. Obrigado!'):t('✅ O organizador confirmou o teu pagamento.')}</Text>
   :data.method==='ONLINE'?(data.onlineReady?<>
     <Text style={styles.text}>{t('A tua inscrição só fica confirmada depois de pagares. Paga aqui na app, por MB WAY ou cartão.')}</Text>
     <Button title={'💳 '+t('Pagar inscrição')+(price?' · '+price:'')} disabled={busy} onPress={()=>void openStripe(()=>tournamentCheckout(communityId,tournamentId,token))}/>
    </>:<Text style={styles.muted}>{t('O organizador ainda está a ativar os pagamentos na app. Tenta mais tarde.')}</Text>)
   :<>
    {data.method==='TRANSFER'&&data.iban?<IbanDetails iban={data.iban} holder={data.ibanHolder} amount={price} reference={'Jynlo torneio '+tournamentId}/>
    :data.method==='MBWAY'&&data.mbwayPhone?<>
     <Text style={styles.text}>{t('Paga a inscrição por MB WAY ao organizador:')}</Text>
     <View style={styles.row}>
      <Text selectable style={styles.phone}>{phoneLabel(data.mbwayPhone)}</Text>
      <Pressable accessibilityRole="button" style={styles.small} onPress={()=>void Share.share({message:data.mbwayPhone!})}>
       <Text style={styles.smallText}>{t('Partilhar número')}</Text></Pressable>
     </View>
    </>:<Text style={styles.text}>{t('Paga a inscrição ao organizador, no local.')}</Text>}
    {data.mine?.claimedAt?<>
     <Text style={styles.muted}>{t('⏳ Disseste que já pagaste. Falta o organizador confirmar.')}</Text>
     <Button secondary title={t('Afinal ainda não paguei')} disabled={busy} onPress={()=>void run(()=>claimTournamentPayment(communityId,tournamentId,token,false))}/>
    </>:<Button title={t('Já paguei')} disabled={busy} onPress={()=>void run(()=>claimTournamentPayment(communityId,tournamentId,token,true))}/>}
   </>}
  </>:<Text style={styles.muted}>{data.method==='ONLINE'?t('Paga-se aqui na app (MB WAY ou cartão) quando te inscreveres.'):data.method==='TRANSFER'?t('Paga-se por transferência ao organizador depois de te inscreveres.'):data.method==='MBWAY'?t('Paga-se por MB WAY ao organizador depois de te inscreveres.'):t('Paga-se ao organizador, no local.')}</Text>}
  {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
  <Text style={styles.muted}>{data.method==='ONLINE'?t('O pagamento vai direto para a conta Stripe do organizador. A Jynlo não recebe nem guarda dinheiro.'):t('O pagamento é feito diretamente ao organizador. A Jynlo não recebe nem guarda dinheiro.')}</Text>
 </View>;
}

function Choice({label,selected,disabled,onPress}:{label:string;selected:boolean;disabled:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="radio" accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress}
  style={[styles.choice,selected&&styles.choiceSelected]}><Text style={[styles.choiceText,selected&&styles.choiceTextSelected]}>{label}</Text></Pressable>;
}

const styles=StyleSheet.create({
 panel:{gap:10,padding:16,borderRadius:18,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,marginVertical:8},
 head:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'},
 title:{color:C.white,fontSize:18,fontWeight:'900'},
 count:{color:C.mint,fontSize:13,fontWeight:'900'},
 label:{color:C.white,fontSize:14,fontWeight:'800'},
 text:{color:C.white,fontSize:15},
 muted:{color:C.muted,fontSize:12},
 ok:{color:C.mint,fontSize:15,fontWeight:'900'},
 error:{color:'#ffb4a8',fontSize:13},
 fee:{color:'#ffd88a',fontSize:12,lineHeight:18},
 warn:{color:'#ffc2c2',fontSize:13,fontWeight:'700'},
 row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 phone:{color:C.white,fontSize:22,fontWeight:'900',letterSpacing:1},
 input:{minHeight:48,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.background,color:C.white,fontSize:16},
 choice:{minHeight:44,paddingHorizontal:14,borderRadius:22,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 choiceSelected:{backgroundColor:C.mint,borderColor:C.mint},
 choiceText:{color:C.white,fontSize:14,fontWeight:'800'},
 choiceTextSelected:{color:C.background},
 player:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8,paddingHorizontal:10,borderRadius:12,backgroundColor:'rgba(255,255,255,.04)'},
 name:{flex:1,color:C.white,fontSize:15,fontWeight:'800'},
 state:{color:C.muted,fontSize:12},
 paid:{color:C.mint,fontWeight:'900'},
 claimed:{color:'#ffd27a'},
 small:{minHeight:44,paddingHorizontal:12,borderRadius:22,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 smallPrimary:{backgroundColor:C.mint,borderColor:C.mint},
 smallText:{color:C.white,fontSize:13,fontWeight:'800'},
 smallTextPrimary:{color:C.background},
});
