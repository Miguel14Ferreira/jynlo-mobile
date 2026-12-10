import {tc} from '../../../src/lib/theme-mode';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Alert,AppState,Linking,Pressable,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {t,useLanguage} from '../../../src/lib/i18n';
import {useAuth} from '../../../src/lib/auth';
import {Button,Loader,Message,Page} from '../../../src/components/UI';
import {C} from '../../../src/lib/theme';
import {bookingError,bookingStatusLabel} from '../../../src/components/VenueJynloBooking';
import {answerBooking,cancelBookingByVenue,confirmBookingPaid,saveCancellationRules,leaveVenueManagement,pauseVenueBookings,managedVenues,managementStatus,managerOffer,saveCourts,saveHours,blockRequester,saveVenuePayment,unblockPlayer,venueBlocked,venueOnlineOnboarding,venueOnlineStatus,venueRequests,
 type VenueBlock,type VenueOnlineStatus,type VenuePayMethod,type BookingHours,type BookingOffer,type RefundMode,type VenueBooking} from '../../../src/lib/venue-jynlo-api';
import {phoneLabel} from '../../../src/lib/session-payments-api';
import {VenueDayCalendar} from '../../../src/components/VenueDayCalendar';
import {VenueTeamPanel} from '../../../src/components/VenueTeamPanel';
import {VenueStatsPanel} from '../../../src/components/VenueStatsPanel';
import {VenueManageTabs,VENUE_MANAGE_TAB_IDS,type VenueManageTab} from '../../../src/components/VenueManageTabs';
import {venueDetails} from '../../../src/lib/parity-api';
import {formatPrice,lisbonDateTime,lisbonTime,parsePrice,priceField,validateHours} from '../../../src/lib/venue-jynlo-booking.cjs';

type CourtRow={id:number|null;name:string;sport:string;price:string;slotMinutes:number;active:boolean};
type Range={open:string;close:string};
const WEEKDAYS=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const DURATIONS=[30,60,90,120];
const BLOCK_REASONS=[{id:'NOT_PAID',label:'Não pagou'},{id:'NO_SHOW',label:'Não apareceu'},{id:'BEHAVIOUR',label:'Comportamento'},{id:'OTHER',label:'Outro motivo'}];

/** Courts, opening hours and booking requests of a venue the person manages. */
export default function VenueManageScreen(){
 const auth=useAuth();
 const {language}=useLanguage();
 const params=useLocalSearchParams<{id:string;tab?:string}>();
 const venueId=typeof params.id==='string'&&/^[1-9]\d*$/.test(params.id)?Number(params.id):0;
 const [name,setName]=useState('');
 const [offer,setOffer]=useState<BookingOffer|null>(null);
 const [requests,setRequests]=useState<VenueBooking[]>([]);
 const [adminSetup,setAdminSetup]=useState(false);
 const [isManager,setIsManager]=useState(false),[paused,setPaused]=useState(false),[upcoming,setUpcoming]=useState(0);
 const [presenceBusy,setPresenceBusy]=useState(false),[presenceError,setPresenceError]=useState('');
 const [notes,setNotes]=useState<Record<number,string>>({});
 const [courts,setCourts]=useState<CourtRow[]>([]);
 const [week,setWeek]=useState<Range[][]>([[],[],[],[],[],[],[]]);
 const [loading,setLoading]=useState(true),[error,setError]=useState('');
 const [busy,setBusy]=useState(false),[requestError,setRequestError]=useState('');
 const [courtsMsg,setCourtsMsg]=useState(''),[courtsError,setCourtsError]=useState('');
 const [hoursMsg,setHoursMsg]=useState(''),[hoursError,setHoursError]=useState('');
 const [payMethod,setPayMethod]=useState<VenuePayMethod|null>(null),[payPhone,setPayPhone]=useState('');
 const [cancelHours,setCancelHours]=useState(0),[refundMode,setRefundMode]=useState<RefundMode>('MANUAL');
 const [rulesMsg,setRulesMsg]=useState(''),[rulesError,setRulesError]=useState('');
 const [cancellingId,setCancellingId]=useState(0),[cancelReason,setCancelReason]=useState(''),[cancelRefund,setCancelRefund]=useState(false);
 const [online,setOnline]=useState<VenueOnlineStatus|null>(null);
 const [blocked,setBlocked]=useState<VenueBlock[]>([]),[blocking,setBlocking]=useState(0),[blockReason,setBlockReason]=useState('');
 const isBlocked=(u:string)=>blocked.some(x=>x.username.toLowerCase()===(u??'').toLowerCase());
 const awaitingStripe=useRef(false);
 // Back from the venue's Stripe sign-up: read the account state again.
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state!=='active'||!awaitingStripe.current||!auth.token||!venueId)return;
   awaitingStripe.current=false;
   venueOnlineStatus(venueId,auth.token).then(setOnline).catch(()=>{});
  });
  return()=>sub.remove();
 },[auth.token,venueId]);
 const [payMsg,setPayMsg]=useState(''),[payError,setPayError]=useState('');
 // Booking requests as a list or on a day calendar; on the calendar only the tapped booking is detailed below.
 const [view,setView]=useState<'list'|'calendar'>('list'),[selectedId,setSelectedId]=useState(0);
 const [tab,setTab]=useState<VenueManageTab>(VENUE_MANAGE_TAB_IDS.includes(String(params.tab) as VenueManageTab)?String(params.tab) as VenueManageTab:'requests');
 const visibleTabs=VENUE_MANAGE_TAB_IDS.filter(x=>!(adminSetup&&(x==='requests'||x==='stats'))&&!(x==='settings'&&!isManager));
 useEffect(()=>{if(!visibleTabs.includes(tab))setTab(visibleTabs[0]??'courts');},[visibleTabs.join(','),tab]);

 function applyOffer(o:BookingOffer,withHours:boolean){
  setOffer(o);
  setCourts(o.courts.map(c=>({id:c.id,name:c.name,sport:c.sport??'',price:priceField(c.priceCents),slotMinutes:c.slotMinutes,active:c.active})));
  if(withHours){setPayMethod(o.paymentMethod??'MBWAY');if(o.mbwayPhone)setPayPhone(phoneLabel(o.mbwayPhone));}
  setCancelHours(o.cancelHours??0);setRefundMode(o.refundMode??'MANUAL');
  if(withHours)setWeek([1,2,3,4,5,6,7].map(d=>o.hours.filter(h=>h.dayOfWeek===d).map(h=>({open:h.openTime,close:h.closeTime}))));
 }

 useFocusEffect(useCallback(()=>{
  let alive=true;
  const token=auth.token;
  if(!token||!venueId){setLoading(false);return()=>{alive=false;};}
  setLoading(true);setError('');setOffer(null);
  void (async()=>{
   const [o,r,m,st,on]=await Promise.allSettled([managerOffer(venueId,token),venueRequests(venueId,token),managedVenues(token),
    managementStatus(venueId,token),venueOnlineStatus(venueId,token)]);
   if(!alive)return;
   venueBlocked(venueId,token).then(list=>{if(alive)setBlocked(list);}).catch(()=>{ /* managers only */ });
   setOnline(on.status==='fulfilled'?on.value:null);
   const admin=st.status==='fulfilled'&&!st.value.manager&&!!st.value.adminSetup;
   setAdminSetup(admin);
   if(st.status==='fulfilled'){setIsManager(!!st.value.manager);setPaused(!!st.value.paused);setUpcoming(st.value.upcomingConfirmed??0);}
   if(admin&&!(m.status==='fulfilled'&&m.value.some(v=>v.venueId===venueId))){
    venueDetails(venueId).then(v=>{if(alive)setName(v?.name??'');}).catch(()=>{ /* name is optional */ });
   }
   if(o.status==='fulfilled')applyOffer(o.value,true);else setError(bookingError(o.reason,t('Não foi possível carregar a gestão do recinto.')));
   if(r.status==='fulfilled')setRequests(r.value);
   if(m.status==='fulfilled')setName(m.value.find(v=>v.venueId===venueId)?.name??'');
   setLoading(false);
  })();
  return()=>{alive=false;};
 },[auth.token,venueId]));

 async function togglePause(){
  if(!auth.token||presenceBusy)return;
  setPresenceBusy(true);setPresenceError('');
  try{const st=await pauseVenueBookings(venueId,auth.token,!paused);setPaused(!!st.paused);}
  catch(e){setPresenceError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setPresenceBusy(false);}
 }

 function askLeave(){
  const lines=[upcoming===1?t('Tens 1 reserva confirmada para os próximos dias. Avisamos o jogador de que se mantém combinada contigo.')
   :upcoming>1?t('Tens {n} reservas confirmadas para os próximos dias. Avisamos os jogadores de que se mantêm combinadas contigo.',{n:upcoming}):'',
   t('Se fores o último responsável, os pedidos por responder são recusados e os jogadores são avisados.')].filter(Boolean);
  Alert.alert(t('Deixar de gerir este recinto?'),lines.join('\n\n'),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Sim, deixar de gerir'),style:'destructive',onPress:()=>{void leave();}}]);
 }

 async function leave(){
  if(!auth.token||presenceBusy)return;
  setPresenceBusy(true);setPresenceError('');
  try{await leaveVenueManagement(venueId,auth.token);router.replace(`/venues/${venueId}`);}
  catch(e){setPresenceError(bookingError(e,t('Não foi possível sair da gestão. Tenta outra vez.')));}
  finally{setPresenceBusy(false);}
 }

 async function storeRules(){
  if(!auth.token||busy)return;
  setBusy(true);setRulesMsg('');setRulesError('');
  try{const o=await saveCancellationRules(venueId,auth.token,cancelHours,refundMode);setCancelHours(o.cancelHours??0);setRefundMode(o.refundMode??'MANUAL');setRulesMsg(t('Regras guardadas.'));}
  catch(e){setRulesError(bookingError(e,t('Não foi possível guardar as regras.')));}
  finally{setBusy(false);}
 }

 async function venueCancel(r:VenueBooking){
  if(!auth.token||busy||cancelReason.trim().length<3)return;
  setBusy(true);setRequestError('');
  try{const updated=await cancelBookingByVenue(r.id,auth.token,cancelReason.trim(),payMethod==='ONLINE'&&cancelRefund);
   setCancellingId(0);setRequests(list=>list.map(x=>x.id===updated.id?updated:x));}
  catch(e){setRequestError(bookingError(e,t('Não foi possível cancelar a reserva.')));}
  finally{setBusy(false);}
 }

 async function decide(r:VenueBooking,confirm:boolean){
  if(!auth.token||busy)return;
  setBusy(true);setRequestError('');
  try{
   const updated=await answerBooking(r.id,auth.token,confirm,(notes[r.id]??'').trim()||null);
   setRequests(list=>list.map(x=>x.id===updated.id?updated:x));
  }catch(e){setRequestError(bookingError(e,t('Não foi possível responder ao pedido.')));}
  finally{setBusy(false);}
 }
 async function storePayment(){
  if(!auth.token||busy)return;
  setBusy(true);setPayError('');setPayMsg('');
  try{const o=await saveVenuePayment(venueId,auth.token,payMethod,payMethod==='MBWAY'?payPhone.trim():null);
   setPayMethod(o.paymentMethod??null);setPayMsg(t('Pagamento guardado.'));}
  catch(e){setPayError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 async function startOnboarding(){
  if(!auth.token||busy)return;
  setBusy(true);setPayError('');
  try{const link=await venueOnlineOnboarding(venueId,auth.token);
   if(link?.url?.startsWith('https://')){awaitingStripe.current=true;await Linking.openURL(link.url);}}
  catch(e){setPayError(bookingError(e,t('Não foi possível abrir a Stripe. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 async function block(r:VenueBooking){
  if(!auth.token||busy||!blockReason)return;
  setBusy(true);setRequestError('');
  try{
   const added=await blockRequester(r.id,auth.token,blockReason);
   setBlocked(list=>[added,...list.filter(x=>x.id!==added.id)]);setBlocking(0);
   setRequests(await venueRequests(venueId,auth.token));
  }catch(e){setRequestError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 async function unblock(x:VenueBlock){
  if(!auth.token||busy)return;
  setBusy(true);setRequestError('');
  try{setBlocked(await unblockPlayer(venueId,x.id,auth.token));}
  catch(e){setRequestError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 async function paidReceived(r:VenueBooking,paid:boolean){
  if(!auth.token||busy)return;
  setBusy(true);setRequestError('');
  try{const updated=await confirmBookingPaid(r.id,auth.token,paid);setRequests(list=>list.map(x=>x.id===updated.id?updated:x));}
  catch(e){setRequestError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 async function storeCourts(){
  if(!auth.token||busy)return;
  const input=[];
  for(const c of courts){
   const cents=parsePrice(c.price);
   if(cents===undefined){setCourtsError(t('Indica o preço em euros, por exemplo 24 ou 24,50.'));return;}
   input.push({id:c.id,name:c.name.trim(),sport:c.sport.trim()||null,priceCents:cents,slotMinutes:c.slotMinutes,active:c.active});
  }
  setBusy(true);setCourtsError('');setCourtsMsg('');
  try{applyOffer(await saveCourts(venueId,auth.token,input),false);setCourtsMsg(t('Campos guardados.'));}
  catch(e){setCourtsError(bookingError(e,t('Não foi possível guardar os campos.')));}
  finally{setBusy(false);}
 }
 async function storeHours(){
  if(!auth.token||busy)return;
  const rows:BookingHours[]=[];
  week.forEach((ranges,i)=>ranges.forEach(r=>rows.push({dayOfWeek:i+1,openTime:r.open.trim(),closeTime:r.close.trim()})));
  const problem=validateHours(rows);
  if(problem){setHoursError(problem==='format'?t('Indica as horas no formato HH:mm.'):problem==='order'?
   t('A hora de abertura tem de ser antes da hora de fecho.'):t('Há horários sobrepostos no mesmo dia.'));return;}
  setBusy(true);setHoursError('');setHoursMsg('');
  try{applyOffer(await saveHours(venueId,auth.token,rows),true);setHoursMsg(t('Horário guardado.'));}
  catch(e){setHoursError(bookingError(e,t('Não foi possível guardar o horário.')));}
  finally{setBusy(false);}
 }
 const editCourt=(i:number,patch:Partial<CourtRow>)=>setCourts(list=>list.map((c,j)=>j===i?{...c,...patch}:c));
 const editRange=(d:number,i:number,patch:Partial<Range>)=>setWeek(w=>w.map((rs,j)=>j===d?rs.map((r,k)=>k===i?{...r,...patch}:r):rs));

 if(!auth.token)return <Page><Message>{t('Inicia sessão para gerir o recinto.')}</Message></Page>;
 return <Page>
  <Text style={styles.h1}>{name||t('Recinto')}</Text>
  {loading?<Loader/>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {offer&&!error?<Text style={[styles.state,!paused&&offer.acceptsBookings&&styles.stateOn]}>{paused
   ?'⏸ '+t('Reservas em pausa. Os jogadores não veem horários livres até retomares.')
   :offer.acceptsBookings
   ?'✓ '+t('Aceita reservas na Jynlo. Os jogadores já veem os teus horários livres.')
   :t('Ainda não aceita reservas: adiciona pelo menos um campo e o horário de funcionamento.')}</Text>:null}

  {adminSetup?<Text style={styles.admin}>{t('Estás a configurar este recinto como administração da Jynlo. As reservas só abrem quando o recinto tiver um responsável aprovado, e é ele que responde aos pedidos.')}</Text>:null}
  {offer&&!error?<>
  <VenueManageTabs tabs={visibleTabs} active={tab} onChange={setTab} pending={requests.filter(r=>r.status==='PENDING'&&!r.payBy).length} needsSetup={!offer.courts.length||!offer.hours.length}/>
  {tab==='requests'&&!adminSetup?<View style={styles.card}>
   <Text style={styles.h2}>{t('Pedidos de reserva')}</Text>
   <View style={styles.chips}>
    {(['list','calendar'] as const).map(v=><Pressable key={v} accessibilityRole="radio" accessibilityState={{checked:view===v}}
      onPress={()=>{setView(v);if(v==='list')setSelectedId(0);}} style={[styles.chip,view===v&&styles.chipOn]}>
     <Text style={[styles.chipText,view===v&&styles.chipTextOn]}>{v==='list'?t('Lista'):''+t('Calendário')}</Text></Pressable>)}
   </View>
   {view==='calendar'?<>
    <VenueDayCalendar bookings={requests} courts={offer.courts} hours={offer.hours} selectedId={selectedId} onSelect={setSelectedId}/>
    {!selectedId?<Text style={styles.muted}>{t('Toca numa reserva para ver os detalhes e responder.')}</Text>:null}
   </>:null}
   {!requests.length?<Text style={styles.muted}>{t('Ainda não há pedidos.')}</Text>:null}
   {(view==='list'?requests:requests.filter(r=>r.id===selectedId)).map(r=><View key={r.id} style={styles.row}>
    <Text style={styles.strong}>{lisbonDateTime(r.startAt)}–{lisbonTime(r.endAt)} · {r.courtName}</Text>
    <Text style={styles.muted}>@{r.requesterUsername}{formatPrice(r.priceCents,language)?' · '+formatPrice(r.priceCents,language):''} · {r.status==='PENDING'&&r.payBy?t('À espera de pagamento'):bookingStatusLabel(r.status,true)}</Text>
    {r.playerNote?<Text style={styles.note}>“{r.playerNote}”</Text>:null}
    {r.status==='CONFIRMED'?<View style={styles.payRow}>
     <Text style={[styles.muted,r.paidConfirmedAt?{color:tc('#7ae5c5'),fontWeight:'800'}:r.paidClaimedAt?{color:tc('#fcd34d')}:null]}>
      {r.paidConfirmedAt?t('Pago'):r.paidClaimedAt?t('Diz que pagou'):t('Por pagar')}</Text>
     <Button secondary={!!r.paidConfirmedAt} title={r.paidConfirmedAt?t('Anular'):t('Pagamento recebido')} disabled={busy}
      onPress={()=>{void paidReceived(r,!r.paidConfirmedAt);}}/>
    </View>:null}
    {r.status==='CONFIRMED'?(cancellingId===r.id?<View style={styles.cancelBox}>
     <Text style={styles.strong}>{t('Cancelar esta reserva?')}</Text>
     <Text style={styles.muted}>{t('O jogador é avisado com o motivo.')}</Text>
     <TextInput value={cancelReason} onChangeText={setCancelReason} maxLength={300} placeholder={t('Motivo (obrigatório)')}
      placeholderTextColor={C.muted} accessibilityLabel={t('Motivo do cancelamento')} style={styles.input}/>
     {payMethod==='ONLINE'?<View style={styles.switchRow}>
      <Text style={[styles.muted,{flex:1}]}>{t('Devolver o pagamento feito na app')}</Text>
      <Switch value={cancelRefund} onValueChange={setCancelRefund} accessibilityLabel={t('Devolver o pagamento feito na app')}/>
     </View>:<Text style={styles.muted}>{t('Se o jogador já pagou, combinas a devolução diretamente com ele.')}</Text>}
     <Button secondary title={t('Voltar')} onPress={()=>setCancellingId(0)}/>
     <Button danger title={t('Cancelar reserva')} disabled={busy||cancelReason.trim().length<3} onPress={()=>{void venueCancel(r);}}/>
    </View>:<Button secondary title={t('Cancelar reserva')} disabled={busy} onPress={()=>{setCancellingId(r.id);setCancelReason('');setCancelRefund(false);}}/>):null}
    {r.status==='PENDING'&&r.payBy?<Text style={styles.muted}>⏳ {t('O jogador está a pagar. A reserva fica confirmada sozinha quando o pagamento chegar.')}</Text>
    :r.status==='PENDING'?<>
     <TextInput value={notes[r.id]??''} onChangeText={v=>setNotes(n=>({...n,[r.id]:v}))} maxLength={300}
      placeholder={t('Mensagem (opcional)')} placeholderTextColor={C.muted} accessibilityLabel={t('Mensagem para o jogador')} style={styles.input}/>
     <Button title={t('Confirmar')} disabled={busy} onPress={()=>{void decide(r,true);}}/>
     <Button secondary title={t('Recusar')} disabled={busy} onPress={()=>{void decide(r,false);}}/>
    </>:null}
    {isBlocked(r.requesterUsername)?<Text style={styles.muted}>{t('Este jogador já não pode reservar aqui.')}</Text>
     :blocking===r.id?<View style={styles.block}>
      <Text style={styles.strong}>{t('Deixar de aceitar reservas de {u}?',{u:'@'+r.requesterUsername})}</Text>
      <Text style={styles.muted}>{t('Os pedidos pendentes dele são recusados e ele deixa de poder pedir reservas aqui. Não é avisado do motivo e podes desfazer quando quiseres.')}</Text>
      <View style={styles.chips}>
       {BLOCK_REASONS.map(x=><Pressable key={x.id} accessibilityRole="radio" accessibilityState={{checked:blockReason===x.id}}
         onPress={()=>setBlockReason(x.id)} style={[styles.chip,blockReason===x.id&&styles.chipOn]}>
        <Text style={[styles.chipText,blockReason===x.id&&styles.chipTextOn]}>{t(x.label)}</Text></Pressable>)}
      </View>
      <Button danger title={t('Bloquear reservas')} disabled={busy||!blockReason} onPress={()=>{void block(r);}}/>
      <Button secondary title={t('Cancelar')} onPress={()=>setBlocking(0)}/>
     </View>
     :r.status!=='PENDING'?<Pressable accessibilityRole="button" style={styles.blockLink}
       onPress={()=>{setBlocking(r.id);setBlockReason(r.status==='CONFIRMED'&&!r.paidConfirmedAt?'NOT_PAID':'');}}>
      <Text style={styles.blockLinkText}>{t('Não aceitar mais reservas deste jogador')}</Text></Pressable>:null}
   </View>)}
   {requestError?<Text style={styles.error}>{requestError}</Text>:null}
  </View>:null}
  {tab==='stats'&&!adminSetup&&auth.token&&venueId>0?<VenueStatsPanel venueId={venueId} token={auth.token} sport={offer?.courts?.[0]?.sport??null}/>:null}
  {tab==='team'&&!adminSetup&&blocked.length?<View style={styles.card}>
   <Text style={styles.h2}>{t('Jogadores que já não podem reservar')}</Text>
   <Text style={styles.muted}>{t('Só o recinto vê esta lista.')}</Text>
   {blocked.map(x=><View key={x.id} style={styles.row}>
    <Text style={styles.strong}>@{x.username} <Text style={styles.muted}>· {t(BLOCK_REASONS.find(b=>b.id===x.reason)?.label??'Outro motivo')}</Text></Text>
    <Button secondary title={t('Voltar a aceitar')} disabled={busy} onPress={()=>{void unblock(x);}}/>
   </View>)}
  </View>:null}

  {tab==='team'&&auth.token&&venueId>0?<VenueTeamPanel venueId={venueId} token={auth.token}/>:null}

  {tab==='courts'?<View style={styles.card}>
   <Text style={styles.h2}>{t('Campos')}</Text>
   <Text style={styles.muted}>{t('O preço é por reserva. Recebes por MB WAY ou no local, como escolheres em baixo. Deixa em branco se preferires combinar no local.')}</Text>
   {courts.map((c,i)=><View key={i} style={styles.row}>
    <TextInput value={c.name} onChangeText={v=>editCourt(i,{name:v})} maxLength={80} placeholder={t('Ex.: Campo 1')}
     placeholderTextColor={C.muted} accessibilityLabel={t('Nome')} style={styles.input}/>
    <TextInput value={c.sport} onChangeText={v=>editCourt(i,{sport:v})} maxLength={80} placeholder={t('Ex.: Padel')}
     placeholderTextColor={C.muted} accessibilityLabel={t('Modalidade')} style={styles.input}/>
    <TextInput value={c.price} onChangeText={v=>editCourt(i,{price:v})} maxLength={8} keyboardType="decimal-pad"
     placeholder={t('Preço (€)')} placeholderTextColor={C.muted} accessibilityLabel={t('Preço (€)')} style={styles.input}/>
    <View style={styles.chips}>
     {DURATIONS.map(m=><Pressable key={m} accessibilityRole="button" accessibilityState={{selected:c.slotMinutes===m}}
       onPress={()=>editCourt(i,{slotMinutes:m})} style={[styles.chip,c.slotMinutes===m&&styles.chipOn]}>
      <Text style={[styles.chipText,c.slotMinutes===m&&styles.chipTextOn]}>{t('{n} min',{n:m})}</Text>
     </Pressable>)}
    </View>
    <View style={styles.switchRow}>
     <Text style={styles.muted}>{t('Disponível')}</Text>
     <Switch value={c.active} onValueChange={v=>editCourt(i,{active:v})} accessibilityLabel={t('Disponível')}/>
    </View>
    <Button secondary title={t('Remover campo')} onPress={()=>{setCourts(list=>list.filter((_,j)=>j!==i));setCourtsMsg(t('Carrega em «Guardar campos» para confirmar.'));}}/>
   </View>)}
   <Button secondary title={'＋ '+t('Adicionar campo')}
    onPress={()=>setCourts(list=>[...list,{id:null,name:t('Campo {n}',{n:list.length+1}),sport:'',price:'',slotMinutes:60,active:true}])}/>
   <Button title={t('Guardar campos')} disabled={busy} onPress={()=>{void storeCourts();}}/>
   {courtsMsg?<Text style={styles.ok}>{courtsMsg}</Text>:null}
   {courtsError?<Text style={styles.error}>{courtsError}</Text>:null}
  </View>:null}

  {tab==='payments'?<View style={styles.card}>
   <Text style={styles.h2}>{t('Pagamento das reservas')}</Text>
   <Text style={styles.muted}>{t('Como queres receber as reservas? A Jynlo não cobra nada e não recebe nem guarda dinheiro.')}</Text>
   {(()=>{const manual=payMethod==='MBWAY'||payMethod==='IN_PERSON';return <>
   <Pressable accessibilityRole="radio" accessibilityState={{checked:manual}} onPress={()=>{if(!manual)setPayMethod('MBWAY');}} style={[styles.payType,manual&&styles.payTypeOn]}>
    <Text style={styles.strong}>🤝 {t('Pagamento fora da app (manual)')}</Text>
    <Text style={styles.muted}>{t('Confirmas o pedido e o jogador paga-te fora da app, da forma que escolheres.')}</Text>
   </Pressable>
   {manual?<>
    <View style={styles.chips}>
     {(['MBWAY','IN_PERSON'] as const).map(m=><Pressable key={m} accessibilityRole="radio" accessibilityState={{checked:payMethod===m}}
       onPress={()=>setPayMethod(m)} style={[styles.chip,payMethod===m&&styles.chipOn]}>
      <Text style={[styles.chipText,payMethod===m&&styles.chipTextOn]}>{m==='MBWAY'?t('MB WAY para o número do recinto'):t('No recinto (dinheiro, cartão…)')}</Text>
     </Pressable>)}
    </View>
    {payMethod==='MBWAY'?<>
     <TextInput value={payPhone} onChangeText={setPayPhone} maxLength={20} keyboardType="phone-pad" placeholder="912 345 678"
      placeholderTextColor={C.muted} accessibilityLabel={t('Número MB WAY do recinto')} style={styles.input}/>
     <Text style={styles.muted}>{t('Só quem tem uma reserva confirmada vê este número.')}</Text>
    </>:null}
    <Text style={styles.muted}>{t('Marcas «Pagamento recebido» quando o dinheiro chegar.')}</Text>
   </>:null}
   {online?.available?<Pressable accessibilityRole="radio" accessibilityState={{checked:payMethod==='ONLINE'}} onPress={()=>setPayMethod('ONLINE')} style={[styles.payType,payMethod==='ONLINE'&&styles.payTypeOn]}>
    <Text style={styles.strong}>⚡ {t('Pagamento na app (automático)')}</Text>
    <Text style={styles.muted}>{t('O jogador paga na Jynlo ao reservar, por MB WAY ou cartão, e a reserva fica confirmada sozinha.')}</Text>
   </Pressable>:null}
   {payMethod==='ONLINE'?<>
    <Text style={styles.muted}>{t('Precisas de uma conta Stripe: o dinheiro vai direto para ela. A Stripe desconta a comissão dela (cerca de 1,5% + 0,25 € por pagamento); a Jynlo não cobra nada.')}</Text>
    {online?.chargesEnabled?<Text style={styles.ok}>{t('A conta Stripe do recinto está ativa.')}</Text>
     :adminSetup?<Text style={styles.muted}>{t('Só quem gere o recinto pode ligar a conta Stripe da empresa.')}</Text>
     :<>
      <Text style={styles.muted}>{online?.connected?t('Falta acabar o registo na Stripe.'):t('Primeiro liga a conta Stripe do recinto. Os dados da empresa e o IBAN ficam na Stripe, não na Jynlo.')}</Text>
      <Button secondary title={(online?.connected?t('Continuar na Stripe'):t('Ligar conta Stripe do recinto'))+' ↗'} disabled={busy} onPress={()=>{void startOnboarding();}}/>
     </>}
   </>:null}
   </>;})()}
   <Button title={t('Guardar pagamento')} disabled={busy||!payMethod||(payMethod==='ONLINE'&&!online?.chargesEnabled)} onPress={()=>{void storePayment();}}/>
   {payMsg?<Text style={styles.ok}>{payMsg}</Text>:null}
   {payError?<Text style={styles.error}>{payError}</Text>:null}
  </View>:null}
  {tab==='payments'?<View style={styles.card}>
   <Text style={styles.h2}>{t('Regras de cancelamento')}</Text>
   <Text style={styles.muted}>{t('As regras são tuas. Os jogadores veem-nas antes de pedir a reserva.')}</Text>
   <Text style={styles.strong}>{t('Os jogadores podem cancelar uma reserva confirmada')}</Text>
   <View style={styles.chips}>
    {[0,2,6,12,24,48].map(h=><Pressable key={h} accessibilityRole="radio" accessibilityState={{checked:cancelHours===h}}
      onPress={()=>setCancelHours(h)} style={[styles.chip,cancelHours===h&&styles.chipOn]}>
     <Text style={[styles.chipText,cancelHours===h&&styles.chipTextOn]}>{h===0?t('Até à hora do jogo'):t('{n} h antes',{n:h})}</Text>
    </Pressable>)}
   </View>
   <Text style={styles.strong}>{t('Se cancelarem dentro do prazo, o pagamento feito na app')}</Text>
   <View style={styles.chips}>
    {(['MANUAL','ALWAYS','NEVER'] as const).map(m=><Pressable key={m} accessibilityRole="radio" accessibilityState={{checked:refundMode===m}}
      onPress={()=>setRefundMode(m)} style={[styles.chip,refundMode===m&&styles.chipOn]}>
     <Text style={[styles.chipText,refundMode===m&&styles.chipTextOn]}>{m==='MANUAL'?t('Decido caso a caso'):m==='ALWAYS'?t('É devolvido automaticamente'):t('Não é devolvido')}</Text>
    </Pressable>)}
   </View>
   <Text style={styles.muted}>{t('Pedidos ainda sem resposta podem sempre ser retirados, e o que tiver sido pago volta ao jogador.')}</Text>
   <Button title={t('Guardar regras')} disabled={busy} onPress={()=>{void storeRules();}}/>
   {rulesMsg?<Text style={styles.ok}>{rulesMsg}</Text>:null}
   {rulesError?<Text style={styles.error}>{rulesError}</Text>:null}
  </View>:null}
  {tab==='courts'?<View style={styles.card}>
   <Text style={styles.h2}>{t('Horário de funcionamento')}</Text>
   <Text style={styles.muted}>{t('Os horários livres são criados a partir deste horário e da duração de cada campo.')}</Text>
   {week.map((ranges,d)=><View key={d} style={styles.row}>
    <Text style={styles.strong}>{t(WEEKDAYS[d]??'')}</Text>
    {!ranges.length?<Text style={styles.muted}>{t('Fechado')}</Text>:null}
    {ranges.map((r,i)=><View key={i} style={styles.range}>
     <TextInput value={r.open} onChangeText={v=>editRange(d,i,{open:v})} maxLength={5} placeholder="09:00"
      placeholderTextColor={C.muted} accessibilityLabel={t('Abre')} style={[styles.input,styles.time]}/>
     <Text style={styles.muted}>–</Text>
     <TextInput value={r.close} onChangeText={v=>editRange(d,i,{close:v})} maxLength={5} placeholder="22:00"
      placeholderTextColor={C.muted} accessibilityLabel={t('Fecha')} style={[styles.input,styles.time]}/>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Retirar período')} style={styles.remove}
      onPress={()=>setWeek(w=>w.map((rs,j)=>j===d?rs.filter((_,k)=>k!==i):rs))}><Text style={styles.removeText}>×</Text></Pressable>
    </View>)}
    {ranges.length<3?<Pressable accessibilityRole="button" style={styles.addRange}
      onPress={()=>setWeek(w=>w.map((rs,j)=>j===d?[...rs,{open:'09:00',close:'22:00'}]:rs))}>
     <Text style={styles.linkText}>＋ {t('Período')}</Text></Pressable>:null}
   </View>)}
   <Button secondary title={t('Copiar segunda para todos os dias')} onPress={()=>setWeek(w=>w.map((rs,j)=>j===0?rs:(w[0]??[]).map(r=>({...r}))))}/>
   <Button title={t('Guardar horário')} disabled={busy} onPress={()=>{void storeHours();}}/>
   {hoursMsg?<Text style={styles.ok}>{hoursMsg}</Text>:null}
   {hoursError?<Text style={styles.error}>{hoursError}</Text>:null}
  </View>:null}
  {tab==='settings'&&isManager?<View style={styles.card}>
   <Text style={styles.h2}>{t('A tua presença na Jynlo')}</Text>
   <Text style={styles.muted}>{t('Sem custos e sem fidelização. Podes pausar ou sair quando quiseres.')}</Text>
   <View style={styles.row}>
    <Text style={styles.strong}>{paused?t('Reservas em pausa'):t('Pausar reservas')}</Text>
    <Text style={styles.muted}>{paused?t('Os campos, o horário e o pagamento continuam guardados. Retoma quando quiseres.')
     :t('Deixas de receber pedidos novos. Os campos, o horário e o pagamento ficam guardados e as reservas já feitas mantêm-se.')}</Text>
    <Button secondary={!paused} disabled={presenceBusy} title={presenceBusy?t('A guardar…'):paused?t('Retomar reservas'):t('Pausar reservas')} onPress={()=>{void togglePause();}}/>
   </View>
   <View style={styles.row}>
    <Text style={styles.strong}>{t('Deixar de gerir este recinto')}</Text>
    <Text style={styles.muted}>{t('A página do recinto continua na Jynlo, só deixas de ser responsável por ela. Podes voltar a pedir a gestão mais tarde.')}</Text>
    <Button danger disabled={presenceBusy} title={t('Deixar de gerir')} onPress={askLeave}/>
   </View>
   {presenceError?<Text style={styles.error}>{presenceError}</Text>:null}
  </View>:null}
  </>:null}
 </Page>;
}

const styles=StyleSheet.create({
 admin:{color:tc('#fde68a'),fontWeight:'600',backgroundColor:tc('rgba(252,211,77,.12)'),padding:12,borderRadius:14},
 h1:{color:C.white,fontSize:26,fontWeight:'900',marginBottom:6},
 h2:{color:C.white,fontSize:18,fontWeight:'900'},
 state:{color:tc('#fcd34d'),fontWeight:'800',fontSize:14,lineHeight:20,marginBottom:10},stateOn:{color:tc('#7ae5c5')},
 card:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface,marginBottom:14},
 row:{gap:8,paddingTop:10,borderTopWidth:1,borderTopColor:C.border},
 strong:{color:C.white,fontWeight:'900',fontSize:15},
 muted:{color:C.muted,fontSize:14,lineHeight:20},
 note:{color:C.white,fontStyle:'italic'},
 input:{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.background,color:C.white,fontSize:15},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{minHeight:44,paddingHorizontal:12,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.border},
 chipOn:{backgroundColor:tc('#62e6c4'),borderColor:tc('#62e6c4')},
 chipText:{color:C.white,fontWeight:'800'},chipTextOn:{color:tc('#063a35')},
 switchRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:44},
 range:{flexDirection:'row',alignItems:'center',gap:8},
 time:{width:86,textAlign:'center'},
 remove:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.border},
 removeText:{color:C.white,fontSize:20,fontWeight:'800'},
 addRange:{minHeight:44,justifyContent:'center'},
 linkText:{color:tc('#7ae5c5'),fontWeight:'800',fontSize:15},
 ok:{color:tc('#7ae5c5'),fontWeight:'800'},
 block:{gap:8,padding:12,borderRadius:12,backgroundColor:tc('rgba(255,180,180,.08)')},
 blockLink:{minHeight:44,justifyContent:'center'},blockLinkText:{color:tc('#ffb4b4'),fontWeight:'700',textDecorationLine:'underline'},
 payType:{gap:4,padding:12,borderRadius:14,borderWidth:1,borderColor:'rgba(148,190,200,.25)'},
 payTypeOn:{borderColor:'#62e6c4',backgroundColor:'rgba(98,230,196,.06)'},
 cancelBox:{gap:8,padding:12,borderRadius:14,borderWidth:1,borderColor:'rgba(255,180,180,.35)',backgroundColor:'rgba(255,180,180,.06)'},
 payRow:{gap:8},
 error:{color:tc('#ffb4b4'),fontSize:14}
});
