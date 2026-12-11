import {tc} from '../lib/theme-mode';
import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Linking,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t,useLanguage} from '../lib/i18n';
import {ApiError} from '../lib/api';
import {Button} from './UI';
import {C} from '../lib/theme';
import {myCompanies,type MyCompany} from '../lib/company-api';
import {bookingCheckout,bookingOffer,bookingSlots,claimVenue,claimVerification,resendVenueClaimCode,verifyVenueClaim,type ClaimRoleType,type ClaimVerification,managementStatus,requestBooking,venuePosterUrl,
 type BookingOffer,type BookingSlot,type BookingStatus,type CourtSlots,type DaySlots,type ManagementStatus} from '../lib/venue-jynlo-api';
import {formatPrice,lisbonTime,nextLisbonDays} from '../lib/venue-jynlo-booking.cjs';

export function bookingError(e:unknown,fallback:string):string{
 return e instanceof ApiError&&e.status>=400&&e.status<500&&e.message?e.message:fallback;
}

export function bookingStatusLabel(status:BookingStatus,forVenue:boolean):string{
 if(status==='PENDING')return forVenue?t('Por responder'):t('À espera do recinto');
 if(status==='CONFIRMED')return t('Confirmada');
 if(status==='DECLINED')return t('Recusada');
 return t('Cancelada');
}

/**
 * On a venue: book a free slot on Jynlo when the venue takes bookings, and
 * "Sou o responsável por este recinto" so the person running it can manage it.
 */
export default function VenueJynloBooking({venueId,venueName,token,sessionId,onOffer}:{venueId:number;venueName?:string;token:string|null;sessionId:number|null;onOffer?:(offer:BookingOffer)=>void}){
 const router=useRouter();
 const {language}=useLanguage();
 const days=useMemo(()=>nextLisbonDays(14),[]);
 const [offer,setOffer]=useState<BookingOffer|null>(null);
 const [status,setStatus]=useState<ManagementStatus|null>(null);
 const [day,setDay]=useState<string>(days[0]??'');
 const [slots,setSlots]=useState<DaySlots|null>(null);
 const [loadingSlots,setLoadingSlots]=useState(false),[slotsError,setSlotsError]=useState('');
 const [picked,setPicked]=useState<{court:CourtSlots;slot:BookingSlot}|null>(null);
 const [note,setNote]=useState(''),[sending,setSending]=useState(false),[sent,setSent]=useState(false),[sendError,setSendError]=useState('');
 const [claimOpen,setClaimOpen]=useState(false),[claimRole,setClaimRole]=useState(''),[claimPhone,setClaimPhone]=useState('');
 const [claiming,setClaiming]=useState(false),[claimError,setClaimError]=useState('');
 const [claimName,setClaimName]=useState(''),[claimRoleType,setClaimRoleType]=useState<ClaimRoleType>('OWNER'),[claimCertidao,setClaimCertidao]=useState('');
 const [verification,setVerification]=useState<ClaimVerification|null>(null),[claimCode,setClaimCode]=useState('');
 const [companies,setCompanies]=useState<MyCompany[]>([]),[claimCompanyId,setClaimCompanyId]=useState<number|null>(null);
 const [clubTipHidden,setClubTipHidden]=useState(false);
 function openClaim(){setClaimOpen(true);myCompanies(token).then(l=>setCompanies(l??[])).catch(()=>{/* optional */});}
 const loadVerification=()=>{if(token)claimVerification(venueId,token).then(v=>setVerification(v)).catch(()=>{/* optional */});};

 const loadSlots=useCallback(async(d:string)=>{
  setLoadingSlots(true);setSlotsError('');
  try{setSlots(await bookingSlots(venueId,d));}
  catch(e){setSlotsError(bookingError(e,t('Não foi possível carregar os horários.')));}
  finally{setLoadingSlots(false);}
 },[venueId]);

 useEffect(()=>{
  let alive=true;setOffer(null);setStatus(null);setSlots(null);setPicked(null);
  bookingOffer(venueId).then(o=>{if(!alive)return;setOffer(o);onOffer?.(o);if(o.acceptsBookings)void loadSlots(days[0]??'');}).catch(()=>{/* optional */});
  if(token)managementStatus(venueId,token).then(s=>{if(alive){setStatus(s);if(s.claimStatus==='PENDING'&&!s.manager)loadVerification();}}).catch(()=>{/* optional */});
  return()=>{alive=false;};
 },[venueId,token,loadSlots,days]);

 function dayLabel(d:string){
  if(d===days[0])return t('Hoje');
  if(d===days[1])return t('Amanhã');
  return new Intl.DateTimeFormat(language==='en'?'en-GB':language==='es'?'es-ES':'pt-PT',{weekday:'short',day:'2-digit',month:'2-digit',timeZone:'UTC'})
   .format(new Date(d+'T12:00:00Z'));
 }
 async function verifyClaim(){
  if(!token||claiming)return;
  setClaiming(true);setClaimError('');
  try{setVerification(await verifyVenueClaim(venueId,token,claimCode.trim()));setClaimCode('');}
  catch(e){setClaimError(bookingError(e,t('Não foi possível confirmar o código.')));}
  finally{setClaiming(false);}
 }
 async function resendClaimCode(){
  if(!token||claiming)return;
  setClaiming(true);setClaimError('');
  try{setVerification(await resendVenueClaimCode(venueId,token));}
  catch(e){setClaimError(bookingError(e,t('Não foi possível reenviar o código.')));}
  finally{setClaiming(false);}
 }
 function courtMeta(c:CourtSlots){
  return [c.sport,t('{n} min',{n:c.slotMinutes}),formatPrice(c.priceCents,language)].filter(Boolean).join(' · ');
 }
 async function send(){
  if(!picked||!token||sending)return;
  setSending(true);setSendError('');
  try{
   const booking=await requestBooking(venueId,token,picked.court.courtId,picked.slot.start,note.trim()||null,sessionId);
   // Automatic payment: straight to the payment page; paying confirms the booking.
   if(booking?.payBy){
    const link=await bookingCheckout(booking.id,token);
    setPicked(null);setNote('');
    if(link?.url?.startsWith('https://'))await Linking.openURL(link.url);
    router.push('/venue-bookings' as never);
    return;
   }
   setSent(true);setPicked(null);setNote('');void loadSlots(day);
  }catch(e){setSendError(bookingError(e,t('Não foi possível enviar o pedido. Tenta novamente.')));}
  finally{setSending(false);}
 }
 async function claim(){
  if(!token||claiming)return;
  setClaiming(true);setClaimError('');
  try{
   await claimVenue(venueId,token,claimRole.trim(),claimPhone.trim()||null,
    {fullName:claimName.trim(),roleType:claimRoleType,certidaoCode:claimCertidao.trim()||null,companyId:claimCompanyId});
   setClaimOpen(false);
   setStatus(s=>({manager:false,decisionNote:null,acceptsBookings:s?.acceptsBookings??false,claimStatus:'PENDING'}));
   loadVerification();
  }catch(e){setClaimError(bookingError(e,t('Não foi possível enviar o pedido. Tenta novamente.')));}
  finally{setClaiming(false);}
 }

 const price=picked?formatPrice(picked.court.priceCents,language):null;
 return <View style={{gap:12}}>
  {offer?.acceptsBookings?<View style={styles.panel}>
   <View style={styles.head}>
    <Text style={styles.title}>{t('Reservar na Jynlo')}</Text>
    <Text style={styles.badge}>✓ {t('Aceita reservas na Jynlo')}</Text>
   </View>
   <Text style={styles.hint}>{t('Escolhe o dia e o horário. O recinto confirma o pedido e pagas no local.')}</Text>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
    {days.map(d=><Pressable key={d} accessibilityRole="button" accessibilityState={{selected:d===day}}
      onPress={()=>{if(d===day)return;setDay(d);setPicked(null);void loadSlots(d);}} style={[styles.day,d===day&&styles.dayOn]}>
     <Text style={[styles.dayText,d===day&&styles.dayTextOn]}>{dayLabel(d)}</Text>
    </Pressable>)}
   </ScrollView>
   {loadingSlots?<Text style={styles.hint}>{t('A procurar horários…')}</Text>:null}
   {slotsError?<Text style={styles.error}>{slotsError}</Text>:null}
   {slots&&!loadingSlots?slots.courts.map(c=><View key={c.courtId} style={styles.court}>
    <Text style={styles.courtName}>{c.name}</Text>
    <Text style={styles.hint}>{courtMeta(c)}</Text>
    {c.slots.some(s=>s.free)?<View style={styles.slots}>
     {c.slots.map(s=>{const on=picked?.court.courtId===c.courtId&&picked.slot.start===s.start;
      return <Pressable key={s.start} accessibilityRole="button" disabled={!s.free}
       accessibilityLabel={s.free?t('Escolher {v}',{v:lisbonTime(s.start)}):t('{v} ocupado',{v:lisbonTime(s.start)})}
       accessibilityState={{disabled:!s.free,selected:on}}
       onPress={()=>{setPicked({court:c,slot:s});setSent(false);setSendError('');}}
       style={[styles.slot,!s.free&&styles.slotTaken,on&&styles.slotOn]}>
       <Text style={[styles.slotText,!s.free&&styles.slotTextTaken,on&&styles.slotTextOn]}>{lisbonTime(s.start)}</Text>
      </Pressable>;})}
    </View>:<Text style={styles.hint}>{t('Sem horários livres neste dia.')}</Text>}
   </View>):null}
   {picked?<View style={styles.confirm}>
    <Text style={styles.courtName}>{picked.court.name} · {dayLabel(day)} · {lisbonTime(picked.slot.start)}–{lisbonTime(picked.slot.end)}</Text>
    <Text style={styles.hint}>{offer?.paymentMethod==='MBWAY'||offer?.paymentMethod==='ONLINE'?(price??t('Preço no recinto')):price?t('{price} · pagas no recinto',{price}):t('Preço no recinto')}</Text>
    {offer?.paymentMethod==='MBWAY'?<Text style={styles.hint}>{t('Depois de o recinto confirmar, pagas por MB WAY ao recinto.')}</Text>:null}
    {offer?.paymentMethod==='ONLINE'?<Text style={styles.hint}>{t('Pagas já na app (MB WAY ou cartão) e a reserva fica confirmada.')}</Text>:null}
    <Text style={styles.hint}>↩️ {(offer?.cancelHours??0)>0?t('Podes cancelar até {n} h antes.',{n:offer?.cancelHours??0}):t('Podes cancelar até à hora do jogo.')} {offer?.refundMode==='ALWAYS'?t('Se pagares na app e cancelares a tempo, o dinheiro é devolvido.')
     :offer?.refundMode==='NEVER'?t('Se cancelares, o pagamento não é devolvido.'):t('A devolução de pagamentos fica ao critério do recinto.')}</Text>
    {token?<>
     <TextInput value={note} onChangeText={setNote} maxLength={300} multiline placeholder={t('Mensagem para o recinto (opcional)')}
      placeholderTextColor={C.muted} accessibilityLabel={t('Mensagem para o recinto (opcional)')} style={[styles.input,{minHeight:64}]}/>
     <Button title={sending?t('A enviar…'):offer?.paymentMethod==='ONLINE'&&picked.court.priceCents?t('Reservar e pagar'):t('Pedir reserva')} disabled={sending} onPress={()=>{void send();}}/>
     <Button secondary title={t('Cancelar')} disabled={sending} onPress={()=>setPicked(null)}/>
    </>:<Button title={t('Entra para pedir a reserva')} onPress={()=>router.push('/login')}/>}
   </View>:null}
   {sent?<View style={{gap:8}}>
    <Text style={styles.ok}>✓ {t('Pedido enviado. O recinto vai confirmar e recebes uma notificação.')}</Text>
    <Button secondary title={t('Ver as minhas reservas')} onPress={()=>router.push('/venue-bookings')}/>
   </View>:null}
   {sendError?<Text style={styles.error}>{sendError}</Text>:null}
  </View>:null}
  {!token&&offer&&!offer.managed?<View style={styles.invite} testID="venue-owner-invite">
      <Text style={styles.courtName}>{t('Gere este recinto?')}</Text>
      <Text style={styles.hint}>{t('Na Jynlo os jogadores já organizam jogos aqui. Queremos que, no futuro, também possam reservar o campo diretamente — sem custos para o recinto.')}</Text>
      <Button title={t('Fale connosco')} onPress={()=>{void Linking.openURL('https://jynlosports.com/for-venues');}}/>
     </View>:null}
  {token&&status?<View style={{gap:8}}>
   {status.manager||status.adminSetup?<>
     <Button secondary title={status.manager?t('Gerir campos e reservas'):t('Configurar campos e horário (administração)')}
      onPress={()=>router.push({pathname:'/venues/[id]/manage',params:{id:String(venueId)}})}/>
     <Button secondary title={t('Cartaz com código QR')+' ↗'}
      onPress={()=>{Linking.openURL(venuePosterUrl(venueId)).catch(()=>{ /* no browser available */ });}}/>
     {status.manager&&status.companyId===null&&!clubTipHidden?<View style={styles.confirm}>
      <Text style={styles.courtName}>🏟️ {t('Queres criar o perfil do teu clube?')}</Text>
      <Text style={styles.hint}>{t('As pessoas passam a poder seguir-te e ver as tuas novidades no feed. Podes juntar outros recintos e a tua equipa.')}</Text>
      <Button title={t('Criar o perfil do clube')} onPress={()=>router.push({pathname:'/companies',params:{recinto:String(venueId),nome:venueName||''}} as never)}/>
      <Button secondary title={t('Agora não')} onPress={()=>setClubTipHidden(true)}/>
     </View>:status.manager&&status.companyId?<Button secondary title={t('A minha empresa')}
      onPress={()=>router.push({pathname:'/companies/[id]',params:{id:String(status.companyId)}} as never)}/>:null}
    </>
   :status.claimStatus==='PENDING'?<View style={styles.confirm}>
     <Text style={styles.courtName}>{t('O teu pedido para gerir este recinto está a ser analisado.')}</Text>
     {verification?.status==='VERIFIED'?<Text style={styles.hint}>{t('Código confirmado. A equipa da Jynlo vai rever o pedido e avisar-te.')}</Text>
     :verification?.status==='CODE_SENT'?<>
       <Text style={styles.hint}>{t('Para confirmar que fazes parte do recinto, enviámos um código para o email público do recinto ({to}). Pede-o a quem gere esse email e escreve-o aqui.',{to:verification.sentTo||''})}</Text>
       <TextInput value={claimCode} onChangeText={setClaimCode} maxLength={8} keyboardType="number-pad" textContentType="oneTimeCode"
        placeholder={t('Código de 6 dígitos')} placeholderTextColor={C.muted} accessibilityLabel={t('Código de 6 dígitos')} style={styles.input}/>
       <Button title={claiming?t('A confirmar…'):t('Confirmar código')} disabled={claiming||claimCode.replace(/\s/g,'').length<6} onPress={()=>{void verifyClaim();}}/>
       <Button secondary title={t('Reenviar código')} disabled={claiming} onPress={()=>{void resendClaimCode();}}/>
     </>
     :verification?.status==='WAITING_FOR_JYNLO'?<Text style={styles.hint}>{t('Este recinto não tem um email público na Jynlo. A nossa equipa vai contactar o recinto pelo contacto público para confirmar o teu pedido.')}</Text>:null}
     {claimError?<Text style={styles.error}>{claimError}</Text>:null}
    </View>
   :!claimOpen?<>
     {offer&&!offer.managed&&status.claimStatus!=='REJECTED'?<View style={styles.invite} testID="venue-owner-invite">
      <Text style={styles.courtName}>{t('Gere este recinto?')}</Text>
      <Text style={styles.hint}>{t('Na Jynlo os jogadores já organizam jogos aqui. Queremos que, no futuro, também possam reservar o campo diretamente — sem custos para o recinto.')}</Text>
      <Button title={t('Fale connosco')} onPress={openClaim}/>
     </View>:<Pressable accessibilityRole="button" onPress={openClaim} style={styles.link}>
      <Text style={styles.linkText}>{t('Gerir este recinto na Jynlo')}</Text>
     </Pressable>}
     {status.claimStatus==='REJECTED'?<Text style={styles.hint}>{t('O teu último pedido não foi aprovado.')}{status.decisionNote?' '+status.decisionNote:''}</Text>:null}
   </>:<View style={styles.confirm}>
     <Text style={styles.courtName}>{t('Gerir este recinto na Jynlo')}</Text>
     <Text style={styles.hint}>{t('Depois de aprovado, podes adicionar os campos e o horário e receber pedidos de reserva.')}</Text>
     <TextInput value={claimName} onChangeText={setClaimName} maxLength={120} autoComplete="name"
      placeholder={t('O teu nome completo')} placeholderTextColor={C.muted}
      accessibilityLabel={t('O teu nome completo')} style={styles.input}/>
     <Text style={styles.hint}>{t('O teu cargo no recinto')}</Text>
     <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
      {([['OWNER',t('Dono')],['MANAGER',t('Gerente')],['STAFF',t('Funcionário')]] as const).map(([value,label])=>
       <Pressable key={value} accessibilityRole="radio" accessibilityState={{selected:claimRoleType===value}} onPress={()=>setClaimRoleType(value)}
        style={[styles.input,{minHeight:40,paddingVertical:8,borderColor:claimRoleType===value?C.mint:C.border}]}>
        <Text style={{color:claimRoleType===value?C.mint:C.white,fontWeight:'700'}}>{label}</Text>
       </Pressable>)}
     </View>
     {companies.length?<>
      <Text style={styles.hint}>{t('Em nome de')}</Text>
      <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
       {[{id:null as number|null,name:t('Só eu (podes juntá-lo a uma empresa mais tarde)')},...companies.map(c=>({id:c.id as number|null,name:c.name}))].map(o=>
        <Pressable key={String(o.id)} accessibilityRole="radio" accessibilityState={{selected:claimCompanyId===o.id}} onPress={()=>setClaimCompanyId(o.id)}
         style={[styles.input,{minHeight:40,paddingVertical:8,borderColor:claimCompanyId===o.id?C.mint:C.border}]}>
         <Text style={{color:claimCompanyId===o.id?C.mint:C.white,fontWeight:'700'}}>{o.name}</Text>
        </Pressable>)}
      </View>
      <Text style={styles.hint}>{t('Se escolheres uma empresa, o recinto entra logo nela quando o pedido for aprovado.')}</Text>
     </>:null}
     <TextInput value={claimRole} onChangeText={setClaimRole} maxLength={300} multiline
      placeholder={t('Qual é a tua ligação ao recinto?')} placeholderTextColor={C.muted}
      accessibilityLabel={t('Qual é a tua ligação ao recinto?')} style={[styles.input,{minHeight:72}]}/>
     <TextInput value={claimPhone} onChangeText={setClaimPhone} maxLength={40} keyboardType="phone-pad"
      placeholder={t('O teu telemóvel')} placeholderTextColor={C.muted}
      accessibilityLabel={t('O teu telemóvel')} style={styles.input}/>
     <TextInput value={claimCertidao} onChangeText={setClaimCertidao} maxLength={40} autoCapitalize="none"
      placeholder={t('Código da certidão permanente (opcional)')} placeholderTextColor={C.muted}
      accessibilityLabel={t('Código da certidão permanente (opcional)')} style={styles.input}/>
     <Text style={styles.hint}>{t('Se o recinto é uma empresa, ajuda-nos a confirmar mais depressa. Só guardamos o código.')}</Text>
     <Text style={styles.hint}>{t('Para confirmar que fazes parte do recinto, enviamos um código para o email público do recinto. Depois de aprovarmos, o recinto também é avisado.')}</Text>
     <Button title={claiming?t('A enviar…'):t('Enviar pedido')} disabled={claiming||claimRole.trim().length<10||claimName.trim().length<3||claimPhone.trim().length<9} onPress={()=>{void claim();}}/>
     <Button secondary title={t('Cancelar')} disabled={claiming} onPress={()=>setClaimOpen(false)}/>
     {claimError?<Text style={styles.error}>{claimError}</Text>:null}
   </View>}
  </View>:null}
  {!token?<Pressable accessibilityRole="button" onPress={()=>router.push('/login')} style={styles.link}>
   <Text style={styles.linkText}>{t('És o responsável por este recinto? Entra ou cria conta para pedir a gestão.')}</Text>
  </Pressable>:null}
 </View>;
}

const styles=StyleSheet.create({
 invite:{gap:8,padding:14,borderRadius:14,borderWidth:1,borderColor:'rgba(45,212,191,.35)',backgroundColor:'rgba(4,24,34,.6)'},
 panel:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface},
 head:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:8},
 title:{color:C.white,fontSize:18,fontWeight:'900'},
 badge:{color:tc('#063a35'),backgroundColor:tc('#62e6c4'),borderRadius:999,paddingHorizontal:10,paddingVertical:3,fontSize:12,fontWeight:'800',overflow:'hidden'},
 hint:{color:C.muted,fontSize:14,lineHeight:20},
 day:{minHeight:44,paddingHorizontal:14,justifyContent:'center',borderRadius:12,borderWidth:1,borderColor:C.border},
 dayOn:{backgroundColor:tc('#62e6c4'),borderColor:tc('#62e6c4')},
 dayText:{color:C.white,fontWeight:'800',fontSize:14},dayTextOn:{color:tc('#063a35')},
 court:{gap:6,paddingTop:10,borderTopWidth:1,borderTopColor:C.border},
 courtName:{color:C.white,fontSize:16,fontWeight:'900'},
 slots:{flexDirection:'row',flexWrap:'wrap',gap:8},
 slot:{minWidth:68,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:tc('rgba(94,230,200,0.5)')},
 slotTaken:{opacity:0.35},slotOn:{backgroundColor:tc('#62e6c4')},
 slotText:{color:C.white,fontWeight:'800',fontSize:15},slotTextTaken:{textDecorationLine:'line-through'},slotTextOn:{color:tc('#063a35')},
 confirm:{gap:10,padding:14,borderRadius:14,backgroundColor:C.background},
 input:{minHeight:46,paddingHorizontal:12,paddingVertical:10,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,color:C.white,fontSize:15,textAlignVertical:'top'},
 ok:{color:tc('#7ae5c5'),fontWeight:'800',fontSize:15},
 error:{color:tc('#ffb4b4'),fontSize:14},
 link:{minHeight:44,justifyContent:'center'},
 linkText:{color:tc('#7ae5c5'),fontWeight:'800',fontSize:15,textDecorationLine:'underline'}
});
