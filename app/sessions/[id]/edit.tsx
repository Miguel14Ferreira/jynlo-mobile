import {tc} from '../../../src/lib/theme-mode';
import React,{useCallback,useRef,useState} from 'react';
import {t} from '../../../src/lib/i18n';
import {Alert,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {Badge,Button,Loader,Message,Page} from '../../../src/components/UI';
import {sessionDetail,DEMO_MODE} from '../../../src/lib/api';
import {updateSessionDetails} from '../../../src/lib/session-details-edit-api';
import type {SessionDetailsUpdate} from '../../../src/lib/session-details-edit-api';
import {editSessionPayload} from '../../../src/lib/session-details-edit-core.cjs';
import {formatLocalDateInput,formatLocalTimeInput} from '../../../src/lib/session-create-core.cjs';
import {SPORTS} from '../../../src/lib/sports';
import {isOrganizer} from '../../../src/lib/session-state.cjs';
import {useAuth} from '../../../src/lib/auth';
import {C} from '../../../src/lib/theme';
import * as SecureStore from 'expo-secure-store';
import {sessionPayments,setPaymentMethod} from '../../../src/lib/session-payments-api';
import {groupIban,LAST_IBAN_HOLDER_KEY,LAST_IBAN_KEY,normaliseIban,validIban} from '../../../src/lib/iban';
import {OnlinePaymentNote,useOnlinePayments} from '../../../src/components/OnlinePaymentChoice';

const LAST_MBWAY_KEY='jynlo.lastMbwayPhone';
const mbwayDigitsOf=(value:string)=>value.replace(/\D/g,'').replace(/^351/,'');
import type {SessionDetail} from '../../../src/lib/types';
import {sportMatches,sportName} from '../../../src/lib/sport-names.cjs';
import {formatSessionLocalDateTime,portugalZone} from '../../../src/lib/session-create-core.cjs';
const sessionZone=(s:SessionDetail)=>portugalZone(s.latitude??s.venue?.latitude??NaN,s.longitude??s.venue?.longitude??NaN);

type Draft={sport:string;date:string;hour:string;city:string;address:string;
 maxParticipants:string;minParticipants:string;priceAmount:string;meetingPointInstructions:string;description:string};
const fromSession=(s:SessionDetail):Draft=>{
 // The game's own clock (Portugal or the Azores), whatever clock the phone keeps.
 let localDate='',hour='';
 try{const parts=formatSessionLocalDateTime(s.gameDate,sessionZone(s)).split(' ');localDate=parts[0]||'';hour=parts[1]||'';}catch{}
 return {sport:s.sport||'',date:localDate,hour,city:s.city||'',address:s.address||'',
  maxParticipants:String(s.maxParticipants??''),minParticipants:String(s.minParticipants??2),
  priceAmount:String(s.priceAmount??0),meetingPointInstructions:s.meetingPointInstructions||'',description:s.description||''};
};
export default function EditSession(){
 const params=useLocalSearchParams<{id:string}>(),id=Number(params.id);
 const router=useRouter(),auth=useAuth();
 const [session,setSession]=useState<SessionDetail|null>(null);
 const [draft,setDraft]=useState<Draft|null>(null);
 const [sportQuery,setSportQuery]=useState('');
 const [sportPicker,setSportPicker]=useState(false);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const generation=useRef(0),saving=useRef(false);
 // How players pay the organiser, asked as soon as the game has a price.
 const [payMethod,setPayMethod]=useState<'MBWAY'|'IN_PERSON'|'ONLINE'|'TRANSFER'|null>(null),[payPhone,setPayPhone]=useState('');
 const [payIban,setPayIban]=useState(''),[payIbanHolder,setPayIbanHolder]=useState('');
 const online=useOnlinePayments(auth.token);
 const payOriginal=useRef<{method:string|null;phone:string;iban:string;holder:string}>({method:null,phone:'',iban:'',holder:''});
 const load=useCallback(async()=>{
  const version=++generation.current;setLoading(true);setError('');setSession(null);setDraft(null);
  if(!auth.token||!Number.isSafeInteger(id)||id<=0){
   setError(t('Inicia sessão para editar um jogo válido.'));setLoading(false);return;
  }
  try{
   const result=await sessionDetail(id,auth.token,auth.username||undefined);
   if(version!==generation.current)return;
   if(!isOrganizer(result,auth.username))throw Error(t('Só o organizador pode editar este jogo.'));
   if(!['OPEN','FULL'].includes(result.status))throw Error(t('Este jogo já não está disponível para edição.'));
   setSession(result);setDraft(fromSession(result));
   const remembered=await SecureStore.getItemAsync(LAST_MBWAY_KEY).catch(()=>null);
   const current=await sessionPayments(id,auth.token).catch(()=>null);
   if(version!==generation.current)return;
   const method=current?.method==='MBWAY'||current?.method==='IN_PERSON'||current?.method==='ONLINE'||current?.method==='TRANSFER'?current.method:null;
   setPayMethod(method);setPayPhone(current?.mbwayPhone||remembered||'');
   const rememberedIban=await SecureStore.getItemAsync(LAST_IBAN_KEY).catch(()=>null);
   const rememberedHolder=await SecureStore.getItemAsync(LAST_IBAN_HOLDER_KEY).catch(()=>null);
   setPayIban(groupIban(current?.iban||rememberedIban||''));setPayIbanHolder(current?.ibanHolder||rememberedHolder||'');
   payOriginal.current={method,phone:current?.mbwayPhone||'',iban:current?.iban||'',holder:current?.ibanHolder||''};
  }catch(e){if(version===generation.current)setError(e instanceof Error?e.message:t('Não foi possível abrir a edição.'));}
  finally{if(version===generation.current)setLoading(false);}
 },[id,auth.token,auth.username]);
 useFocusEffect(useCallback(()=>{void load();return()=>{generation.current++;};},[load]));
 const set=(key:keyof Draft,value:string)=>setDraft(prev=>prev?{...prev,[key]:value}:prev);
 const matches=SPORTS.filter(name=>sportMatches(name,sportQuery)).slice(0,15);
 function confirm(){
  if(!draft||!session||!auth.token||busy||saving.current||DEMO_MODE)return;
  let payload:SessionDetailsUpdate;
  try{payload=editSessionPayload({...draft,zone:sessionZone(session),currentParticipantCount:session.participantCount,
   currentExternalConfirmedParticipants:session.externalConfirmedParticipants},SPORTS);}catch(e){setError(e instanceof Error?e.message:t('Confirma os campos.'));return;}
  const price=Number(String(draft.priceAmount).replace(',','.'));
  // Asked when the price is set or changed; an unchanged price never blocks other edits.
  const charging=price>0&&(price!==(session.priceAmount??0)||Boolean(payMethod)),payDigits=mbwayDigitsOf(payPhone);
  if(charging&&!payMethod){setError(t('Escolhe como se paga: MB WAY ou em mão.'));return;}
  if(charging&&payMethod==='ONLINE'&&!online?.chargesEnabled){setError(t('Ativa primeiro os pagamentos na app (conta Stripe) ou escolhe outra forma.'));return;}
  if(charging&&payMethod==='MBWAY'&&!/^9\d{8}$/.test(payDigits)){setError(t('Escreve o número MB WAY com 9 dígitos (ex.: 912 345 678).'));return;}
  if(charging&&payMethod==='TRANSFER'&&!validIban(payIban)){setError(t('IBAN inválido. Confirma se o copiaste bem.'));return;}
  if(charging&&payMethod==='TRANSFER'&&payIbanHolder.trim().length<2){setError(t('Indica o nome do titular da conta.'));return;}
  const phone=payMethod==='MBWAY'?payDigits:null;
  const iban=payMethod==='TRANSFER'?normaliseIban(payIban):null,holder=payMethod==='TRANSFER'?payIbanHolder.trim():null;
  const payChanged=charging&&(payMethod!==payOriginal.current.method||(phone??'')!==mbwayDigitsOf(payOriginal.current.phone)
   ||(iban??'')!==payOriginal.current.iban||(holder??'')!==payOriginal.current.holder);
  const method=payMethod;
  const version=generation.current,token=auth.token,sessionId=id;
  Alert.alert(t('Guardar alterações?'), t('Os participantes podem ser afetados por mudanças na data, no local ou na capacidade. Confirma antes de guardar.'),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Guardar'),onPress:()=>{
    if(saving.current||version!==generation.current)return;
    saving.current=true;setBusy(true);setError('');
    void updateSessionDetails(sessionId,token,payload).then(async()=>{
     if(payChanged&&method){
      // Saved after the price it depends on; it can still be changed in Pagamentos.
      try{await setPaymentMethod(sessionId,method,phone,token,iban,holder);
       if(phone)void SecureStore.setItemAsync(LAST_MBWAY_KEY,phone).catch(()=>{});
       if(iban){void SecureStore.setItemAsync(LAST_IBAN_KEY,iban).catch(()=>{});void SecureStore.setItemAsync(LAST_IBAN_HOLDER_KEY,holder||'').catch(()=>{});}}
      catch{Alert.alert(t('Pagamentos'),t('O jogo foi guardado, mas não foi possível guardar como se paga. Tenta em Pagamentos.'));}
     }
     if(version===generation.current)router.replace({pathname:'/sessions/[id]',params:{id:String(sessionId)}});
    }).catch(e=>{
     if(version===generation.current)setError((e instanceof Error?e.message:t('Não foi possível guardar.'))+' '+t('Confirma o estado do jogo antes de tentar novamente.'));
    }).finally(()=>{saving.current=false;if(version===generation.current)setBusy(false);});
   }}
  ]);
 }
 const field=(label:string,key:keyof Draft,options?:{keyboardType?:'number-pad'|'decimal-pad';placeholder?:string})=>
  <View style={styles.field} key={key}>
   <Text style={styles.label}>{label}</Text>
   <TextInput style={styles.input} value={draft?.[key]||''}
    onChangeText={value=>set(key,key==='date'?formatLocalDateInput(value):key==='hour'?formatLocalTimeInput(value):value)}
    maxLength={key==='date'?10:key==='hour'?5:undefined}
    editable={!busy} autoCorrect={false} placeholder={options?.placeholder}
    placeholderTextColor={C.muted} keyboardType={options?.keyboardType||'default'}/>
  </View>;
 return <Page>
  {loading?<Loader/>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {!loading&&session&&draft?<View style={styles.form}>
   <Badge text="Organizador"/>
   <Text style={styles.help}>{t('As alterações aplicam-se o este jogo. Algumas não são possíveis depois de o jogo começar.')}</Text>
   <Text style={styles.label}>{t('Modalidade')}</Text>
   <Pressable style={styles.picker} disabled={busy} onPress={()=>setSportPicker(!sportPicker)}>
    <Text style={styles.pickerText}>{sportName(draft.sport)}  ▾</Text>
   </Pressable>
   {sportPicker?<View style={styles.field}>
    <TextInput style={styles.input} placeholder={t('Pesquisar modalidade')} placeholderTextColor={C.muted}
      value={sportQuery} onChangeText={setSportQuery}/>
    <ScrollView nestedScrollEnabled style={{maxHeight:230}} keyboardShouldPersistTaps="handled">
     {matches.map(name=><Pressable key={name} style={styles.option} onPress={()=>{set('sport',name);setSportPicker(false);setSportQuery('');}}>
      <Text style={styles.pickerText}>{sportName(name)}</Text>
     </Pressable>)}
    </ScrollView>
   </View>:null}
   {field(t('Data (AAAA-MM-DD)'),'date',{placeholder:'2026-11-20',keyboardType:'number-pad'})}
   {field(t('Hora (HH:mm)'),'hour',{placeholder:'19:30',keyboardType:'number-pad'})}
   {field(t('Cidade'),'city')}
   {field(t('Morada'),'address')}
   {field(t('Máximo de jogadores'),'maxParticipants',{keyboardType:'number-pad'})}
   {field(t('Mínimo de jogadores'),'minParticipants',{keyboardType:'number-pad'})}
   {field(t('Quanto paga cada jogador (€)'),'priceAmount',{keyboardType:'decimal-pad',placeholder:'0'})}
   {Number(String(draft.priceAmount).replace(',','.'))>0?<View style={styles.payAsk}>
    <Text style={styles.payTitle}>{t('Como queres que a malta te pague?')}</Text>
    <View style={styles.payRow}>
     {([['MBWAY',''+t('MB WAY (fora da app)')],['IN_PERSON',''+t('Em mão, no dia')],['TRANSFER',''+t('Transferência (fora da app)')],...(online?.available?[['ONLINE',''+t('Na app (MB WAY ou cartão)')]] as const:[])] as const).map(([value,label])=>
      <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:payMethod===value}} disabled={busy}
       onPress={()=>setPayMethod(value)} style={[styles.payChip,payMethod===value&&styles.payChipOn]}>
       <Text style={[styles.pickerText,payMethod===value&&{color:C.background}]}>{label}</Text></Pressable>)}
    </View>
    {payMethod==='ONLINE'?<OnlinePaymentNote price={draft.priceAmount} status={online} token={auth.token} returnPath={`/menu/events/${id}`}/>:null}
    {payMethod==='TRANSFER'?<>
     <Text style={styles.label}>{t('IBAN que recebe')}</Text>
     <TextInput style={styles.input} value={payIban} onChangeText={setPayIban} placeholder="PT50 0000 0000 0000 0000 0000 0" placeholderTextColor={C.muted}
      autoCapitalize="characters" autoCorrect={false} maxLength={42} editable={!busy} accessibilityLabel={t('IBAN que recebe')}/>
     <Text style={styles.label}>{t('Nome do titular da conta')}</Text>
     <TextInput style={styles.input} value={payIbanHolder} onChangeText={setPayIbanHolder} autoComplete="name" maxLength={70} editable={!busy} accessibilityLabel={t('Nome do titular da conta')}/>
     <Text style={styles.help}>{t('Só os jogadores inscritos veem o IBAN, depois do jogo.')}</Text>
    </>:null}
    {payMethod==='MBWAY'?<View style={styles.field}>
     <Text style={styles.label}>{t('Número que recebe os pagamentos')}</Text>
     <TextInput style={styles.input} value={payPhone} onChangeText={setPayPhone} placeholder="912 345 678" placeholderTextColor={C.muted}
      keyboardType="phone-pad" autoComplete="tel" maxLength={20} editable={!busy} accessibilityLabel={t('Número MB WAY')}/>
     <Text style={styles.help}>{t('Só os jogadores inscritos veem este número.')}</Text>
    </View>:null}
   </View>:null}
   {field(t('Ponto de encontro (opcional)'),'meetingPointInstructions')}
   <View style={styles.field}><Text style={styles.label}>{t('Descrição do jogo (opcional)')}</Text>
    <TextInput style={[styles.input,styles.multiline]} multiline textAlignVertical="top" maxLength={1000}
     value={draft.description} onChangeText={value=>set('description',value)} editable={!busy}
     placeholder={t('Informações sobre o jogo, regras ou material necessário')} placeholderTextColor={C.muted}
     accessibilityLabel={t('Descrição do jogo')}/>
   </View>
   <Button title={busy?t('A guardar…'):t('Guardar alterações')} disabled={busy} onPress={confirm}/>
   <Button secondary title={t('Cancelar')} disabled={busy} onPress={()=>router.back()}/>
  </View>:null}
 </Page>;
}
const styles=StyleSheet.create({
 title:{color:C.white,fontWeight:'900',fontSize:26},
 form:{gap:15},field:{gap:7},label:{color:C.muted,fontWeight:'800',fontSize:12},
 multiline:{minHeight:110,paddingVertical:12},
 input:{minHeight:51,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,borderRadius:12,color:C.white,paddingHorizontal:13,fontSize:15},
 picker:{minHeight:50,backgroundColor:C.surface,borderRadius:12,padding:14},
 pickerText:{color:C.white,fontSize:14,fontWeight:'700'},option:{padding:12,borderBottomWidth:1,borderBottomColor:C.border},
 help:{color:C.muted,fontSize:12,lineHeight:19},
 payAsk:{gap:10,padding:14,borderRadius:14,backgroundColor:tc('rgba(44,224,198,0.07)')},
 payTitle:{color:C.white,fontWeight:'900',fontSize:15},
 payRow:{flexDirection:'row',flexWrap:'wrap',gap:8},
 payChip:{minHeight:44,paddingHorizontal:14,justifyContent:'center',borderRadius:999,borderWidth:1,borderColor:C.border,backgroundColor:C.surface},
 payChipOn:{backgroundColor:tc('#7cf6df'),borderColor:tc('#7cf6df')}
});
