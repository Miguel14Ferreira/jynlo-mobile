import {tc} from '../lib/theme-mode';
import {PaymentMethodGuide} from './PaymentMethodGuide';
import {StripeNudge} from './StripeNudge';
import React,{useEffect,useRef,useState} from 'react';
import {t} from '../lib/i18n';
import {Alert,AppState,Linking,Platform,Pressable,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {copyNumberAndOpenMbway} from '../lib/mbway';
import * as SecureStore from 'expo-secure-store';
import IbanDetails from './IbanDetails';
import {groupIban,LAST_IBAN_HOLDER_KEY,LAST_IBAN_KEY,normaliseIban,validIban} from '../lib/iban';
import {Button,Message} from './UI';
import {C} from '../lib/theme';
import {money} from '../lib/format.cjs';
import {refundOnlinePayment,claimPayment,confirmManyPayments,confirmPayment,notReceivedPayment,onlinePaymentOnboarding,onlinePaymentStatus,phoneLabel,reminderBlocked,remindUnpaid,setAutoReminders,sessionPayments,setPaymentMethod,startOnlinePayment,freeGameProgress,type FreeGameProgress,type OnlinePaymentStatus,type SessionPayments,payNotYet} from '../lib/session-payments-api';

/**
 * "Quem já pagou?" for a paid session. Players pay the organiser directly
 * (MB WAY or in person); Jynlo only keeps the list.
 */
export default function SessionPaymentsPanel({sessionId,token}:{sessionId:number;token:string|null}){
 const [data,setData]=useState<SessionPayments|null>(null);
 /** The organiser's list is long: closed until opened. Players always see how to pay. */
 const [expanded,setExpanded]=useState(false);
 const [freeGame,setFreeGame]=useState<FreeGameProgress|null>(null),[paidByJynlo,setPaidByJynlo]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[phone,setPhone]=useState(''),[mbwayDraft,setMbwayDraft]=useState(false);
 const [online,setOnline]=useState<OnlinePaymentStatus|null>(null),[onlineDraft,setOnlineDraft]=useState(false);
 const [transferDraft,setTransferDraft]=useState(false),[iban,setIban]=useState(''),[ibanHolder,setIbanHolder]=useState('');
 const identity=useRef('');
 const awaitingReturn=useRef(false);
 const [askPaid,setAskPaid]=useState(false);
 // Who "Marcar todos como pago" just marked, so "Desfazer" only touches those.
 const [lastBatch,setLastBatch]=useState<string[]>([]);
 const awaitingMbway=useRef(false);
 // Back from Stripe (payment page or the organiser's sign-up): the server already knows, so read it again.
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state==='active'&&awaitingMbway.current){awaitingMbway.current=false;setAskPaid(true);}
   if(state!=='active'||!awaitingReturn.current)return;
   awaitingReturn.current=false;
   const key=identity.current;
   const refresh=()=>sessionPayments(sessionId,token).then(r=>{if(identity.current===key)apply(r);}).catch(()=>{});
   void refresh();setTimeout(()=>void refresh(),4000);
   onlinePaymentStatus(token).then(st=>{if(identity.current===key)setOnline(st);}).catch(()=>{});
  });
  return()=>sub.remove();
 },[sessionId,token]);
 useEffect(()=>{
  const key=sessionId+'|'+token;identity.current=key;setData(null);setError('');
  sessionPayments(sessionId,token).then(result=>{if(identity.current===key)apply(result);})
   .catch(()=>{if(identity.current===key)setError(t('Não foi possível carregar os pagamentos.'));});
 },[sessionId,token]);
 function apply(result:SessionPayments){
  setData(result);
  if(!result.organiser&&result.method==='ONLINE'&&!result.me?.confirmedAt)freeGameProgress(token).then(setFreeGame).catch(()=>{ /* normal pay button */ });
  if(result.organiser){
   if(result.mbwayPhone)setPhone(phoneLabel(result.mbwayPhone));
   setMbwayDraft(result.method==='MBWAY');
   setOnlineDraft(result.method==='ONLINE');
   setTransferDraft(result.method==='TRANSFER');
   if(result.iban)setIban(groupIban(result.iban));else void SecureStore.getItemAsync(LAST_IBAN_KEY).then(v=>{if(v)setIban(x=>x||groupIban(v));}).catch(()=>{});
   if(result.ibanHolder)setIbanHolder(result.ibanHolder);else void SecureStore.getItemAsync(LAST_IBAN_HOLDER_KEY).then(v=>{if(v)setIbanHolder(x=>x||v);}).catch(()=>{});
   onlinePaymentStatus(token).then(setOnline).catch(()=>{ /* in-app payments simply stay hidden */ });
  }
 }
 async function run(action:()=>Promise<SessionPayments>){
  if(busy)return;
  const key=identity.current;setBusy(true);setError('');
  try{const result=await action();if(identity.current===key)apply(result);}
  catch(e){if(identity.current===key)setError(e instanceof Error&&e.message?e.message:t('Não foi possível guardar. Tenta outra vez.'));}
  finally{setBusy(false);}
 }
 async function openStripe(action:()=>Promise<{url:string}>){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const link=await action();
   if(link?.url?.includes('pagamento=jynlo')){
    // Paid by Jynlo: nothing to open, the place is already marked paid.
    setPaidByJynlo(true);
    const fresh=await sessionPayments(sessionId,token);apply(fresh);
    return;
   }
   if(link?.url?.startsWith('https://')){awaitingReturn.current=true;await Linking.openURL(link.url);}
   else{const fresh=await sessionPayments(sessionId,token);apply(fresh);}
  }catch(e){setError(e instanceof Error&&e.message?e.message:t('Não foi possível abrir o pagamento. Tenta outra vez.'));}
  finally{setBusy(false);}
 }
 /** Copies the number, opens MB WAY and, back in Jynlo, asks "Já pagaste?" with a one-tap answer. */
 async function payByMbway(phoneNumber:string){
  awaitingMbway.current=true;
  setAskPaid(true);
  // Android: MB WAY itself (startActivityAsync, package pt.sibs.android.mbway); else its store page
  // (market://details?id=pt.sibs.android.mbway). See src/lib/mbway.ts.
  if(!await copyNumberAndOpenMbway(phoneNumber))awaitingMbway.current=false;
 }
 if(!data)return error?<Message>{error}</Message>:null;
 const showBody=!data.organiser||expanded;
 const amount=money(data.priceAmount??0);
 const pending=data.playerCount-data.confirmedCount;
 const claimedPending=data.players.filter(p=>p.claimedAt&&!p.confirmedAt&&!p.paidOnline).map(p=>p.username);
 return <View style={styles.panel} accessibilityLabel={t('Pagamentos')}>
  <View style={styles.head}>
   <Text style={styles.title}>{t('Pagamentos')}</Text>
   <Text style={styles.count} accessibilityRole="text">{t('{a} de {b} pagos',{a:data.confirmedCount,b:data.playerCount})}</Text>
   {data.organiser?<Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)}
     style={styles.toggle}><Text style={styles.toggleText}>{expanded?t('Esconder ▴'):t('Mostrar ▾')}</Text></Pressable>:null}
  </View>
  {!showBody?null:data.organiser?<>
   <Text style={styles.label}>{t('Como se paga este jogo?')}</Text>
   <View style={styles.row}>
    <Choice label={''+t('MB WAY (fora da app)')} selected={mbwayDraft} disabled={busy} onPress={()=>{setOnlineDraft(false);setTransferDraft(false);setMbwayDraft(true);}}/>
    <Choice label={t('Em mão, no dia')} selected={!mbwayDraft&&!onlineDraft&&!transferDraft&&data.method==='IN_PERSON'} disabled={busy}
     onPress={()=>{setMbwayDraft(false);setOnlineDraft(false);setTransferDraft(false);if(data.method!=='IN_PERSON')void run(()=>setPaymentMethod(sessionId,'IN_PERSON',null,token));}}/>
    <Choice label={''+t('Transferência (fora da app)')} selected={transferDraft} disabled={busy}
     onPress={()=>{setMbwayDraft(false);setOnlineDraft(false);setTransferDraft(true);}}/>
    {online?.available?<Choice label={t('Na app (MB WAY ou cartão)')} selected={onlineDraft} disabled={busy}
     onPress={()=>{setMbwayDraft(false);setTransferDraft(false);setOnlineDraft(true);if(online.chargesEnabled&&data.method!=='ONLINE')void run(()=>setPaymentMethod(sessionId,'ONLINE',null,token));}}/>:null}
   </View>
   <PaymentMethodGuide method={onlineDraft?'ONLINE':transferDraft?'TRANSFER':mbwayDraft?'MBWAY':data.method}/>
   {onlineDraft?(online?.chargesEnabled
    ?<Text style={styles.muted}>{data.method==='ONLINE'?t('Os jogadores pagam na app e ficam marcados como pagos automaticamente.')
     :t('Os jogadores pagam aqui na Jynlo e ficam marcados como pagos automaticamente. O dinheiro vai direto para a tua conta Stripe, que cobra 1,5% + 0,25 € por pagamento.')}</Text>
    :<>
     <Text style={styles.muted}>{t('Os jogadores pagam aqui na Jynlo e ficam marcados como pagos automaticamente. O dinheiro vai direto para a tua conta Stripe, que cobra 1,5% + 0,25 € por pagamento.')}</Text>
     <Button title={t('Ativar pagamentos na app')+' ↗'} disabled={busy} onPress={()=>void openStripe(()=>onlinePaymentOnboarding(sessionId,token))}/>
     <Text style={styles.muted}>{t('Abre o formulário do Stripe (identificação e IBAN). Demora uns 5 minutos e só tens de o fazer uma vez.')}</Text>
    </>):null}
   {transferDraft?<>
    <Text style={styles.label}>{t('IBAN que recebe')}</Text>
    <TextInput value={iban} onChangeText={setIban} placeholder="PT50 0000 0000 0000 0000 0000 0" placeholderTextColor={C.muted}
     autoCapitalize="characters" autoCorrect={false} maxLength={42} editable={!busy} style={styles.input} accessibilityLabel={t('IBAN que recebe')}/>
    <Text style={styles.label}>{t('Nome do titular da conta')}</Text>
    <TextInput value={ibanHolder} onChangeText={setIbanHolder} autoComplete="name" maxLength={70} editable={!busy} style={styles.input} accessibilityLabel={t('Nome do titular da conta')}/>
    <Button title={t('Guardar IBAN')} disabled={busy||!iban.trim()||!ibanHolder.trim()} onPress={()=>{
     if(!validIban(iban)){setError(t('IBAN inválido. Confirma se o copiaste bem.'));return;}
     const clean=normaliseIban(iban),holder=ibanHolder.trim();
     void SecureStore.setItemAsync(LAST_IBAN_KEY,clean).catch(()=>{});void SecureStore.setItemAsync(LAST_IBAN_HOLDER_KEY,holder).catch(()=>{});
     void run(()=>setPaymentMethod(sessionId,'TRANSFER',null,token,clean,holder));}}/>
    <Text style={styles.muted}>{t('Só os jogadores inscritos veem o IBAN a partir do início do jogo. Pagam-te por transferência, marcam "Já paguei" e confirmas tu quando o dinheiro chegar. Sem comissões.')}</Text>
   </>:null}
   {mbwayDraft?<>
    <Text style={styles.label}>{t('Número MB WAY que recebe os pagamentos')}</Text>
    <TextInput value={phone} onChangeText={setPhone} placeholder="912 345 678" placeholderTextColor={C.muted}
     keyboardType="phone-pad" autoComplete="tel" maxLength={20} editable={!busy} style={styles.input} accessibilityLabel={t('Número MB WAY')}/>
    <Button title={t('Guardar número')} disabled={busy||!phone.trim()} onPress={()=>void run(()=>setPaymentMethod(sessionId,'MBWAY',phone.trim(),token))}/>
    <Text style={styles.muted}>{t('Pode ser o teu ou o de outra pessoa do grupo. Só os jogadores inscritos veem este número.')}</Text>
   </>:null}
   {data.method==='MBWAY'?<Text style={styles.muted}>{'💡 '+t('Dica: no MB WAY, usa «Dividir conta» para pedir o dinheiro a todos de uma vez. Cada um só tem de aceitar.')}</Text>:null}
   {data.method!=='ONLINE'&&claimedPending.length>1?<Button title={t('✓ Confirmar os que dizem que pagaram ({n})',{n:claimedPending.length})} disabled={busy}
    onPress={()=>{const batch=claimedPending;setLastBatch(batch);void run(()=>confirmManyPayments(sessionId,batch,true,token));}}/>:null}
   {/* «Na app»: Stripe marks each payment by itself, so there is nothing to mark by hand. */}
   {data.method!=='ONLINE'&&data.players.length>0&&pending>0?<Button title={t('✓ Marcar todos como pago ({n})',{n:pending})} disabled={busy}
    onPress={()=>{const batch=data.players.filter(p=>!p.confirmedAt).map(p=>p.username);setLastBatch(batch);void run(()=>confirmManyPayments(sessionId,batch,true,token));}}/>
   :lastBatch.length?<View style={styles.undoRow}>
    <Text style={styles.muted}>{lastBatch.length===1?t('Marcaste 1 pagamento.'):t('Marcaste {n} pagamentos.',{n:lastBatch.length})}</Text>
    <Button secondary title={t('Desfazer')} disabled={busy} onPress={()=>{const undo=lastBatch;setLastBatch([]);void run(()=>confirmManyPayments(sessionId,undo,false,token));}}/>
   </View>:null}
   {data.players.length===0?<Text style={styles.muted}>{t('Ainda não há jogadores inscritos.')}</Text>:
    data.players.map(player=><View key={player.username} style={styles.player}>
     <Text style={styles.name} numberOfLines={1}>{player.guest?(player.displayName||player.username):'@'+player.username}</Text>
     <Text style={[styles.state,player.confirmedAt?styles.paid:player.claimedAt?styles.claimed:null]}>
      {player.confirmedAt?t('Pago'):player.claimedAt?t('Diz que pagou'):t('Por pagar')}</Text>
     {player.paidOnline?<Pressable accessibilityRole="button" disabled={busy} style={styles.small}
      accessibilityLabel={t('Devolver o pagamento de {user}',{user:player.guest?(player.displayName||player.username):player.username})}
      onPress={()=>Alert.alert(t('Devolver pagamento?'),t('O dinheiro volta para {user} pelo Stripe e o lugar fica por pagar.',{user:player.guest?(player.displayName||player.username):'@'+player.username}),[
       {text:t('Cancelar'),style:'cancel'},
       {text:t('Sim, devolver'),style:'destructive',onPress:()=>{void run(async()=>{await refundOnlinePayment(sessionId,player.username,token);return sessionPayments(sessionId,token);});}}])}>
      <Text style={styles.smallText}>{t('Devolver')}</Text>
     </Pressable>:data.method==='ONLINE'&&!player.confirmedAt?null:<Pressable accessibilityRole="button" disabled={busy} style={[styles.small,!player.confirmedAt&&styles.smallPrimary]}
      accessibilityLabel={player.confirmedAt?t('Anular pagamento de {user}',{user:player.guest?(player.displayName||player.username):player.username}):t('Marcar como pago: {user}',{user:player.guest?(player.displayName||player.username):player.username})}
      onPress={()=>{setLastBatch([]);void run(()=>confirmPayment(sessionId,player.username,!player.confirmedAt,token));}}>
      <Text style={[styles.smallText,!player.confirmedAt&&styles.smallTextPrimary]}>{player.confirmedAt?t('Anular'):t('Marcar pago')}</Text>
     </Pressable>}
     {player.claimedAt&&!player.confirmedAt&&!player.guest&&!player.paidOnline?<Pressable accessibilityRole="button" disabled={busy} style={styles.small}
      accessibilityLabel={t('Não recebi o pagamento de {user}',{user:player.username})}
      onPress={()=>{setLastBatch([]);void run(()=>notReceivedPayment(sessionId,player.username,token));}}>
      <Text style={styles.smallText}>{t('Não recebi')}</Text>
     </Pressable>:null}
    </View>)}
   {data.method&&pending>0?(reminderBlocked(data.lastReminderAt)
    ?<Text style={styles.muted}>{t('Lembrete enviado. Podes voltar a lembrar daqui a 12 horas.')}</Text>
    :<Button secondary title={t('Lembrar quem falta ({a})',{a:pending})} disabled={busy} onPress={()=>void run(()=>remindUnpaid(sessionId,token))}/>):null}
   <StripeNudge organiser available={!!online?.available} chargesEnabled={!!online?.chargesEnabled} method={data.method??null} pending={pending} payOpen={!payNotYet(data.payOpensAt)}/>
   {data.method?<View style={styles.autoRow}>
    <View style={{flex:1,gap:2}}>
     <Text style={styles.label}>{t('Lembrar automaticamente quem falta pagar')}</Text>
     <Text style={styles.muted}>{t('No dia seguinte e 3 dias depois do jogo, às 19h. Depois recebes um resumo.')}</Text>
    </View>
    <Switch value={!data.autoRemindersOff} disabled={busy} accessibilityLabel={t('Lembrar automaticamente quem falta pagar')}
     trackColor={{true:C.mint,false:undefined}} onValueChange={on=>void run(()=>setAutoReminders(sessionId,!on,token))}/>
   </View>:null}
  </>:<>
   {data.me?.confirmedAt?<Text style={styles.ok}>{paidByJynlo?t('Este jogo foi por conta da Jynlo. Bom jogo!'):data.method==='ONLINE'?''+t('Pagamento recebido. Obrigado!'):t('O organizador confirmou o teu pagamento.')}</Text>:<>
    {data.method==='ONLINE'&&payNotYet(data.payOpensAt)?<Text style={styles.muted}>{t('Pagas {amount} aqui na app (MB WAY ou cartão). O botão para pagar aparece quando o jogo começar.',{amount})}</Text>
    :data.method==='ONLINE'&&freeGame?.enabled&&freeGame.available&&Math.round((data.priceAmount??0)*100)<=freeGame.maxCents?<>
      <Text style={styles.ok}>🎁 {t('Este jogo é por conta da Jynlo: completaste {n} jogos pagos na app.',{n:freeGame.every})}</Text>
      <Button title={t('Jogar por conta da Jynlo')} disabled={busy} onPress={()=>void openStripe(()=>startOnlinePayment(sessionId,token))}/>
     </>
    :data.method==='ONLINE'?<>
      <Button title={''+t('Pagar {a} na app',{a:amount})+' ↗'} disabled={busy} onPress={()=>void openStripe(()=>startOnlinePayment(sessionId,token))}/>
      <Text style={styles.muted}>{t('MB WAY ou cartão. Fica marcado como pago automaticamente.')}</Text>
      {freeGame?.enabled&&freeGame.towardsNext>0&&!freeGame.available?<Text style={styles.muted}>{t('{n} de {total} jogos pagos na app para o próximo jogo por conta da Jynlo.',{n:freeGame.towardsNext,total:freeGame.every})}</Text>
       :freeGame?.blockedReason&&freeGame.towardsNext>=freeGame.every?<Text style={styles.muted}>{t(freeGame.blockedReason)}</Text>:null}
     </>
     :data.method==='MBWAY'&&payNotYet(data.payOpensAt)?<Text style={styles.text}>{t('Pagas {amount} por MB WAY. O número para pagar aparece quando o jogo começar.',{amount})}</Text>
     :data.method==='TRANSFER'&&payNotYet(data.payOpensAt)?<Text style={styles.text}>{t('Pagas {amount} por transferência. O IBAN aparece quando o jogo começar.',{amount})}</Text>
     :data.method==='TRANSFER'&&data.iban?<IbanDetails iban={data.iban} holder={data.ibanHolder} amount={amount} reference={'Jynlo jogo '+sessionId}/>
     :data.method==='IN_PERSON'?<Text style={styles.text}>{t('Paga {a} ao organizador no dia do jogo.',{a:amount})}</Text>
     :data.mbwayPhone?<>
      <Text style={styles.text}>{t('Paga {a} por MB WAY para este número:',{a:amount})}</Text>
      <Text selectable style={styles.phone}>{phoneLabel(data.mbwayPhone)}</Text>
      <Button title={t('Copiar número e abrir o MB WAY')} disabled={busy} onPress={()=>void payByMbway(data.mbwayPhone!)}/>
      <Text style={styles.muted}>{t('No MB WAY: Enviar dinheiro, colar o número e pôr {a}.',{a:amount})}</Text>
     </>:<Text style={styles.muted}>{t('O organizador ainda não indicou como pagar.')}</Text>}
    {data.method==='ONLINE'||payNotYet(data.payOpensAt)?null:askPaid&&!data.me?.claimedAt?<View style={styles.ask}>
     <Text style={styles.label}>{data.method==='TRANSFER'?t('Já fizeste a transferência de {a}?',{a:amount}):t('Já pagaste {a} no MB WAY?',{a:amount})}</Text>
     <View style={styles.row}>
      <Button title={t('Sim, já paguei')} disabled={busy} onPress={()=>{setAskPaid(false);void run(()=>claimPayment(sessionId,true,token));}}/>
      <Button secondary title={t('Ainda não')} disabled={busy} onPress={()=>setAskPaid(false)}/>
     </View>
    </View>:data.me?.claimedAt?<>
     <Text style={styles.muted}>{t('Disseste que já pagaste. Falta o organizador confirmar.')}</Text>
     <Button secondary title={t('Afinal ainda não paguei')} disabled={busy} onPress={()=>void run(()=>claimPayment(sessionId,false,token))}/>
    </>:<Button title={t('Já paguei')} disabled={busy} onPress={()=>void run(()=>claimPayment(sessionId,true,token))}/>}
   </>}
  </>}
  {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
  <Text style={styles.muted}>{t('O pagamento é feito diretamente ao organizador. A Jynlo não recebe nem guarda dinheiro.')}</Text>
 </View>;
}

function Choice({label,selected,disabled,onPress}:{label:string;selected:boolean;disabled:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="radio" accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress}
  style={[styles.choice,selected&&styles.choiceSelected]}><Text style={[styles.choiceText,selected&&styles.choiceTextSelected]}>{label}</Text></Pressable>;
}

const styles=StyleSheet.create({
 autoRow:{flexDirection:'row',alignItems:'center',gap:12,paddingTop:4},
 undoRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap'},
 panel:{gap:10,padding:16,borderRadius:18,backgroundColor:C.surface},
 head:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
 toggle:{paddingHorizontal:12,paddingVertical:5,borderRadius:999,borderWidth:1,borderColor:tc('rgba(95,227,192,0.35)')},
 toggleText:{color:C.white,fontSize:12,fontWeight:'800'},
 title:{color:C.white,fontSize:18,fontWeight:'900'},
 count:{color:C.mint,fontSize:13,fontWeight:'900'},
 label:{color:C.white,fontSize:14,fontWeight:'800'},
 text:{color:C.white,fontSize:15},
 muted:{color:C.muted,fontSize:12},
 ok:{color:C.mint,fontSize:15,fontWeight:'900'},
 ask:{gap:8,padding:12,borderRadius:14,backgroundColor:tc('rgba(111,240,212,.1)')},
 error:{color:tc('#ffb4a8'),fontSize:13},
 row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 phone:{color:C.white,fontSize:22,fontWeight:'900',letterSpacing:1},
 input:{minHeight:48,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.background,color:C.white,fontSize:16},
 choice:{minHeight:44,paddingHorizontal:14,borderRadius:22,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 choiceSelected:{backgroundColor:C.mint,borderColor:C.mint},
 choiceText:{color:C.white,fontSize:14,fontWeight:'800'},
 choiceTextSelected:{color:C.background},
 player:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8,paddingHorizontal:10,borderRadius:12,backgroundColor:tc('rgba(255,255,255,.04)')},
 name:{flex:1,color:C.white,fontSize:15,fontWeight:'800'},
 state:{color:C.muted,fontSize:12},
 paid:{color:C.mint,fontWeight:'900'},
 claimed:{color:tc('#ffd27a')},
 small:{minHeight:40,paddingHorizontal:12,borderRadius:20,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 smallPrimary:{backgroundColor:C.mint,borderColor:C.mint},
 smallText:{color:C.white,fontSize:13,fontWeight:'800'},
 smallTextPrimary:{color:C.background},
});
