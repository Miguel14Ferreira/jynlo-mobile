import {AccountsOnlySwitch} from '../../src/components/AccountsOnlyToggle';
import {UnpaidJoinGuard} from '../../src/components/UnpaidJoinGuard';
import {tc} from '../../src/lib/theme-mode';
import {PaymentMethodGuide} from '../../src/components/PaymentMethodGuide';
import {offerPushAfter} from '../../src/lib/push-context-ask';
import React,{useCallback,useRef,useState} from 'react';
import {SportIcon} from '../../src/components/SportIcon';
import {Glyph} from '../../src/components/Glyph';
import {currentLocale,t} from '../../src/lib/i18n';
import {Alert,Linking,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {Badge,Button,DemoBanner,Message,Page} from '../../src/components/UI';
import SessionDraftLocationMap from '../../src/components/SessionDraftLocationMap';
import {DEMO_MODE,STORE_SHOTS,TUTORIAL,request,sessionDetail,inviteFromPreviousSession} from '../../src/lib/api';
import {repeatFormPatch,repeatInviteMessage} from '../../src/lib/session-repeat-core.cjs';
import {useAuth} from '../../src/lib/auth';
import {createSessionWithPayload} from '../../src/lib/session-create-api';
import {setPaymentMethod,setSessionAccountsOnly} from '../../src/lib/session-payments-api';
import {groupIban,LAST_IBAN_HOLDER_KEY,LAST_IBAN_KEY,normaliseIban,validIban} from '../../src/lib/iban';
import {OnlinePaymentNote,useOnlinePayments} from '../../src/components/OnlinePaymentChoice';
import * as SecureStore from 'expo-secure-store';
const LAST_MBWAY_KEY='jynlo.lastMbwayPhone';
import {createSessionPayload,isValidCustomSport,parseSessionDate,validateWeeklySlots,changeCommunityMode,formatLocalDateInput,formatLocalTimeInput,describeSessionConfirmation,chooseVenueLocation,detachVenueLocation} from '../../src/lib/session-create-core.cjs';
import {SPORTS} from '../../src/lib/sports';
import {C} from '../../src/lib/theme';
import {myCommunities} from '../../src/lib/community-api';
import {communityAllowsSport,communitySports} from '../../src/lib/community-core.cjs';
import {availableSessionSports} from '../../src/lib/session-community-sports.cjs';
import {venues,venueDetails} from '../../src/lib/parity-api';
import {linkBookingToSession,requestBooking} from '../../src/lib/venue-jynlo-api';
import {VenueSlotPicker,type PickedVenueSlot} from '../../src/components/VenueSlotPicker';
import {myPresets,createPreset,updatePreset,deletePreset,sharePreset} from '../../src/lib/session-preset-api';
import {presetFromForm,formFromPreset,presetNotesText,validatePresetName,MAX_PRESETS,type SessionPreset} from '../../src/lib/session-preset-core.cjs';
import {getCurrentSessionCoordinates,resolveSessionMapLink,describeSessionCoordinates,googleMapsPreview,validCoordinates} from '../../src/lib/session-location-api';
import type {SessionCoordinates} from '../../src/lib/session-location-api';
import type {CommunityGroup,VenueSummary} from '../../src/lib/types';
import type {CreateSessionForm} from '../../src/lib/session-create-core.cjs';
import {sessionChoices,levelLabel} from '../../src/lib/session-level-core.cjs';
import {sportMatches,sportName} from '../../src/lib/sport-names.cjs';

function emptySessionForm():CreateSessionForm{
 return {sport:'',day:'',time:'',city:'',address:'',latitude:null,longitude:null,locationConfirmed:false,
  maxParticipants:'10',price:'0',privateGame:false,password:'',meetingPointInstructions:'',externalConfirmedParticipants:'0',minParticipants:'10',registrationOpeningMode:'IMMEDIATE',communityId:null,registrationDay:'',registrationTime:'',recurrence:'NONE',recurrenceOccurrences:'4',recurrenceTimeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'',venueId:null,seasonGame:false,seasonOpenToEveryone:false,organiserPlays:true,communityRankingsEnabled:false,confirmActivateRankings:false,additionalWeeklySlots:[],communityShareIds:[]};
}

type CalendarProps={value:string;onSelect:(value:string)=>void;disabled?:boolean};
const POPULAR_SPORTS=['Futebol','Futsal','Padel','Basquetebol','Voleibol','Ténis','Corrida','Ciclismo','Karting'];
const QUICK_TIMES=['18:00','18:30','19:00','19:30','20:00','20:30','21:00','21:30','22:00'];
/** Today and the next 6 days, as «Hoje / Amanhã / Seg 7». */
function nextDays(){
 const out:{iso:string;week:string;day:string;label:string}[]=[];
 const base=new Date();
 for(let i=0;i<7;i++){
  const d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+i);
  const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const week=i===0?t('Hoje'):i===1?t('Amanhã'):d.toLocaleDateString(currentLocale(),{weekday:'short'}).replace('.','');
  out.push({iso,week:week.charAt(0).toUpperCase()+week.slice(1),day:String(d.getDate()),label:d.toLocaleDateString(currentLocale(),{weekday:'long',day:'numeric',month:'long'})});
 }
 return out;
}

function SessionDateCalendar({value,onSelect,disabled=false}:CalendarProps){
 const chosen=/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'';
 const [month,setMonth]=useState(()=>{
  const initial=chosen?new Date(value+'T12:00:00'):new Date();
  return new Date(initial.getFullYear(),initial.getMonth(),1);
 });
 React.useEffect(()=>{
  if(chosen){const date=new Date(chosen+'T12:00:00');if(!Number.isNaN(date.getTime()))setMonth(new Date(date.getFullYear(),date.getMonth(),1));}
 },[chosen]);
 const year=month.getFullYear(),index=month.getMonth();
 const firstWeekday=(new Date(year,index,1).getDay()+6)%7;
 const count=new Date(year,index+1,0).getDate();
 const cells=Array.from({length:Math.ceil((firstWeekday+count)/7)*7},(_,i)=>{
  const day=i-firstWeekday+1;
  return day>=1&&day<=count?day:null;
 });
 const today=new Date();
 const todayKey=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 const label=month.toLocaleDateString(currentLocale(),{month:'long',year:'numeric'});
 return <View style={{borderWidth:1,borderColor:C.muted,borderRadius:14,padding:12,gap:10,marginVertical:8}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Mês anterior')} disabled={disabled}
    onPress={()=>setMonth(new Date(year,index-1,1))} style={{padding:10}}>
    <Text style={{color:C.white,fontSize:19}}>‹</Text>
   </Pressable>
   <Text style={{color:C.white,fontWeight:'700',textTransform:'capitalize'}}>{label}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Mês seguinte')} disabled={disabled}
    onPress={()=>setMonth(new Date(year,index+1,1))} style={{padding:10}}>
    <Text style={{color:C.white,fontSize:19}}>›</Text>
   </Pressable>
  </View>
  <View style={{flexDirection:'row'}}>
   {['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(day=><Text key={day} style={{width:'14.285%',textAlign:'center',color:C.muted,fontSize:12}}>{t(day)}</Text>)}
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap'}}>
   {cells.map((day,i)=>{
    const key=day?[year,String(index+1).padStart(2,'0'),String(day).padStart(2,'0')].join('-'):'';
    const selected=key===chosen;
    const past=Boolean(key&&key<todayKey);
    return <View key={i} style={{width:'14.285%',padding:2}}>
     {day?<Pressable accessibilityRole="button" accessibilityLabel={key}
       accessibilityState={{selected,disabled:disabled||past}}
       disabled={disabled||past} onPress={()=>onSelect(key)}
       style={{height:38,alignItems:'center',justifyContent:'center',borderRadius:9,
        backgroundColor:selected?C.green:'transparent',opacity:past?0.35:1}}>
       <Text style={{color:selected?tc('#fff'):C.white,fontWeight:selected?'700':'400'}}>{day}</Text>
      </Pressable>:<View style={{height:38}}/>}
    </View>;
   })}
  </View>
  <Text style={{color:C.muted,fontSize:12}}>{t('Escolhe uma data de hoje em diante. A hora é definida abaixo.')}</Text>
 </View>;
}

/** The community's usual place fills an empty location; never overrides one already chosen. */
function withHabitualLocation(form:CreateSessionForm,community:{habitualLatitude?:number|null;habitualLongitude?:number|null;habitualCity?:string|null;habitualAddress?:string|null}):CreateSessionForm{
 if(form.locationConfirmed||form.venueId||form.city.trim()||form.address.trim())return form;
 const lat=community.habitualLatitude,lng=community.habitualLongitude;
 if(typeof lat!=='number'||typeof lng!=='number'||!Number.isFinite(lat)||!Number.isFinite(lng))return form;
 return {...form,city:community.habitualCity?.trim()||form.city,address:community.habitualAddress?.trim()||form.address,
  latitude:lat,longitude:lng,locationConfirmed:true};
}


export default function CreateSessionScreen(){
 const auth=useAuth(),router=useRouter(),locked=useRef(false);
 const params=useLocalSearchParams<{communityId?:string;sport?:string;day?:string;time?:string;repeatFrom?:string;venueId?:string;bookingId?:string}>();
 // "Jogar outra vez": copy a previous session of mine and invite its players after creating.
 const repeatFrom=typeof params.repeatFrom==='string'&&/^[1-9][0-9]*$/.test(params.repeatFrom)?Number(params.repeatFrom):null;
 const [repeatNote,setRepeatNote]=useState('');
 const requestedCommunityId=typeof params.communityId==='string'&&/^[1-9][0-9]*$/.test(params.communityId)?Number(params.communityId):null;
 const preselectionApplied=useRef(false);
 const preselectionOverridden=useRef(false);
 const communityLoadVersion=useRef(0),communityLoadIdentity=useRef('');
 const createOperation=useRef(0);
 // Persist a confirmed creation across refocus so a navigation failure cannot duplicate it.
 const confirmedCreation=useRef<{id:number;identity:string}|null>(null);
 const [createdId,setCreatedId]=useState<number|null>(null);
 const [form,setForm]=useState<CreateSessionForm>(emptySessionForm);
 const formRef=useRef(form);formRef.current=form;
 // The community whose usual place filled the location. A place the organiser picks or types is never replaced.
 const autoPlace=useRef<number|null>(null);
 const [habitualName,setHabitualName]=useState<string|null>(null);
 // "Quem pode?" opens this screen with the chosen day and time already filled in.
 // "Criar jogo neste campo": open at the booked venue, then link the game to that booking.
 const bookedVenueId=typeof params.venueId==='string'&&/^[1-9][0-9]*$/.test(params.venueId)?Number(params.venueId):null;
 const bookingId=typeof params.bookingId==='string'&&/^[1-9][0-9]*$/.test(params.bookingId)?Number(params.bookingId):null;
 // A free court time picked at a venue that takes Jynlo bookings; requested once the game exists.
 const [pickedSlot,setPickedSlot]=useState<PickedVenueSlot|null>(null);
 const presetDay=typeof params.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(params.day)?params.day:'';
 const presetTime=typeof params.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(params.time)?params.time:'';
 const withPresetWhen=(value:CreateSessionForm):CreateSessionForm=>presetDay&&presetTime?{...value,day:presetDay,time:presetTime}:value;
 const [step,setStep]=useState(0);
 const [showDateCalendar,setShowDateCalendar]=useState(false);
 const [showSeasonHelp,setShowSeasonHelp]=useState(false);
 const [showRegistrationCalendar,setShowRegistrationCalendar]=useState(false);
 const [showExtraCalendar,setShowExtraCalendar]=useState(false);
 // Selection controls whether an existing group of players must be counted explicitly.
 const [hasExistingPlayers,setHasExistingPlayers]=useState(false);
 const stepLabels=[t('Modalidade'),t('Local e data'),t('Participação'),t('Rever')];
 const [sportSearch,setSportSearch]=useState('');
 const [showSportResults,setShowSportResults]=useState(false);
 const [customSportMode,setCustomSportMode]=useState(false);
 const [communitySearch,setCommunitySearch]=useState('');
 const [communityMode,setCommunityMode]=useState<'INDEPENDENT'|'SINGLE'|'SHARED'>('INDEPENDENT');
 const [extraDay,setExtraDay]=useState(''),[extraTime,setExtraTime]=useState('');
 function addWeeklySlot(){
  const next=[...(form.additionalWeeklySlots||[]),{day:extraDay.trim(),time:extraTime.trim()}];
  try{
   const input={...form,additionalWeeklySlots:next};
   const count=Number(form.recurrenceOccurrences||'0');
   if(!Number.isInteger(count)||count<2||count>52)throw Error(t('Escolhe entre 2 e 52 ciclos de repetição.'));
   validateWeeklySlots(form.day,form.time,next,form.recurrence||'NONE',count);
   setForm(input);setExtraDay('');setExtraTime('');setError('');
  }catch(e){setError(e instanceof Error?e.message:t('Horário adicional inválido.'));}
 }
 function removeWeeklySlot(index:number){
  setForm(prev=>({...prev,additionalWeeklySlots:(prev.additionalWeeklySlots||[]).filter((_,i)=>i!==index)}));
 }
 const [communities,setCommunities]=useState<CommunityGroup[]>([]);
 const [communityError,setCommunityError]=useState('');
 const [venueQuery,setVenueQuery]=useState('');
 const [venueCityQuery,setVenueCityQuery]=useState('');
 const [venueMatches,setVenueMatches]=useState<VenueSummary[]>([]);
 const [venueChosen,setVenueChosen]=useState<VenueSummary|null>(null);
 // «Campo · Já está reservado» right when creating (same as in the game details).
 const [courtBooked,setCourtBooked]=useState(false);
 const [venueLoading,setVenueLoading]=useState(false);
 const [venuePage,setVenuePage]=useState(0);
 const [venueHasMore,setVenueHasMore]=useState(false);
 const [venueSearched,setVenueSearched]=useState(false);
 const venueSearchVersion=useRef(0);
 const [venueError,setVenueError]=useState('');
 const [locationMode,setLocationMode]=useState<'saved'|'link'|'gps'>('saved');
 const [mapsLink,setMapsLink]=useState('');
 const [verifiedMapsLink,setVerifiedMapsLink]=useState('');
 const [locationLoading,setLocationLoading]=useState(false);
 const [locationMessage,setLocationMessage]=useState('');
 const locationRequest=useRef(0);
 const [locationAccuracy,setLocationAccuracy]=useState<number|null>(null);
 function clearMappedLocation(){
  setVerifiedMapsLink('');
  locationRequest.current++;
  setLocationAccuracy(null);setLocationMessage('');
  setForm(prev=>({...prev,latitude:null,longitude:null,locationConfirmed:false}));
 }
 function selectLocationMode(mode:'saved'|'link'|'gps'){
  if(busy||locationLoading)return;
  setLocationMode(mode);setMapsLink('');setVerifiedMapsLink('');setVenueChosen(null);clearVenueSearch();
  locationRequest.current++;setLocationAccuracy(null);setLocationMessage('');
  setForm(prev=>({...prev,venueId:null,latitude:null,longitude:null,locationConfirmed:false}));
 }
 async function useMappedPoint(point:SessionCoordinates,requestId:number){
  // A reverse-geocoding outage must never silently discard the real GPS pin.
  let address:{city:string;address:string}|null=null;
  try{address=await describeSessionCoordinates(point,auth.token||'');}catch{}
  if(locationRequest.current!==requestId)return;
  setVenueChosen(null);clearVenueSearch();
  setLocationAccuracy(point.accuracyMeters);
  setForm(prev=>({...prev,venueId:null,
    city:address?.city||prev.city,address:address?.address||prev.address,
    latitude:point.latitude,longitude:point.longitude,locationConfirmed:false}));
  setLocationMessage(address?
    t('Morada aproximada. Confirma o ponto no mapa antes de continuar.'):
    t('O ponto GPS foi obtido, mas não foi possível identificar a morada. Preenche a localidade e a morada manualmente; o ponto mantém-se inalterado.'));
 }
 async function useCurrentLocation(){
  if(busy||locationLoading)return;
  const requestId=++locationRequest.current;
  setLocationLoading(true);setLocationMessage('');
  try{await useMappedPoint(await getCurrentSessionCoordinates(),requestId);}
  catch(e){if(locationRequest.current===requestId)setLocationMessage(e instanceof Error?e.message:t('Não foi possível obter a localização.'));}
  finally{if(locationRequest.current===requestId)setLocationLoading(false);}
 }
 async function useMapsLink(){
  if(busy||locationLoading)return;
  const requestedUrl=mapsLink.trim();
  const requestId=++locationRequest.current;
  setVerifiedMapsLink('');setLocationLoading(true);setLocationMessage('');
  try{
   const point=await resolveSessionMapLink(requestedUrl,auth.token||'');
   await useMappedPoint(point,requestId);
   if(locationRequest.current===requestId)setVerifiedMapsLink(requestedUrl);
  }
  catch(e){if(locationRequest.current===requestId)setLocationMessage(e instanceof Error?e.message:t('Não foi possível resolver a ligação.'));}
  finally{if(locationRequest.current===requestId)setLocationLoading(false);}
 }
 function previewMappedPoint(){
  if(form.latitude==null||form.longitude==null)return;
  void Linking.openURL(googleMapsPreview(form.latitude,form.longitude)).catch(()=>setLocationMessage(t('Não foi possível abrir o Google Maps. Confirma o ponto antes de continuar.')));
 }
 function clearVenueSearch(){
  venueSearchVersion.current+=1;
  setVenueMatches([]);
  setVenuePage(0);setVenueHasMore(false);setVenueSearched(false);
  setVenueLoading(false);
  setVenueError('');
 }
 async function findVenues(page=0){
  if(venueLoading||busy)return;
  const version=++venueSearchVersion.current;
  const selectedSport=form.sport;
  setVenueLoading(true);setVenueError('');
  if(page===0){setVenueMatches([]);setVenuePage(0);setVenueHasMore(false);setVenueSearched(false);}
  try{
   const results=await venues({name:venueQuery.trim(),city:venueCityQuery.trim(),sport:selectedSport||undefined,page});
   if(version!==venueSearchVersion.current)return;
   const matching=results.venues.filter(v=>venueSupportsSport(v,selectedSport));
   setVenueMatches(previous=>page===0?matching:
    [...previous,...matching.filter(v=>!previous.some(old=>old.id===v.id))]);
   setVenuePage(results.page);
   setVenueHasMore(results.hasMore);
   setVenueSearched(true);
  }catch(e){
   if(version===venueSearchVersion.current)setVenueError(e instanceof Error?e.message:t('Não foi possível procurar recintos.'));
  }finally{
   if(version===venueSearchVersion.current)setVenueLoading(false);
  }
 }
 function useVenue(v:VenueSummary,fromCommunity:CommunityGroup|null=null){
  clearMappedLocation();clearVenueSearch();
  setVenueChosen(v);
  setForm(previous=>chooseVenueLocation(previous,v));
  autoPlace.current=fromCommunity?fromCommunity.id:null;
  setHabitualName(fromCommunity?fromCommunity.name:null);
 }
 /** Choosing a community fills its usual place (venue or saved spot), unless the organiser already chose one. */
 function applyCommunityPlace(c:CommunityGroup){
  const now=formRef.current;
  const userPlace=autoPlace.current===null&&(!!now.venueId||!!now.city.trim()||!!now.address.trim()||now.locationConfirmed);
  if(userPlace)return;
  const wasAuto=autoPlace.current!==null;
  const venueId=c.defaultVenueId;
  if(venueId){
   const communityId=c.id;
   void venueDetails(venueId,auth.token).then(v=>{
    if(formRef.current.communityId!==communityId)return;
    if(autoPlace.current===null&&(formRef.current.venueId||formRef.current.city.trim()||formRef.current.address.trim()))return;
    setLocationMode('saved');
    useVenue(v,c);
   }).catch(()=>{/* The organiser can still choose the venue by hand. */});
   return;
  }
  if(wasAuto){setVenueChosen(null);setForm(previous=>({...detachVenueLocation(previous),city:'',address:'',latitude:null,longitude:null,locationConfirmed:false}));}
  autoPlace.current=null;setHabitualName(null);
  const lat=c.habitualLatitude,lng=c.habitualLongitude;
  if(typeof lat==='number'&&typeof lng==='number'&&Number.isFinite(lat)&&Number.isFinite(lng)){
   setForm(previous=>withHabitualLocation(previous,c));
   autoPlace.current=c.id;setHabitualName(c.name);
  }
 }
 function removeVenue(){
  autoPlace.current=null;setHabitualName(null);
  clearMappedLocation();clearVenueSearch();
  setVenueChosen(null);setForm(previous=>detachVenueLocation(previous));
 }
 function venueSupportsSport(v:VenueSummary,sport:string){
  return !v.sports?.trim()||!sport||v.sports.split(';').map(item=>item.trim().toLocaleLowerCase('pt-PT')).includes(sport.toLocaleLowerCase('pt-PT'));
 }
 const loadCommunities=useCallback(async(version=communityLoadVersion.current)=>{
  if(!auth.token||!auth.username){
   if(version===communityLoadVersion.current)setCommunities([]);
   return;
  }
  try{
   const groups=await myCommunities(auth.token,auth.username);
   if(version!==communityLoadVersion.current)return;
   setCommunities(groups);setCommunityError('');
   if(requestedCommunityId&&!preselectionApplied.current&&!preselectionOverridden.current){
    const chosen=groups.find(c=>c.id===requestedCommunityId);
    if(chosen){
     preselectionApplied.current=true;
     const sports=communitySports(chosen);
     const chosenSport=typeof params.sport==='string'&&sports.includes(params.sport)&&SPORTS.includes(params.sport)?params.sport:
       sports.length===1&&typeof sports[0]==='string'&&SPORTS.includes(sports[0])?sports[0]:'';
     setCommunityMode('SINGLE');
     setForm(previous=>({...changeCommunityMode(previous,'SINGLE'),communityId:chosen.id,
      sport:chosenSport||(sports.includes(previous.sport)?previous.sport:''),communityRankingsEnabled:chosen.rankingsEnabled}));
     formRef.current={...formRef.current,communityId:chosen.id};
     applyCommunityPlace(chosen);
    }else setCommunityError(t('Já não pertences a esta comunidade. Seleciona outra antes de criares o jogo.'));
   }
  }
  catch{
   if(version===communityLoadVersion.current){
    setCommunities([]);setCommunityError(t('Não foi possível carregar as tuas comunidades.'));
   }
  }
 },[auth.token,auth.username,requestedCommunityId,params.sport]);
 useFocusEffect(useCallback(()=>{
  const identity=String(auth.username||'')+'|'+String(auth.token||'')+'|'+String(requestedCommunityId||'')+'|'+String(params.sport||'')+'|'+presetDay+'|'+presetTime+'|'+String(repeatFrom||'')+'|'+String(bookedVenueId||'')+'|'+String(bookingId||'');
  if(communityLoadIdentity.current!==identity){
   communityLoadIdentity.current=identity;
   confirmedCreation.current=null;setCreatedId(null);
   preselectionApplied.current=false;
   preselectionOverridden.current=false;
   setCommunities([]);setCommunityError('');setCommunitySearch('');
   setCommunityMode('INDEPENDENT');
   setForm(withPresetWhen(emptySessionForm()));
   setRepeatNote('');
   if(repeatFrom&&auth.token){
    const repeatToken=auth.token;
    void sessionDetail(repeatFrom,repeatToken,auth.username||undefined).then(detail=>{
     if(communityLoadIdentity.current!==identity)return;
     const patchFields=repeatFormPatch(detail);
     if(!patchFields)return;
     setForm(previous=>({...previous,...patchFields} as CreateSessionForm));
     // Payment ways that need nothing else typed are copied too; then straight to the date and place.
     if(detail&&(detail.paymentMethod==='ONLINE'||detail.paymentMethod==='IN_PERSON'))setPayMethod(detail.paymentMethod);
     setStep(1);
     setRepeatNote(t('Copiámos o jogo anterior para {day} às {time}. Revê os dados; depois de criares, convidamos os jogadores da última vez.',{day:String(patchFields.day??''),time:String(patchFields.time??'')}));
    }).catch(()=>setRepeatNote(t('Não foi possível copiar o jogo anterior. Preenche os dados normalmente.')));
   }
   setStep(0);setHasExistingPlayers(false);
   setSportSearch('');setShowSportResults(false);setCustomSportMode(false);
   setExtraDay('');setExtraTime('');
   setVenueQuery('');setVenueCityQuery('');
   setVenueChosen(null);clearVenueSearch();
   locationRequest.current++;setLocationMode('saved');setMapsLink('');setLocationAccuracy(null);setLocationMessage('');setLocationLoading(false);
   if(bookedVenueId){
    void venueDetails(bookedVenueId,auth.token).then(v=>{
     if(communityLoadIdentity.current===identity)useVenue(v);
    }).catch(()=>{/* The organiser can still choose the venue by hand. */});
   }
   createOperation.current++;setBusy(locked.current);setError('');
  }
  setBusy(locked.current);
  const version=++communityLoadVersion.current;
  void loadCommunities(version);
  return ()=>{
   communityLoadVersion.current++;venueSearchVersion.current++;
   createOperation.current++;
  };
 },[loadCommunities,auth.username,auth.token,requestedCommunityId,presetDay,presetTime,repeatFrom]));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 // Presets ("perfis de jogos") are shared with the web and never hold dates, passwords or photos.
 const [presets,setPresets]=useState<SessionPreset[]>([]);
 const [presetId,setPresetId]=useState<number|null>(null);
 const [presetName,setPresetName]=useState('');
 const [presetOpen,setPresetOpen]=useState(false);
 const needAll=!!form.maxParticipants&&form.minParticipants===form.maxParticipants;
 /** The players stepper keeps «têm de estar todos» in step with the total. */
 const setPlayers=(n:number)=>setForm(prev=>({...prev,maxParticipants:String(n),
  minParticipants:prev.minParticipants===prev.maxParticipants?String(n):String(Math.min(Number(prev.minParticipants)||2,n))}));
 // "Como se paga?" is asked when the game has a price, so players see the MB WAY number straight away.
 const [accountsOnly,setAccountsOnly]=useState(false);
 const [payMethod,setPayMethod]=useState<'MBWAY'|'IN_PERSON'|'ONLINE'|'TRANSFER'|null>(null),[payPhone,setPayPhone]=useState('');
 const [payIban,setPayIban]=useState(''),[payIbanHolder,setPayIbanHolder]=useState('');
 React.useEffect(()=>{void SecureStore.getItemAsync(LAST_IBAN_KEY).then(v=>{if(v)setPayIban(p=>p||groupIban(v));}).catch(()=>{});
  void SecureStore.getItemAsync(LAST_IBAN_HOLDER_KEY).then(v=>{if(v)setPayIbanHolder(p=>p||v);}).catch(()=>{});},[]);
 const online=useOnlinePayments(auth.token);
 React.useEffect(()=>{void SecureStore.getItemAsync(LAST_MBWAY_KEY).then(v=>{if(v)setPayPhone(p=>p||v);}).catch(()=>{});},[]);
 const priceValue=Number(String(form.price||'0').replace(',','.'));
 const paid=Number.isFinite(priceValue)&&priceValue>0;
 const mbwayDigits=payPhone.replace(/\D/g,'').replace(/^351/,'');
 const [presetBusy,setPresetBusy]=useState(false);
 const [presetMessage,setPresetMessage]=useState(''),[presetError,setPresetError]=useState('');
 const [presetNotes,setPresetNotes]=useState<string[]>([]);
 const [presetConfirmDelete,setPresetConfirmDelete]=useState(false);
 const presetRevision=useRef(0),presetIdentity=useRef('');
 const untemplated=useRef<null|{form:CreateSessionForm;communityMode:'INDEPENDENT'|'SINGLE'|'SHARED';hasExistingPlayers:boolean}>(null);
 useFocusEffect(useCallback(()=>{
  let live=true;
  // Only a different account clears the chosen preset; returning to the screen keeps the draft as it is.
  if(presetIdentity.current!==(auth.token||'')){presetIdentity.current=auth.token||'';
   setPresets([]);setPresetId(null);setPresetName('');setPresetMessage('');setPresetNotes([]);untemplated.current=null;}
  setPresetError('');
  if(auth.token&&!DEMO_MODE)myPresets(auth.token).then(list=>{if(live)setPresets(Array.isArray(list)?list:[]);})
   .catch(()=>{if(live)setPresetError(t('Não foi possível carregar os perfis de jogos.'));});
  return()=>{live=false;};
 },[auth.token]));
 function resetLocationUi(){
  locationRequest.current++;setMapsLink('');setVerifiedMapsLink('');setLocationAccuracy(null);setLocationMessage('');setLocationLoading(false);
  setVenueChosen(null);clearVenueSearch();setVenueQuery('');setVenueCityQuery('');
 }
 function applyPreset(id:number|null){
  if(busy||presetBusy)return;
  const revision=++presetRevision.current;
  setPresetConfirmDelete(false);setPresetError('');setPresetMessage('');setPresetNotes([]);
  preselectionOverridden.current=true;
  if(id===null){
   const d=untemplated.current;setPresetId(null);setPresetName('');
   if(d){resetLocationUi();setLocationMode('saved');setForm(d.form);setCommunityMode(d.communityMode);setHasExistingPlayers(d.hasExistingPlayers);}
   untemplated.current=null;return;
  }
  const preset=presets.find(p=>p.id===id);if(!preset)return;
  let next:ReturnType<typeof formFromPreset>;
  try{next=formFromPreset(emptySessionForm(),preset.settings,{sports:SPORTS,communityIds:communities.map(c=>c.id)});}
  catch(e){setPresetError(e instanceof Error?e.message:t('Não foi possível aplicar o perfil.'));return;}
  if(!untemplated.current)untemplated.current={form,communityMode,hasExistingPlayers};
  const chosenCommunity=communities.find(c=>c.id===next.form.communityId);
  resetLocationUi();setCustomSportMode(false);setSportSearch('');setShowSportResults(false);setExtraDay('');setExtraTime('');
  setPresetId(id);setPresetName(preset.name);
  setCommunityMode(next.communityMode);setHasExistingPlayers(next.hasExistingPlayers);setLocationMode(next.locationMode);
  if(next.mapsLink){setMapsLink(next.mapsLink);setVerifiedMapsLink(next.mapsLink);}
  setForm({...next.form,communityRankingsEnabled:!!chosenCommunity?.rankingsEnabled});
  setPresetNotes(presetNotesText(next.notes));
  setPresetMessage(t('Configuração aplicada. Escolhe agora o dia e a hora do próximo jogo.'));
  if(next.venueId){
   const sport=next.form.sport;
   venueDetails(next.venueId,auth.token).then(v=>{
    if(revision!==presetRevision.current)return;
    if(!venueSupportsSport(v,sport)){setPresetError(t('O recinto guardado não tem esta modalidade. Escolhe outro recinto.'));return;}
    useVenue(v);
   }).catch(()=>{if(revision===presetRevision.current)setPresetError(t('Este recinto guardado já não está disponível. Escolhe outro recinto.'));});
  }
 }
 async function savePreset(update:boolean){
  if(presetBusy||busy||!auth.token)return;
  setPresetError('');setPresetMessage('');
  let name:string,settings:ReturnType<typeof presetFromForm>;
  try{name=validatePresetName(presetName);settings=presetFromForm(form,{hasExistingPlayers,locationMode,verifiedMapsLink});}
  catch(e){setPresetError(e instanceof Error?e.message:t('Confirma os dados do perfil.'));return;}
  // Saving a "new" profile with a name that already exists updates that profile instead of creating a twin.
  const same=!update?presets.find(p=>p.name.trim().toLocaleLowerCase('pt-PT')===name.trim().toLocaleLowerCase('pt-PT')):undefined;
  if(same){setPresetId(same.id);update=true;}
  const targetId=same?same.id:presetId;
  if(!update&&presets.length>=MAX_PRESETS){setPresetError(t('Já tens 20 perfis. Elimina um antes de criares outro.'));return;}
  if(update&&targetId===null)return;
  setPresetBusy(true);
  try{
   const saved=update?await updatePreset(targetId!,name,settings,auth.token):await createPreset(name,settings,auth.token);
   setPresets(prev=>[saved,...prev.filter(p=>p.id!==saved.id)]);setPresetId(saved.id);setPresetName(saved.name);
   setPresetMessage(update?t('Perfil atualizado.'):t('Perfil guardado na tua conta.'));
  }catch(e){setPresetError((e instanceof Error?e.message:t('Não foi possível guardar o perfil.'))+' '+t('Confirma a lista de perfis antes de tentar de novo.'));}
  finally{setPresetBusy(false);}
 }
 async function removePreset(){
  if(presetBusy||presetId===null||!auth.token)return;
  if(!presetConfirmDelete){setPresetConfirmDelete(true);return;}
  setPresetBusy(true);setPresetError('');
  try{await deletePreset(presetId,auth.token);const gone=presetId;
   setPresets(prev=>prev.filter(p=>p.id!==gone));setPresetId(null);setPresetName('');untemplated.current=null;
   setPresetConfirmDelete(false);setPresetMessage(t('Perfil eliminado. Os dados que já estão no formulário mantêm-se.'));}
  catch(e){setPresetError(e instanceof Error?e.message:t('Não foi possível eliminar o perfil.'));}
  finally{setPresetBusy(false);}
 }
 React.useEffect(()=>{
  // Another venue, day or time than the picked court slot drops the booking request.
  if(pickedSlot&&(form.venueId!==pickedSlot.venueId||form.day!==pickedSlot.day||form.time!==pickedSlot.time))setPickedSlot(null);
 },[form.venueId,form.day,form.time,pickedSlot]);
 const patch=(key:keyof CreateSessionForm,value:string|boolean|number|null)=>{
  if(key==='city'||key==='address'){
    clearVenueSearch();
    if(form.latitude!=null||form.longitude!=null){
      setForm(prev=>({...prev,locationConfirmed:false}));
      setLocationMessage(t('Morada editada. O ponto GPS original mantém-se; confirma novamente o ponto no mapa.'));
    }
  }
  const next=typeof value==='string'?
   (key==='day'||key==='registrationDay'?formatLocalDateInput(value):
    key==='time'||key==='registrationTime'?formatLocalTimeInput(value):value):value;
  setForm(prev=>({...prev,[key]:next}));
 };
 const selectedCommunity=communities.find(c=>c.id===form.communityId)||null;
 const chosenPreset=presetId===null?null:presets.find(p=>p.id===presetId)??null;
 /** Share my configuration with this game's community, so every member can use it with one tap (same as the web). */
 async function togglePresetShare(){
  if(!chosenPreset||chosenPreset.mine===false||presetBusy||!auth.token)return;
  const target=chosenPreset.sharedCommunityId?null:(form.communityId??null);
  if(!chosenPreset.sharedCommunityId&&!target)return;
  setPresetBusy(true);setPresetError('');
  try{
   const updated=await sharePreset(chosenPreset.id,target,auth.token);
   setPresets(old=>old.map(p=>p.id===updated.id?{...updated,mine:true}:p));
   setPresetMessage(updated.sharedCommunityId?t('Partilhada com a comunidade: os membros já a veem quando criam um jogo.'):t('Deixaste de partilhar esta configuração.'));
  }catch{setPresetError(t('Não foi possível partilhar a configuração. Tenta outra vez.'));}
  finally{setPresetBusy(false);}
 }
 const sharedIds=form.communityShareIds||[];
 const sharedCommunities=communities.filter(c=>sharedIds.includes(c.id));
 const hasCommunity=!!form.communityId||sharedIds.length>0;
 function toggleShared(id:number){
  setVenueChosen(null);clearVenueSearch();
  setForm(prev=>{
   const list=prev.communityShareIds||[];
   const next=list.includes(id)?list.filter(x=>x!==id):list.length<5?[...list,id]:list;
   const allowed=availableSessionSports(communities.filter(c=>next.includes(c.id)),SPORTS);
   const sport=allowed.includes(prev.sport)?prev.sport:allowed.length===1&&typeof allowed[0]==='string'?allowed[0]:'';
   return {...prev,communityId:null,communityShareIds:next,sport,venueId:null,privateGame:false,password:'',
    seasonGame:false,confirmActivateRankings:false,communityRankingsEnabled:false,
    ...(next.length===0?{registrationOpeningMode:'IMMEDIATE' as const}:null)};
  });
 }
 const availableSports=availableSessionSports(communityMode==='SINGLE'?(selectedCommunity?[selectedCommunity]:[]):
  communityMode==='SHARED'?sharedCommunities:[],SPORTS);
 const popularSports=POPULAR_SPORTS.filter(s=>availableSports.includes(s)).slice(0,9);
 function chooseSport(s:string){
  // A late membership request must not overwrite a sport chosen by the user.
  preselectionOverridden.current=true;
  setForm(prev=>({...prev,sport:s,venueId:prev.sport===s?prev.venueId:null}));
  if(form.sport!==s){setVenueChosen(null);clearVenueSearch();}
  setSportSearch('');setShowSportResults(false);setCustomSportMode(false);
 }
 const suggestions=sportSearch.trim()
  ?availableSports.filter(s=>sportMatches(s,sportSearch)).slice(0,12)
  :[];
 const customSportValid=customSportMode&&isValidCustomSport(form.sport.trim().replace(/\s+/g,' '),SPORTS);
 const customMatches=customSportMode&&form.sport.trim().length>1
  ?SPORTS.filter(s=>sportMatches(s,form.sport)).slice(0,5)
  :[];
 const visibleCommunities=communities.filter(c=>!communitySearch.trim()||
  (c.name+' '+(c.sport||'')).toLocaleLowerCase('pt-PT').includes(communitySearch.trim().toLocaleLowerCase('pt-PT')));
 /** What stops step n from being valid (null = fine). Shared by «Seguinte» and «Criar já». */
 function stepProblem(n:number):string|null{
  if(n===0){
   if(!form.sport.trim()){return t('Escolhe uma modalidade.');}
   if(customSportMode&&!customSportValid){
    return t('Corrige o nome do desporto (2–60 caracteres) ou seleciona uma modalidade existente.');
   }
   if(!customSportMode&&!SPORTS.includes(form.sport)){
    return t('Seleciona uma modalidade do catálogo ou escolhe a opção Outro.');
   }
   if(communityMode!=='INDEPENDENT'&&!hasCommunity){return t('Seleciona pelo menos uma comunidade ou escolhe jogo independente.');}
   if(form.communityId&&!selectedCommunity){return t('Seleciona novamente a comunidade.');}
   if(selectedCommunity&&!communityAllowsSport(selectedCommunity,form.sport)){
    return t('Escolhe uma modalidade permitida nesta comunidade.');
   }
   if(sharedCommunities.some(c=>!communityAllowsSport(c,form.sport))){
    return t('A modalidade tem de pertencer a todas as comunidades selecionadas.');
   }
   if(sharedCommunities.length!==sharedIds.length){return t('Atualiza a seleção de comunidades.');}
  }
  if(n===1){
   // Plain words before the format check: a missing day or hour is not «something went wrong».
   if(!form.day.trim()){return t('Escolhe o dia do jogo.');}
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time.trim())){return t('Escolhe a hora do jogo (por exemplo 19:30).');}
   try{
    parseSessionDate(form.day,form.time);
    if(!form.city.trim()||!form.address.trim())throw new Error(t('Indica a localidade e a morada.'));
    if(locationLoading||(locationMode!=='saved'&&(form.latitude==null||form.longitude==null||form.locationConfirmed!==true)))throw Error(t('Confirma o ponto no mapa antes de continuar.'));
    if(form.venueId&&(!venueChosen||venueChosen.id!==form.venueId||!venueSupportsSport(venueChosen,form.sport)))
     throw new Error(t('O recinto selecionado já não é compatível com a modalidade.'));
   }catch(e){return e instanceof Error?e.message:t('Verifica a data e o local.');}
  }
  if(n===2){
   try{
    if(hasExistingPlayers&&Number(form.externalConfirmedParticipants)<1)
     throw Error(t('Indica quantos jogadores já tens confirmados, sem contar contigo.'));
    if(paid&&!payMethod)throw Error(t('Escolhe como se paga: MB WAY ou em mão.'));
    if(paid&&payMethod==='ONLINE'&&!online?.chargesEnabled)throw Error(t('Ativa primeiro os pagamentos na app (conta Stripe) ou escolhe outra forma.'));
    if(paid&&payMethod==='MBWAY'&&!/^9\d{8}$/.test(mbwayDigits))throw Error(t('Escreve o número MB WAY com 9 dígitos (ex.: 912 345 678).'));
    if(paid&&payMethod==='TRANSFER'&&!validIban(payIban))throw Error(t('IBAN inválido. Confirma se o copiaste bem.'));
    if(paid&&payMethod==='TRANSFER'&&payIbanHolder.trim().length<2)throw Error(t('Indica o nome do titular da conta.'));
    createSessionPayload(form,SPORTS);
   }catch(e){return e instanceof Error?e.message:t('Verifica as informações do jogo.');}
  }
  return null;
 }
 function nextStep(){
  if(busy)return;
  setError('');
  const problem=stepProblem(step);
  if(problem){setError(problem);return;}
  setStep(current=>Math.min(3,current+1));
 }
 /** «Criar já»: the usual settings for the rest (participation, registration, payment as they are now). */
 function quickCreate(){
  if(busy)return;
  setError('');
  for(const n of [0,1,2]){
   const problem=stepProblem(n);
   if(problem){setStep(n);setError(problem);return;}
  }
  setStep(3);
  confirm(true);
 }
 function confirm(quick=false){
  if((step!==3&&!quick)||locked.current||busy||(DEMO_MODE&&!TUTORIAL)||!auth.token||!auth.username||confirmedCreation.current)return;
  let payload:ReturnType<typeof createSessionPayload>;
  try{
   if(hasExistingPlayers&&Number(form.externalConfirmedParticipants)<1)
    throw Error(t('Indica quantos jogadores já tens confirmados antes de criar o jogo.'));
   if(communityMode!=='INDEPENDENT'&&!hasCommunity)throw Error(t('Escolhe uma comunidade para continuar.'));
   if(form.communityId&&!selectedCommunity)throw Error(t('Atualiza a lista de comunidades antes de continuar.'));
   if(selectedCommunity&&!communityAllowsSport(selectedCommunity,form.sport))
    throw Error(t('Esta modalidade não está configurada na comunidade selecionada.'));
   if(sharedCommunities.some(c=>!communityAllowsSport(c,form.sport)))
    throw Error(t('A modalidade tem de estar disponível em todas as comunidades selecionadas.'));
   if(sharedCommunities.length!==sharedIds.length)throw Error(t('Uma comunidade partilhada já não está disponível. Atualiza a seleção.'));
   if(form.seasonGame&&(!selectedCommunity||form.communityRankingsEnabled!==selectedCommunity.rankingsEnabled))
    throw Error(t('O estado das classificações da comunidade mudou. Seleciona novamente a comunidade.'));
   if(form.venueId&&(!venueChosen||venueChosen.id!==form.venueId||!venueSupportsSport(venueChosen,form.sport)))
    throw Error(t('O recinto selecionado não é válido para a modalidade. Pesquisa novamente.'));
   if(locationLoading||(locationMode!=='saved'&&(form.latitude==null||form.longitude==null||form.locationConfirmed!==true)))throw Error(t('Confirma a localização escolhida antes de criar.'));
   if(locationMode==='link'&&(!verifiedMapsLink||verifiedMapsLink!==mapsLink.trim()))
    throw Error(t('Confirma novamente a ligação Google Maps antes de criar o jogo.'));
   payload={...createSessionPayload(form,SPORTS),
    googleMapsUrl:locationMode==='link'?verifiedMapsLink:null};setError('');
  }
  catch(e){setError(e instanceof Error?e.message:t('Verifica os dados do jogo.'));return;}
  const identity=communityLoadIdentity.current;
  const version=communityLoadVersion.current;
  const actorToken=auth.token,actorUsername=auth.username;
  Alert.alert(t('Criar jogo?'),describeSessionConfirmation(payload,{
   communityName:selectedCommunity?.name,
   sharedCommunityNames:sharedCommunities.map(c=>c.name),
   venueName:venueChosen?.name
  }),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Criar jogo'),onPress:async()=>{
    if(locked.current||confirmedCreation.current||
       version!==communityLoadVersion.current||identity!==communityLoadIdentity.current)return;
    const operation=++createOperation.current;
    locked.current=true;setBusy(true);setError('');
    try{
     const result=await createSessionWithPayload(payload,actorToken,actorUsername);
     if(operation!==createOperation.current||version!==communityLoadVersion.current||identity!==communityLoadIdentity.current)return;
     // The server confirmed the creation. Never POST this draft again.
     confirmedCreation.current={id:result.id,identity};
     setCreatedId(result.id);
     void offerPushAfter('create',actorUsername,actorToken);
     // Never blocks the game: it can still be changed on the game's page.
     if(accountsOnly&&actorToken)void setSessionAccountsOnly(result.id,true,actorToken).catch(()=>{});
     if(paid&&payMethod&&actorToken){
      // A failure here never blocks the game: the organizer can still set it in "Registar pagamentos".
      try{await setPaymentMethod(result.id,payMethod,payMethod==='MBWAY'?mbwayDigits:null,actorToken,
        payMethod==='TRANSFER'?normaliseIban(payIban):null,payMethod==='TRANSFER'?payIbanHolder.trim():null);
       if(payMethod==='TRANSFER'){void SecureStore.setItemAsync(LAST_IBAN_KEY,normaliseIban(payIban)).catch(()=>{});void SecureStore.setItemAsync(LAST_IBAN_HOLDER_KEY,payIbanHolder.trim()).catch(()=>{});}
       if(payMethod==='MBWAY')void SecureStore.setItemAsync(LAST_MBWAY_KEY,mbwayDigits).catch(()=>{});}catch{/* set later */}
     }
     if(repeatFrom&&actorToken){
      try{const summary=await inviteFromPreviousSession(result.id,repeatFrom,actorToken);Alert.alert(t('Jogar outra vez'),repeatInviteMessage(summary));}
      catch{Alert.alert(t('Jogar outra vez'),t('O jogo foi criado, mas não foi possível convidar os jogadores da última vez. Podes convidá-los no jogo.'));}
     }
     if(courtBooked&&!bookingId&&!pickedSlot&&actorToken){
      try{await request(`/api/sessions/${result.id}/court-booking`,{token:actorToken,method:'PUT',body:{bookingUrl:null,booked:true}});}catch{/* can be ticked in the game */}
     }
     if(bookingId&&actorToken){
      // A failed link never blocks opening the new game.
      try{await linkBookingToSession(bookingId,result.id,actorToken);}catch{/* still open the game */}
     }else if(pickedSlot&&actorToken&&pickedSlot.venueId===form.venueId){
      // Ask the venue for the picked court, linked to the new game; a refusal never blocks opening it.
      try{await requestBooking(pickedSlot.venueId,actorToken,pickedSlot.courtId,pickedSlot.start,null,result.id);}catch{/* still open the game */}
     }
     router.replace({pathname:'/sessions/[id]',params:{id:String(result.id)}});
    }catch(e){
     if(operation===createOperation.current&&version===communityLoadVersion.current&&identity===communityLoadIdentity.current)
      setError(confirmedCreation.current?
       t('O jogo foi criado, mas não foi possível abrir o detalhe automaticamente. Usa o botão «Abrir sessão criada» para continuar.'):
       (e instanceof Error?e.message:t('Não foi possível criar o jogo.'))+' '+
       t('Verifica os teus jogos antes de tentares novamente, para evitar duplicados.'));
    }finally{
     // Do not allow another POST until this one has actually settled, even after navigation.
     locked.current=false;
     setBusy(false);
    }
   }}
  ]);
 }
 const field=(label:string,key:keyof CreateSessionForm,placeholder:string,keyboardType:'default'|'numeric'|'decimal-pad'='default')=>
  <View style={styles.field}><Text style={styles.label}>{label}</Text>
   <TextInput style={styles.input} value={String(form[key]??'')} onChangeText={v=>{if(key==='city'||key==='address'){autoPlace.current=null;setHabitualName(null);}patch(key,v);}}
    placeholder={placeholder} placeholderTextColor={C.muted} keyboardType={keyboardType}
    secureTextEntry={key==='password'} autoCorrect={key==='password'?false:undefined}
    autoCapitalize={key==='password'?'none':'sentences'}
    editable={!busy} accessibilityLabel={label}/></View>;
 return <Page>
  <UnpaidJoinGuard creating active={!!auth.token}/>
  <Modal visible={showSeasonHelp} transparent animationType="fade" onRequestClose={()=>setShowSeasonHelp(false)}>
   <View style={styles.helpOverlay}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar explicação do jogo de época')} onPress={()=>setShowSeasonHelp(false)} style={styles.helpBackdrop}/>
    <View style={styles.helpDialog} accessibilityViewIsModal>
     <Text style={styles.helpTitle}>{t('O que é um jogo de época?')}</Text>
     <ScrollView style={styles.helpScroll} contentContainerStyle={styles.helpContent} showsVerticalScrollIndicator>
      <Text style={styles.helpHeading}>{t('Contar para a época')}</Text>
      <Text style={styles.helpBody}>{t('O resultado deste jogo pode contar para a classificação da tua comunidade, conforme as regras da modalidade.')}</Text>
      <Text style={styles.helpHeading}>{t('Não contar para a época')}</Text>
      <Text style={styles.helpBody}>{t('É um jogo normal: os participantes jogam, mas o resultado não altera a classificação.')}</Text>
      <Text style={styles.helpHint}>{t('Se a comunidade ainda não tiver classificações, tens de autorizar a sua ativação antes de criar um jogo de época.')}</Text>
     </ScrollView>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Percebi, fechar explicação')} onPress={()=>setShowSeasonHelp(false)} style={styles.helpClose}><Text style={styles.helpCloseText}>{t('Percebi')}</Text></Pressable>
    </View>
   </View>
  </Modal><DemoBanner/>
  {repeatNote?<Message>{repeatNote}</Message>:null}
  {/* A slim 4-part progress bar; earlier steps can be tapped to go back. Nothing is sent before «Confirmar». */}
  <View style={styles.steps}>{stepLabels.map((label,index)=><Pressable key={label}
   accessibilityRole="button" accessibilityLabel={(index+1)+'. '+label} accessibilityState={{selected:index===step}} disabled={busy||index>step}
   hitSlop={{top:16,bottom:16}} onPress={()=>{setStep(index);setError('');}} style={[styles.stepBar,index<=step&&styles.stepBarOn]}/>)}</View>
  <Text style={styles.stepTitle}>{t('Etapa {step} de 4',{step:step+1})} · <Text style={{color:C.white}}>{stepLabels[step]}</Text></Text>
  {!auth.token?<Button title={t('Entrar para criar')} onPress={()=>router.push({pathname:'/login',params:{redirect:'/sessions/create'}})}/>:null}
  {DEMO_MODE&&!STORE_SHOTS?<Message>{t('Na demonstração não são criados jogos reais.')}</Message>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {createdId&&confirmedCreation.current?.identity===communityLoadIdentity.current?
   <View style={{gap:9}}>
    <Message>{t('Jogo criado com sucesso. Já não é necessário repetir a criação.')}</Message>
    <Button title={t('Abrir sessão criada')} onPress={()=>router.replace({pathname:'/sessions/[id]',params:{id:String(createdId)}})}/>
   </View>:null}
  {communityError?<Message tone="error">{communityError}</Message>:null}
  {communityError&&auth.token&&auth.username?<Button secondary title={t('Voltar a carregar comunidades')} disabled={busy} onPress={()=>{void loadCommunities();}}/>:null}
  {step===0?<>
  {auth.token&&!DEMO_MODE&&(presets.length||presetError)?<View style={styles.panel}>
   <Text style={styles.heading}>{t('Reutilizar uma configuração')}</Text>
   <Text style={styles.note}>{t('Escolhe uma configuração habitual e altera apenas os detalhes deste jogo. A data e a hora ficam sempre por preencher.')}</Text>
   <View style={styles.presetChips}>
    <Pressable accessibilityRole="radio" accessibilityState={{checked:presetId===null,disabled:busy||presetBusy}} disabled={busy||presetBusy}
     onPress={()=>applyPreset(null)} style={[styles.presetChip,presetId===null&&styles.presetChipOn]}>
     <Text style={[styles.presetChipText,presetId===null&&styles.presetChipTextOn]}>{t('Criar sem perfil')}</Text></Pressable>
    {presets.map(p=><Pressable key={p.id} accessibilityRole="radio" accessibilityState={{checked:presetId===p.id,disabled:busy||presetBusy}}
     disabled={busy||presetBusy} onPress={()=>applyPreset(p.id)} style={[styles.presetChip,presetId===p.id&&styles.presetChipOn]}>
     <Text style={[styles.presetChipText,presetId===p.id&&styles.presetChipTextOn]} numberOfLines={1}>{p.mine===false?p.name+' · '+(p.sharedCommunityName||t('comunidade')):p.name}</Text></Pressable>)}
   </View>
   {presetMessage?<Message>{presetMessage}</Message>:null}
   {presetNotes.map(n=><Text key={n} style={styles.note}>• {n}</Text>)}
   {presetError?<Message tone="error">{presetError}</Message>:null}
   {chosenPreset?.mine===false?<Text style={styles.note}>{t('Configuração partilhada por @{owner} na comunidade {community}.',{owner:chosenPreset.ownerUsername||'',community:chosenPreset.sharedCommunityName||''})}</Text>:null}
   {chosenPreset&&chosenPreset.mine!==false&&(chosenPreset.sharedCommunityId||form.communityId)?<Button secondary disabled={busy||presetBusy}
    title={chosenPreset.sharedCommunityId?t('Deixar de partilhar com {community}',{community:chosenPreset.sharedCommunityName||''})
     :t('Partilhar com a comunidade {community}',{community:selectedCommunity?.name||''})}
    onPress={()=>{void togglePresetShare();}}/>:null}
   {presetId!==null&&chosenPreset?.mine!==false?<Button danger={presetConfirmDelete} secondary={!presetConfirmDelete} disabled={busy||presetBusy}
    title={presetConfirmDelete?t('Confirmar eliminação do perfil'):t('Eliminar este perfil')} onPress={()=>{void removePreset();}}/>:null}
  </View>:null}
  <View style={styles.panel}><Text style={styles.heading}>{t('Modalidade')}</Text>
   {/* A «Sóbria»: the usual sports as big tiles; the search covers the rest of the catalogue. */}
   {!customSportMode&&!sportSearch.trim()&&popularSports.length?<View style={styles.sportGrid}>
    {popularSports.map(s=><Pressable key={s} accessibilityRole="button" accessibilityState={{selected:form.sport===s}}
     accessibilityLabel={t('Escolher {sport}',{sport:sportName(s)})} disabled={busy} onPress={()=>chooseSport(s)}
     style={[styles.sportTile,form.sport===s&&styles.sportTileOn]}>
     <SportIcon sport={s} size={28}/><Text style={styles.sportTileText} numberOfLines={1}>{sportName(s)}</Text>
    </Pressable>)}
   </View>:null}
   {sportName(form.sport)&&!popularSports.includes(form.sport)?<Badge text={sportName(form.sport)}/>:null}
   {!customSportMode?<TextInput style={styles.input} value={sportSearch}
    onChangeText={v=>{setSportSearch(v);setShowSportResults(true);}}
    onFocus={()=>setShowSportResults(true)}
    placeholder={t('Procurar entre {count} modalidades',{count:SPORTS.length})} placeholderTextColor={C.muted} editable={!busy}
    autoCorrect={false} accessibilityLabel={t('Pesquisar modalidade')}/>:null}
   {!customSportMode&&showSportResults&&sportSearch.trim()?<>
    {suggestions.map(s=><Pressable key={s} accessibilityRole="button"
     accessibilityLabel={t('Escolher {sport}',{sport:sportName(s)})} onPress={()=>chooseSport(s)} style={[styles.option,form.sport===s&&styles.chosen]}>
     <Text style={styles.optionText}>{sportName(s)}{form.sport===s?' ✓':''}</Text>
    </Pressable>)}
    {!suggestions.length?<Text style={styles.note}>{t('Nenhuma modalidade corresponde à pesquisa.')}</Text>:null}
   </>:null}
   {communityMode==='INDEPENDENT'?<Button secondary
    title={customSportMode?t('Escolher modalidade do catálogo'):t('Não encontras o teu desporto? Sugerir outro')}
    disabled={busy} onPress={()=>{
     preselectionOverridden.current=true;
     const nextCustom=!customSportMode;
     const proposedName=nextCustom?sportSearch.trim().replace(/\s+/g,' '):'';
     setCustomSportMode(nextCustom);setSportSearch('');setShowSportResults(false);
     setVenueChosen(null);clearVenueSearch();
     setForm(prev=>({...prev,sport:proposedName,venueId:null,seasonGame:false,confirmActivateRankings:false}));
    }}/>:null}
   {customSportMode?<>
    <Text style={styles.note}>{t('Escreve a modalidade. O jogo é independente e a sugestão será revista antes de entrar no catálogo oficial.')}</Text>
    <TextInput style={styles.input} value={form.sport} maxLength={60}
      onChangeText={value=>{preselectionOverridden.current=true;setForm(prev=>({...prev,sport:value,venueId:null}));}}
      placeholder={t('Ex.: Bossaball')} placeholderTextColor={C.muted}
      editable={!busy} accessibilityLabel={t('Nome da modalidade personalizada')}/>
    {form.sport.trim().length>0&&!customSportValid?
      <Text accessibilityRole="alert" style={styles.note}>
       Verifica o nome (2–60 caracteres, sem símbolos especiais) ou escolhe uma modalidade existente.
      </Text>:null}
    {customMatches.length?<Text style={styles.note}>{t('Modalidades semelhantes:')}</Text>:null}
    {customMatches.map(s=><Pressable key={'similar-'+s} style={styles.option} onPress={()=>{
      setCustomSportMode(false);setForm(prev=>({...prev,sport:s,venueId:null}));
    }}><Text style={styles.optionText}>{sportName(s)}</Text></Pressable>)}
   </>:null}
   {!form.sport?<Text style={styles.note}>{t('Escolhe uma modalidade ou sugere outra.')}</Text>:null}
   {communityMode!=='INDEPENDENT'&&hasCommunity?<Text style={styles.note}>
    {availableSports.length?(communityMode==='SINGLE'?t('{count} modalidades compatíveis com a comunidade selecionada.',{count:availableSports.length}):t('{count} modalidades compatíveis com as comunidades selecionadas.',{count:availableSports.length})):
     t('Estas comunidades não têm modalidades em comum. Retira uma comunidade ou escolhe outra combinação.')}
   </Text>:null}
  </View>
  <View style={styles.panel}><Text style={styles.heading}>{t('Tipo de jogo')}</Text>
   <View style={styles.inline}>
    {(['INDEPENDENT','SINGLE','SHARED'] as const).map(mode=><View key={mode} style={{flex:1,minWidth:0}}>
     <Button compact title={mode==='INDEPENDENT'?t('Aberto'):mode==='SINGLE'?t('Comunidade'):t('Várias')}
      secondary={communityMode!==mode} disabled={busy}
      onPress={()=>{preselectionOverridden.current=true;if(communityMode===mode)return;setCommunityMode(mode);setCommunitySearch('');
       if(mode!=='INDEPENDENT')setCustomSportMode(false);
       setForm(prev=>({...changeCommunityMode(prev,mode),
         sport:mode==='INDEPENDENT'?prev.sport:SPORTS.includes(prev.sport)?prev.sport:''}));setError('');}}/></View>)}
   </View>
   {communityMode==='INDEPENDENT'?<Text style={styles.note}>{t('Jogo aberto a todos os jogadores da Jynlo, sem comunidade.')}</Text>:null}
   {communityMode!=='INDEPENDENT'?<>
    <Text style={styles.note}>{communityMode==='SINGLE'
     ?t('Escolhe uma comunidade. Os jogos associados são apenas para os seus membros.')
     :t('Escolhe até cinco comunidades. Os respetivos membros poderão participar, sem palavra-passe.')}</Text>
    <TextInput style={styles.input} value={communitySearch} onChangeText={setCommunitySearch}
     placeholder={t('Pesquisar as minhas comunidades')} placeholderTextColor={C.muted}
     autoCorrect={false} editable={!busy}/>
    {!visibleCommunities.length?<Text style={styles.note}>{t('Sem comunidades para mostrar. Experimenta outra pesquisa.')}</Text>:null}
    {visibleCommunities.map(c=><Pressable key={c.id} accessibilityRole="button"
     accessibilityLabel={communityMode==='SINGLE'?t('Selecionar {name}',{name:c.name}):t('Partilhar com {name}',{name:c.name})}
     disabled={busy||(communityMode==='SHARED'&&!sharedIds.includes(c.id)&&sharedIds.length>=5)}
     onPress={()=>{
      preselectionOverridden.current=true;
      if(communityMode==='SINGLE'){
       setForm(prev=>{
        const sports=communitySports(c);
        const sport=communityAllowsSport(c,prev.sport)&&prev.sport?prev.sport:
         sports.length===1&&typeof sports[0]==='string'&&SPORTS.includes(sports[0])?sports[0]:'';
        return {...prev,communityId:c.id,communityShareIds:[],seasonGame:false,sport,
         communityRankingsEnabled:c.rankingsEnabled,confirmActivateRankings:false};
       });
       formRef.current={...formRef.current,communityId:c.id};
       applyCommunityPlace(c);
      }else toggleShared(c.id);
     }} style={[styles.option,(form.communityId===c.id||sharedIds.includes(c.id))&&styles.chosen]}>
      <Text style={styles.optionText}>{(form.communityId===c.id||sharedIds.includes(c.id))?'✓  ':''}{c.name}</Text>
      <Text style={styles.note}>{sportName(c.sport)||t('Modalidade não indicada')}</Text>
    </Pressable>)}
    {communityMode==='SHARED'?<Text style={styles.note}>{t('Selecionadas: {count}/5. O servidor confirma as permissões em cada comunidade.',{count:sharedIds.length})}</Text>:null}
   </>:null}
  </View>
  {selectedCommunity?<View style={styles.panel}>
   <View style={styles.seasonHead}>
    <Text style={styles.heading}>{t('Jogo de época')}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Saber mais sobre jogos de época')} onPress={()=>setShowSeasonHelp(true)} style={styles.seasonHelp}><Text style={styles.seasonHelpText}>{t('ⓘ Saber mais sobre o jogo de época')}</Text></Pressable>
   </View>
   <Text style={styles.note}>{t('Queres que o resultado deste jogo conte para a classificação da comunidade?')}</Text>
   <View style={styles.playerChoices}>
    <Button title={t('Não contar para a época')} secondary={form.seasonGame===true} disabled={busy}
     onPress={()=>setForm(prev=>({...prev,seasonGame:false,confirmActivateRankings:false}))}/>
    <Button title={t('Contar para a época')} secondary={form.seasonGame!==true} disabled={busy}
     onPress={()=>setForm(prev=>({...prev,seasonGame:true,confirmActivateRankings:false}))}/>
   </View>
   {form.seasonGame&&!selectedCommunity.rankingsEnabled?<View style={styles.option}>
    <Message>{t('Esta comunidade ainda não tem classificações ativas. Para contar este jogo, tens de autorizar a ativação da época e das classificações.')}</Message>
    <Button title={form.confirmActivateRankings?t('Ativação autorizada ✓'):t('Autorizar ativação das classificações')}
     secondary={form.confirmActivateRankings!==true} disabled={busy}
     onPress={()=>patch('confirmActivateRankings',!form.confirmActivateRankings)}/>
   </View>:null}
   {form.seasonGame&&selectedCommunity.rankingsEnabled?<Message>{t('As classificações desta comunidade já estão ativas.')}</Message>:null}
   {form.seasonGame?<View style={styles.option}>
    <Button title={form.seasonOpenToEveryone?t('Aberto a outros jogadores ✓'):t('Abrir a outros jogadores')}
     secondary={form.seasonOpenToEveryone!==true} disabled={busy}
     onPress={()=>setForm(prev=>({...prev,seasonOpenToEveryone:!prev.seasonOpenToEveryone}))}/>
    <Text style={styles.note}>{t('Se faltar malta na comunidade: qualquer pessoa se pode inscrever e o jogo conta na mesma para a época.')}</Text>
   </View>:null}
  </View>:null}
  </>:null}
  {step===1?<View style={styles.panel}><Text style={styles.heading}>{t('Quando e onde?')}</Text>
   <Text style={styles.label}>{t('Data do jogo')}</Text>
   {/* B «Desportiva»: the next days as big buttons; the calendar stays for any other date. */}
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
    {nextDays().map(d=><Pressable key={d.iso} accessibilityRole="button" accessibilityState={{selected:form.day===d.iso}}
     accessibilityLabel={d.label} disabled={busy} onPress={()=>{patch('day',d.iso);setShowDateCalendar(false);setError('');}}
     style={[styles.dayChip,form.day===d.iso&&styles.dayChipOn]}>
     <Text style={[styles.dayWeek,form.day===d.iso&&styles.dayTextOn]}>{d.week}</Text>
     <Text maxFontSizeMultiplier={1.2} style={[styles.dayNum,form.day===d.iso&&styles.dayTextOn]}>{d.day}</Text>
    </Pressable>)}
   </ScrollView>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir calendário do jogo')}
    disabled={busy} onPress={()=>setShowDateCalendar(open=>!open)}
    style={[styles.option,{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}]}>
    <Text style={styles.optionText}>{form.day||t('Escolher data no calendário')}</Text>
    <Text style={styles.optionText}>{showDateCalendar?t('Fechar calendário'):t('Calendário')}</Text>
   </Pressable>
   {showDateCalendar?<SessionDateCalendar value={form.day} disabled={busy}
    onSelect={date=>{patch('day',date);setShowDateCalendar(false);setError('');}}/>:null}
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
    {QUICK_TIMES.map(h=><Pressable key={h} accessibilityRole="button" accessibilityState={{selected:form.time===h}} disabled={busy}
     onPress={()=>{patch('time',h);setError('');}} style={[styles.timeChip,form.time===h&&styles.dayChipOn]}>
     <Text maxFontSizeMultiplier={1.2} style={[styles.timeText,form.time===h&&styles.dayTextOn]}>{h}</Text>
    </Pressable>)}
   </ScrollView>
   {field(t('Hora local'),'time',t('HH:mm (24h)'),'numeric')}
   <Text style={styles.note}>{t('Escolhe o dia no calendário e escreve a hora com quatro dígitos (ex.: 1930 → 19:30).')}</Text>
   <View style={styles.locationOptions}>
    <Text style={styles.heading}>{t('Usar um recinto conhecido')}</Text>
    <Text style={styles.note}>{t('Escolhe um recinto da Jynlo, partilha um link Google Maps ou confirma a localização onde estás.')}</Text>
    <View style={styles.locationModes}>
      {([{id:'saved',title:t('Recinto guardado')},{id:'link',title:t('Ligação Google Maps')},{id:'gps',title:t('Estou no recinto')}] as const).map(mode=>
       <Pressable key={mode.id} accessibilityRole="button"
        accessibilityState={{selected:locationMode===mode.id}}
        disabled={busy||locationLoading} onPress={()=>selectLocationMode(mode.id)}
        style={[styles.locationModeButton,locationMode===mode.id&&styles.locationModeActive]}>
        <Text style={styles.locationModeText}>{mode.title}</Text>
       </Pressable>)}
    </View>
    {locationMode==='gps'?<View style={styles.locationModePanel}>
      <Text style={styles.note}>{t('Já estás no campo? Autoriza o GPS apenas ao tocar no botão. Depois confirma o ponto no Google Maps.')}</Text>
      <Button title={locationLoading?t('A obter localização…'):t('Usar localização atual')}
       secondary disabled={busy||locationLoading} onPress={()=>{void useCurrentLocation();}}/>
    </View>:null}
    {locationMode==='link'?<View style={styles.locationModePanel}>
      <Text style={styles.note}>{t('Cola o link do pin partilhado no Google Maps.')}</Text>
      <TextInput value={mapsLink} onChangeText={v=>{setMapsLink(v);clearMappedLocation();}} editable={!locationLoading&&!busy}
       style={styles.input} autoCapitalize="none" keyboardType="url"
       placeholder={t('https://maps.app.goo.gl/…')} placeholderTextColor={C.muted}
       accessibilityLabel={t('Ligação do Google Maps')}/>
      <Button title={locationLoading?t('A localizar…'):t('Usar ponto do Google Maps')}
       secondary disabled={busy||locationLoading||!mapsLink.trim()} onPress={()=>{void useMapsLink();}}/>
    </View>:null}
    {locationMessage?<Message>{locationMessage}</Message>:null}
    {locationMode!=='saved'&&form.latitude!=null&&form.longitude!=null?<View style={styles.locationModePanel}>
      <Text style={styles.optionText}>{t('Ponto GPS identificado')}</Text>
      <Text style={styles.note}>{t('Localidade: {city} · Morada aproximada: {address}',{city:form.city,address:form.address})}</Text>
      {locationAccuracy!=null?<Text style={styles.note}>{t('Precisão estimada: ±{m} m.',{m:Math.round(locationAccuracy)})}</Text>:null}
      {locationAccuracy!=null&&locationAccuracy>100?<Message>{t('O GPS tem precisão reduzida. Confirma cuidadosamente o local antes de publicar.')}</Message>:null}
      <Button secondary title={t('Confirmar ponto no Google Maps')} disabled={busy} onPress={previewMappedPoint}/>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:form.locationConfirmed===true}}
       onPress={()=>setForm(prev=>({...prev,locationConfirmed:!prev.locationConfirmed}))}
       style={styles.locationConfirm}>
        <Text style={styles.optionText}>{form.locationConfirmed?'☑':'☐'} {t('Confirmei que o ponto corresponde ao recinto correto')}</Text>
      </Pressable>
      <Button secondary title={t('Remover ponto GPS')} disabled={busy} onPress={clearMappedLocation}/>
    </View>:null}
   </View>
   {locationMode==='saved'?<>
   {venueChosen?<View style={styles.option}>
    <Text style={styles.optionText}>{t('Recinto selecionado: {name}',{name:venueChosen.name})}</Text>
    {habitualName?<Text style={styles.note}>{t('Recinto habitual da comunidade {name}. Podes trocar por outro.',{name:habitualName})}</Text>:null}
    <Text style={styles.note}>{venueChosen.address||t('Morada por indicar')} · {venueChosen.city||t('Localidade por indicar')}</Text>
    <Button title={t('Retirar recinto')} secondary disabled={busy} onPress={removeVenue}/>
   </View>:null}
   <Text style={styles.label}>{t('Procurar recinto Jynlo (opcional)')}</Text>
   <TextInput style={styles.input} value={venueQuery} onChangeText={v=>{setVenueQuery(v);clearVenueSearch();}}
    placeholder={t('Nome do recinto')} placeholderTextColor={C.muted} editable={!busy}
    accessibilityLabel={t('Nome do recinto a procurar')}/>
   <TextInput style={styles.input} value={venueCityQuery} onChangeText={v=>{setVenueCityQuery(v);clearVenueSearch();}}
    placeholder={t('Filtrar por localidade (opcional)')} placeholderTextColor={C.muted} editable={!busy}
    accessibilityLabel={t('Localidade para procurar recintos')}/>
   <Text style={styles.note}>{t('Podes procurar recintos em qualquer localidade. Ao selecionar um recinto, a morada e a cidade do jogo serão atualizadas automaticamente.')}</Text>
   <Button secondary title={venueLoading?t('A pesquisar…'):t('Procurar recintos')} disabled={busy||venueLoading||!form.sport} onPress={()=>{void findVenues();}}/>
   {venueError?<Message tone="error">{venueError}</Message>:null}
   {venueMatches.map(v=><Pressable key={v.id} accessibilityRole="button" style={styles.option} disabled={busy}
    onPress={()=>useVenue(v)}>
    <Text style={styles.optionText}>{v.name}</Text>
    <Text style={styles.note}>{v.city||t('Localidade por indicar')} · {v.address||t('Morada por indicar')}</Text>
   </Pressable>)}
   {venueSearched&&!venueLoading&&!venueMatches.length&&!venueHasMore?
    <Text style={styles.note}>{t('Não foram encontrados recintos com estes filtros. Tenta outra localidade ou pesquisa por nome.')}</Text>:null}
   {venueHasMore?<Button secondary title={venueLoading?t('A carregar…'):t('Mostrar mais recintos')}
    disabled={busy||venueLoading} onPress={()=>{void findVenues(venuePage+1);}}/>:null}
   </>:null}
   {form.venueId?<VenueSlotPicker venueId={form.venueId} disabled={busy} selected={pickedSlot}
    onPick={slot=>{setPickedSlot(slot);if(slot)setForm(prev=>({...prev,day:slot.day,time:slot.time}));}}/>:null}
   {locationMode==='saved'&&venueChosen&&venueChosen.city?.trim()&&venueChosen.address?.trim()?
    <Text style={styles.note}>{t('A morada e a localidade são fornecidas pelo recinto selecionado. Retira o recinto para introduzir uma morada própria.')}</Text>:<>
    {venueChosen?<Message>{t('Este recinto não tem uma morada ou localidade completa. Preenche os dados em falta antes de publicar o jogo.')}</Message>:null}
    {field(t('Localidade'),'city',t('Ex.: Lisboa'))}
    {field(t('Morada'),'address',t('Rua e número, recinto ou ponto de referência'))}
   </>}
   {field(t('Ponto de encontro (opcional)'),'meetingPointInstructions',t('Ex.: Entrada principal'))}
   {!pickedSlot&&!bookingId?<Pressable accessibilityRole="checkbox" accessibilityState={{checked:courtBooked}} disabled={busy}
     onPress={()=>setCourtBooked(v=>!v)} style={styles.courtCheck}>
     <View style={[styles.courtBox,courtBooked&&styles.courtBoxOn]}>{courtBooked?<Text style={styles.courtTick}>✓</Text>:null}</View>
     <View style={{flex:1}}><Text style={styles.courtLabel}>{t('O campo já está reservado')}</Text>
      <Text style={styles.note}>{t('Os jogadores veem «✓ Campo reservado» no jogo.')}</Text></View>
   </Pressable>:null}
  </View>:null}
  {step===2?<View style={styles.panel}><Text style={styles.heading}>{t('Participação')}</Text>
   <View style={styles.stepper}>
    <View style={{flex:1}}><Text style={styles.stepperTitle}>{t('Quantos jogadores?')}</Text><Text style={styles.note}>{t('Contigo incluído')}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Menos um jogador')} disabled={busy||Number(form.maxParticipants)<=2}
     onPress={()=>setPlayers(Math.max(2,(Number(form.maxParticipants)||10)-1))} style={styles.stepperBtn}><Text style={styles.stepperBtnText}>−</Text></Pressable>
    <Text maxFontSizeMultiplier={1.2} style={styles.stepperValue}>{form.maxParticipants||'—'}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Mais um jogador')} disabled={busy||Number(form.maxParticipants)>=100}
     onPress={()=>setPlayers(Math.min(100,(Number(form.maxParticipants)||10)+1))} style={styles.stepperBtn}><Text style={styles.stepperBtnText}>+</Text></Pressable>
   </View>
   {field(t('Preço por participante (€)'),'price','0','decimal-pad')}
   {paid?<View style={{gap:8}}>
    <Text style={styles.label}>{t('Como se paga?')}</Text>
    <View style={styles.levelRow}>
     {([['MBWAY',''+t('MB WAY (fora da app)')],['IN_PERSON',''+t('Em mão, no dia')],['TRANSFER',''+t('Transferência (fora da app)')],...(online?.available?[['ONLINE',''+t('Na app (MB WAY ou cartão)')]] as const:[])] as const).map(([value,label])=>
      <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:payMethod===value}} disabled={busy}
       onPress={()=>setPayMethod(value)} style={[styles.levelChip,payMethod===value&&styles.levelChipSelected]}>
       <Text style={[styles.levelChipText,payMethod===value&&styles.levelChipTextSelected]}>{label}</Text></Pressable>)}
    </View>
    <PaymentMethodGuide method={payMethod}/>
    {payMethod==='ONLINE'?<OnlinePaymentNote price={form.price} status={online} token={auth.token} returnPath="/menu/createEvent"/>:null}
    {payMethod==='TRANSFER'?<>
     <Text style={styles.label}>{t('IBAN que recebe')}</Text>
     <TextInput style={styles.input} value={payIban} onChangeText={setPayIban} placeholder="PT50 0000 0000 0000 0000 0000 0" placeholderTextColor={C.muted}
      autoCapitalize="characters" autoCorrect={false} maxLength={42} editable={!busy} accessibilityLabel={t('IBAN que recebe')}/>
     <Text style={styles.label}>{t('Nome do titular da conta')}</Text>
     <TextInput style={styles.input} value={payIbanHolder} onChangeText={setPayIbanHolder} autoComplete="name" maxLength={70} editable={!busy} accessibilityLabel={t('Nome do titular da conta')}/>
     <Text style={styles.note}>{t('Só os jogadores inscritos veem o IBAN a partir do início do jogo.')}</Text>
    </>:null}
    {payMethod==='MBWAY'?<>
     <Text style={styles.label}>{t('Número que recebe')}</Text>
     <TextInput style={styles.input} value={payPhone} onChangeText={setPayPhone} placeholder="912 345 678" placeholderTextColor={C.muted}
      keyboardType="phone-pad" autoComplete="tel" maxLength={20} editable={!busy} accessibilityLabel={t('Número MB WAY')}/>
     <Text style={styles.note}>{t('Só os jogadores inscritos veem este número.')}</Text>
    </>:null}
   </View>:null}
   {/* One question: must everyone be there for the game to happen? Only "Não" asks for a number. */}
   <Text style={styles.label}>{t('Têm de estar os {n} para o jogo acontecer?',{n:form.maxParticipants||'—'})}</Text>
   <View style={styles.levelRow}>
    {([[true,t('Sim')],[false,t('Não, basta um mínimo')]] as const).map(([value,label])=>{const selected=needAll===value;
     return <Pressable key={String(value)} accessibilityRole="radio" accessibilityState={{checked:selected}} disabled={busy}
      style={[styles.levelChip,selected&&styles.levelChipSelected]}
      onPress={()=>patch('minParticipants',value?form.maxParticipants:String(Math.max(2,Math.min(Number(form.maxParticipants)-1||2,Math.ceil((Number(form.maxParticipants)||10)*0.8)))))}>
      <Text style={[styles.levelChipText,selected&&styles.levelChipTextSelected]}>{label}</Text></Pressable>;})}
   </View>
   {needAll?<Text style={styles.note}>{t('Se à hora do jogo não estiverem os {n}, o jogo é cancelado e todos são avisados.',{n:form.maxParticipants||'—'})}</Text>
    :field(t('Mínimo de jogadores para o jogo acontecer'),'minParticipants','8','numeric')}
   <Text style={styles.label}>{t('Nível do jogo')}</Text>
   <View style={styles.levelRow}>
    {sessionChoices().map(choice=>{const selected=(form.skillLevel||'')===choice.value;
     return <Pressable key={choice.value||'all'} accessibilityRole="radio" accessibilityState={{checked:selected}} disabled={busy}
      style={[styles.levelChip,selected&&styles.levelChipSelected]} onPress={()=>patch('skillLevel',choice.value)}>
      <Text style={[styles.levelChipText,selected&&styles.levelChipTextSelected]}>{choice.label}</Text>
     </Pressable>;})}
   </View>
   <Text style={styles.note}>{t('Ajuda quem procura jogos ao seu nível. Deixa “Todos os níveis” se qualquer pessoa é bem-vinda.')}</Text>
   <Text style={styles.label}>{t('Como vais reunir os jogadores?')}</Text>
   <View style={styles.playerChoices}>
    <Pressable accessibilityRole="radio" accessibilityState={{checked:!hasExistingPlayers}} disabled={busy}
      style={[styles.playerChoice,!hasExistingPlayers&&styles.playerChoiceSelected]}
      onPress={()=>{setHasExistingPlayers(false);patch('externalConfirmedParticipants','0');setError('');}}>
      <Text style={styles.playerChoiceTitle}>{!hasExistingPlayers?'✓  ':''}{t('Ainda não tenho jogadores')}</Text>
      <Text style={styles.note}>{t('Quero abrir a sessão para encontrar participantes na Jynlo.')}</Text>
    </Pressable>
    <Pressable accessibilityRole="radio" accessibilityState={{checked:hasExistingPlayers}} disabled={busy}
      style={[styles.playerChoice,hasExistingPlayers&&styles.playerChoiceSelected]}
      onPress={()=>{setHasExistingPlayers(true);setError('');}}>
      <Text style={styles.playerChoiceTitle}>{hasExistingPlayers?'✓  ':''}{t('Já tenho jogadores e quero completar')}</Text>
      <Text style={styles.note}>{t('Conta os jogadores já confirmados fora da app para procurares apenas as vagas que faltam.')}</Text>
    </Pressable>
   </View>
   {hasExistingPlayers?<>
    {field(t('Jogadores já confirmados sem conta (não incluas o organizador)'),'externalConfirmedParticipants',t('Ex.: 4'),'numeric')}
    <Text style={styles.note}>{t('Indica um número real de jogadores já confirmados. Não são criados perfis ou convites automaticamente.')}</Text>
   </>:<Text style={styles.note}>{t('O organizador ficará automaticamente inscrito. Os restantes lugares ficam disponíveis para participantes.')}</Text>}
   {Number.isInteger(Number(form.maxParticipants))&&Number(form.maxParticipants)>=2&&
    Number.isInteger(Number(form.externalConfirmedParticipants))&&Number(form.externalConfirmedParticipants)>=0&&
    Number(form.externalConfirmedParticipants)<Number(form.maxParticipants)?
    <Message>{t('Vagas inicialmente disponíveis para novas inscrições: {count}. O organizador ocupa uma vaga.',{count:Number(form.maxParticipants)-1-Number(form.externalConfirmedParticipants)})}</Message>:null}
   <Text style={styles.label}>{t('Repetição')}</Text>
   <View style={styles.inline}>
    <Button title={t('Única')} secondary={form.recurrence!=='NONE'} disabled={busy} onPress={()=>setForm(prev=>({...prev,recurrence:'NONE',additionalWeeklySlots:[]}))}/>
    <Button title={t('Semanal')} secondary={form.recurrence!=='WEEKLY'} disabled={busy} onPress={()=>patch('recurrence','WEEKLY')}/>
    <Button title={t('Quinzenal')} secondary={form.recurrence!=='BIWEEKLY'} disabled={busy} onPress={()=>setForm(prev=>({...prev,recurrence:'BIWEEKLY',additionalWeeklySlots:[]}))}/>
   </View>
   {form.recurrence!=='NONE'?<>
    {field(t('Número de ciclos (2 a {max})',{max:hasCommunity?52:12}),'recurrenceOccurrences','4','numeric')}
    <Text style={styles.note}>{hasCommunity
     ?t('O primeiro horário é a data indicada acima. Cada jogo tem as suas inscrições, até 52 jogos.')
     :t('Repete o mesmo jogo, até 12 jogos (cerca de 3 meses). Cada jogo tem as suas inscrições. Para mais, cria uma comunidade.')}</Text>
    {form.recurrence==='WEEKLY'?<View style={styles.field}>
     <Text style={styles.label}>{t('Mais horários na primeira semana (até seis adicionais)')}</Text>
     {(form.additionalWeeklySlots||[]).map((slot,index)=><View key={index} style={styles.option}>
      <Text style={styles.optionText}>{index+2}. {slot.day} às {slot.time}</Text>
      <Button secondary title={t('Remover horário')} disabled={busy} onPress={()=>removeWeeklySlot(index)}/>
     </View>)}
     <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir calendário do horário adicional')}
      disabled={busy} onPress={()=>setShowExtraCalendar(value=>!value)} style={styles.option}>
      <Text style={styles.optionText}><Glyph name="calendar-outline" size={14}/> {extraDay||t('Escolher dia adicional')} {showExtraCalendar?'▴':'▾'}</Text>
     </Pressable>
     {showExtraCalendar?<SessionDateCalendar value={extraDay} disabled={busy}
      onSelect={date=>{setExtraDay(date);setShowExtraCalendar(false);}}/>:null}
     <TextInput style={styles.input} value={extraTime} onChangeText={value=>setExtraTime(formatLocalTimeInput(value))}
      placeholder={t('Hora adicional (HH:mm)')} placeholderTextColor={C.muted} keyboardType="numeric" editable={!busy}/>
     <Button secondary title={t('Adicionar horário')} disabled={busy||(form.additionalWeeklySlots||[]).length>=6||!extraDay||!extraTime}
      onPress={addWeeklySlot}/>
    </View>:null}
   </>:null}
   <Text style={styles.label}>{t('Abertura das inscrições')}</Text>
   <View style={styles.inline}>
    <Button secondary={form.registrationOpeningMode!=='IMMEDIATE'} title={t('Imediata')} disabled={busy} onPress={()=>patch('registrationOpeningMode','IMMEDIATE')}/>
    <Button secondary={form.registrationOpeningMode!=='MANUAL'} title={t('Manual')} disabled={busy||!hasCommunity} onPress={()=>patch('registrationOpeningMode','MANUAL')}/>
    <Button secondary={form.registrationOpeningMode!=='SCHEDULED'} title={t('Programada')} disabled={busy||!hasCommunity} onPress={()=>patch('registrationOpeningMode','SCHEDULED')}/>
   </View>
   {form.registrationOpeningMode==='SCHEDULED'?<>
    <Text style={styles.label}>{t('Data de abertura das inscrições')}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir calendário das inscrições')}
     disabled={busy} onPress={()=>setShowRegistrationCalendar(value=>!value)} style={styles.option}>
     <Text style={styles.optionText}><Glyph name="calendar-outline" size={14}/> {form.registrationDay||t('Escolher data de abertura')} {showRegistrationCalendar?'▴':'▾'}</Text>
    </Pressable>
    {showRegistrationCalendar?<SessionDateCalendar value={form.registrationDay||''} disabled={busy}
     onSelect={date=>{patch('registrationDay',date);setShowRegistrationCalendar(false);}}/>:null}
    {field(t('Hora de abertura'),'registrationTime',t('HH:mm (24h)'),'numeric')}
   </>:null}
   {form.registrationOpeningMode==='MANUAL'?<Text style={styles.note}>{t('As inscrições só abrem quando o organizador as ativar no jogo.')}</Text>:null}
   {hasCommunity?<>
    <Button title={form.organiserPlays!==false?t('Eu também jogo ✓'):t('Eu também jogo')}
     secondary={form.organiserPlays===false} disabled={busy}
     onPress={()=>setForm(prev=>({...prev,organiserPlays:prev.organiserPlays===false}))}/>
    <Text style={styles.note}>{form.organiserPlays!==false
     ?t('Ficas já na lista e ocupas um lugar.')
     :t('Lanças a convocatória sem ocupar lugar. Se depois quiseres jogar, carregas em "Vou" como os outros.')}</Text>
   </>:null}
   <Text style={styles.label}>{t('Visibilidade')}</Text>
   <View style={styles.inline}><Button secondary={form.privateGame} title={hasCommunity?t('Toda a comunidade'):t('Pública')} disabled={busy} onPress={()=>patch('privateGame',false)}/>
    <Button secondary={!form.privateGame} title={t('Só por convite')} disabled={busy||sharedIds.length>0} onPress={()=>patch('privateGame',true)}/></View>
   {sharedIds.length>0?<Text style={styles.note}>{t('«Só por convite» não está disponível porque partilhas o jogo com várias comunidades: os membros delas têm de o ver. Para ser só por convite, escolhe uma comunidade só.')}</Text>
    :!form.privateGame?<Text style={styles.note}>{hasCommunity?t('Todos os membros da comunidade veem o jogo e podem inscrever-se.'):t('Qualquer pessoa na Jynlo encontra o jogo no Explorar.')}</Text>:null}
   {form.privateGame?<Text style={styles.note}>{t('Não aparece no Explorar. Depois de criares o jogo, partilha o link de convite (quem o tiver entra, com ou sem conta) ou convida pessoas diretamente.')}</Text>:null}
   <AccountsOnlySwitch value={accountsOnly} onChange={setAccountsOnly} disabled={busy}/>
   <Text style={styles.note}>{t('Os jogadores externos já confirmados contam para a ocupação do jogo.')}</Text>
  </View>:null}
  {step===3?<View style={styles.panel}>
   <Text style={styles.heading}>{t('Rever antes de publicar')}</Text>
   <Text style={styles.note}>{t('Confirma todos os detalhes. A aplicação não publica nada até autorizares a criação.')}</Text>
   <Text style={styles.summaryTitle}>{t('Modalidade e comunidade')}</Text>
   <Text style={styles.summaryValue}>{sportName(form.sport)}</Text>
   <Text style={styles.summaryValue}>{selectedCommunity?t('Comunidade: {name}',{name:selectedCommunity.name}):
    sharedCommunities.length?t('Partilhada com: {names}',{names:sharedCommunities.map(c=>c.name).join(', ')}):
    t('Jogo independente')}</Text>
   <Button secondary title={t('Editar modalidade e comunidades')} disabled={busy} onPress={()=>setStep(0)}/>
   <Text style={styles.summaryTitle}>{t('Data e recinto')}</Text>
   <Text style={styles.summaryValue}>{form.day} às {form.time}</Text>
   <Text style={styles.summaryValue}>{venueChosen?t('Recinto: {name}',{name:venueChosen.name}):form.address}</Text>
   <Text style={styles.summaryValue}>{form.city}</Text>
   {form.meetingPointInstructions?<Text style={styles.note}>{t('Ponto de encontro: {text}',{text:form.meetingPointInstructions})}</Text>:null}
   <SessionDraftLocationMap
    point={form.venueId&&venueChosen&&venueChosen.id===form.venueId
      ?(typeof venueChosen.latitude==='number'&&typeof venueChosen.longitude==='number'&&validCoordinates(venueChosen.latitude,venueChosen.longitude)
        ?{latitude:venueChosen.latitude,longitude:venueChosen.longitude}:null)
      :(typeof form.latitude==='number'&&typeof form.longitude==='number'&&form.locationConfirmed===true&&validCoordinates(form.latitude,form.longitude)
        ?{latitude:form.latitude,longitude:form.longitude}:null)}
    venueName={venueChosen && venueChosen.id===form.venueId ? venueChosen.name : null}
    address={form.address} city={form.city}
    onEdit={()=>setStep(1)}/>
   <Button secondary title={t('Editar data e recinto')} disabled={busy} onPress={()=>setStep(1)}/>
   <Text style={styles.summaryTitle}>{t('Participação e regras')}</Text>
   <Text style={styles.summaryValue}>{t('Nível: {level} · Até {max} participantes · mínimo {min} · {external} já confirmados externamente (sem contar o organizador)',{level:levelLabel(form.skillLevel),max:String(form.maxParticipants??''),min:String(form.minParticipants??''),external:String(hasExistingPlayers?form.externalConfirmedParticipants??'0':'0')})}</Text>
   <Text style={styles.summaryValue}>{hasExistingPlayers?t('Vou completar um grupo existente'):t('Vou encontrar jogadores na Jynlo')}</Text>
   <Text style={styles.summaryValue}>{t('Preço: {price} €',{price:form.price||'0'})}{paid&&payMethod?' · '+(payMethod==='MBWAY'?t('MB WAY para {n}',{n:mbwayDigits.replace(/(\d{3})(\d{3})(\d{3})/,'$1 $2 $3')}):payMethod==='ONLINE'?t('Na app (MB WAY ou cartão)'):payMethod==='TRANSFER'?t('Transferência bancária'):t('Em mão, no dia')):''} · {sharedIds.length?t('Apenas membros das comunidades'):form.privateGame?t('Só por convite'):selectedCommunity?t('Apenas membros da comunidade'):t('Pública')}</Text>
   <Text style={styles.summaryValue}>{t('Inscrições:')} {form.registrationOpeningMode==='SCHEDULED'?t('Abertura {day} às {time}',{day:String(form.registrationDay??''),time:String(form.registrationTime??'')}):form.registrationOpeningMode==='MANUAL'?t('Abertura manual'):t('Abertura imediata')}</Text>
   <Text style={styles.summaryValue}>{form.recurrence==='NONE'?t('Jogo único'):
    t('{frequency} · {cycles} ciclos · {slots} horário(s) por ciclo',{frequency:form.recurrence==='WEEKLY'?t('Semanal'):t('Quinzenal'),cycles:String(form.recurrenceOccurrences??''),slots:(form.additionalWeeklySlots?.length||0)+1})}</Text>
   {form.seasonGame?<Text style={styles.summaryValue}>{t('Jogo de época')}{form.confirmActivateRankings?' · '+t('ativa as classificações com autorização'):''}</Text>:null}
   <Button secondary title={t('Editar participação e inscrições')} disabled={busy} onPress={()=>setStep(2)}/>
   <Message>{t('O organizador ocupa uma vaga automaticamente. Depois de confirmares, consulta o jogo criado antes de tentares repetir a operação se houver uma falha de ligação.')}</Message>
  </View>:null}
  {step===3&&auth.token&&!DEMO_MODE&&!presetOpen&&presetId===null?<Pressable accessibilityRole="button" onPress={()=>setPresetOpen(true)} style={styles.presetLink}>
   <Text style={styles.presetLinkText}>{t('Guardar como perfil')} · <Text style={{color:C.muted,fontWeight:'600'}}>{t('opcional')}</Text></Text></Pressable>:null}
  {step===3&&auth.token&&!DEMO_MODE&&(presetOpen||presetId!==null)?<View style={styles.panel}>
   <Text style={styles.heading}>{presetId!==null?t('Atualizar o perfil'):t('Guardar como perfil')}</Text>
   <Text style={styles.note}>{t('Guarda a modalidade, o recinto, os jogadores e as preferências para voltares a criar este jogo. Datas, horas e palavras-passe não são guardadas. Não cria um jogo.')}</Text>
   <TextInput style={styles.input} value={presetName} onChangeText={v=>{setPresetName(v);setPresetError('');}} maxLength={70}
    placeholder={t('Ex.: Futsal de sexta-feira')} placeholderTextColor={C.muted} editable={!busy&&!presetBusy} accessibilityLabel={t('Nome do perfil')}/>
   {presetError?<Message tone="error">{presetError}</Message>:null}
   {presetMessage&&presetMessage!==t('Configuração aplicada. Escolhe agora o dia e a hora do próximo jogo.')?<Message>{presetMessage}</Message>:null}
   {presetId!==null?<Button secondary title={presetBusy?t('A guardar…'):t('Atualizar perfil')} disabled={busy||presetBusy||!presetName.trim()} onPress={()=>{void savePreset(true);}}/>:null}
   <Button secondary title={presetBusy?t('A guardar…'):t('Guardar novo perfil')} disabled={busy||presetBusy||!presetName.trim()} onPress={()=>{void savePreset(false);}}/>
  </View>:null}
  {/* Quick path: once the day and place are set, create straight away; the rest keeps its usual values. */}
  {step===1&&auth.token&&(!DEMO_MODE||TUTORIAL)?<View style={styles.quickCreate} testID="quick-create">
   <Button title={busy?t('A criar…'):t('Criar jogo já')} disabled={busy||!auth.username||!form.sport} onPress={quickCreate}/>
   <Text style={styles.note}>{t('Com o resto como está agora ({players} jogadores, {price}). Para mudar inscrições, pagamento ou convidados, usa «Mais opções».',
    {players:form.maxParticipants||'—',price:paid?(form.price+' €'):t('grátis')})}</Text>
  </View>:null}
  <View style={styles.actions}>
   {step>0?<Pressable accessibilityRole="button" accessibilityLabel={t('Anterior')} disabled={busy} hitSlop={6} onPress={()=>{setStep(current=>Math.max(0,current-1));setError('');}} style={styles.backBtn}>
    <Text style={styles.backText}>‹ {t('Anterior')}</Text></Pressable>:null}
   <View style={{flex:1}}>{step<3?<Button secondary={step===1&&!!auth.token&&(!DEMO_MODE||TUTORIAL)} title={step===1&&auth.token&&(!DEMO_MODE||TUTORIAL)?t('Mais opções'):t('Continuar')} disabled={busy} onPress={nextStep}/>:
    <Button title={busy?t('A criar…'):t('Confirmar e criar jogo')} disabled={busy||!auth.token||!auth.username||(DEMO_MODE&&!TUTORIAL)||!form.sport} onPress={()=>confirm()}/>}</View>
  </View>
 </Page>;
}
const styles=StyleSheet.create({
 quickCreate:{gap:6,padding:12,borderRadius:14,borderWidth:1,borderColor:tc('rgba(45,212,191,.35)')},
 courtCheck:{flexDirection:'row',alignItems:'center',gap:12,minHeight:56,marginTop:6},
 courtBox:{width:24,height:24,borderRadius:7,borderWidth:2,borderColor:C.mint,alignItems:'center',justifyContent:'center'},
 courtBoxOn:{backgroundColor:C.mint},courtTick:{color:C.background,fontWeight:'900',fontSize:14},
 courtLabel:{color:C.white,fontWeight:'800',fontSize:15},
 sportGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
 sportTile:{width:'31.5%',alignItems:'center',gap:6,paddingVertical:14,borderRadius:16,backgroundColor:C.surface2},
 sportTileOn:{backgroundColor:tc('rgba(92,225,211,0.16)'),borderWidth:2,borderColor:C.mint},
 sportTileText:{color:C.white,fontSize:13,fontWeight:'700'},
 dayRow:{gap:8,paddingVertical:2},
 dayChip:{width:62,alignItems:'center',paddingVertical:9,borderRadius:16,backgroundColor:C.surface2},
 dayChipOn:{backgroundColor:C.mint},dayTextOn:{color:tc('#04202A')},
 dayWeek:{color:C.muted,fontSize:11,fontWeight:'700'},dayNum:{color:C.white,fontSize:22,fontWeight:'800'},
 timeChip:{paddingHorizontal:14,paddingVertical:10,borderRadius:14,backgroundColor:C.surface2},
 timeText:{color:C.white,fontSize:16,fontWeight:'800'},
 stepper:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.surface2,borderRadius:16,padding:12},
 stepperTitle:{color:C.white,fontSize:15,fontWeight:'800'},
 stepperBtn:{width:44,height:44,borderRadius:12,backgroundColor:C.surface,alignItems:'center',justifyContent:'center'},
 stepperBtnText:{color:C.white,fontSize:24,fontWeight:'700'},
 stepperValue:{color:C.white,fontSize:30,fontWeight:'800',minWidth:44,textAlign:'center'},presetKicker:{color:C.mint,fontSize:12,fontWeight:'900',letterSpacing:1.2},
 presetChips:{flexDirection:'row',flexWrap:'wrap',gap:8},
 presetChip:{minHeight:40,maxWidth:'100%',justifyContent:'center',paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:C.border,backgroundColor:C.surface},
 presetChipOn:{borderColor:C.mint,backgroundColor:tc('#124B48')},presetChipText:{color:C.white,fontWeight:'800',fontSize:14},presetChipTextOn:{color:C.mint},

 locationOptions:{gap:12,padding:12,borderRadius:15,backgroundColor:C.surface2,borderColor:C.border,borderWidth:1},
 locationModes:{gap:8},
 locationModeButton:{minHeight:48,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,justifyContent:'center',alignItems:'center'},
 locationModeActive:{borderColor:C.mint,backgroundColor:tc('#10483F')},
 locationModeText:{color:C.white,fontSize:13,fontWeight:'800'},
 locationModePanel:{gap:10,padding:12,borderRadius:12,borderColor:C.border,borderWidth:1},
 locationConfirm:{minHeight:56,justifyContent:'center',padding:10,backgroundColor:tc('#10483F'),borderRadius:10},

 helpOverlay:{flex:1,justifyContent:'center',padding:22},
 helpBackdrop:{...StyleSheet.absoluteFill,backgroundColor:tc('rgba(0,0,0,0.78)')},
 helpDialog:{backgroundColor:C.surface,borderRadius:20,padding:20,gap:15,maxHeight:'80%'},
 helpTitle:{fontSize:21,lineHeight:28,fontWeight:'900',color:C.white},
 helpScroll:{flexShrink:1},
 helpContent:{gap:9,paddingBottom:6},
 helpHeading:{fontSize:16,lineHeight:23,fontWeight:'900',color:C.mint,marginTop:5},
 helpBody:{fontSize:15,lineHeight:23,color:C.white},
 helpHint:{fontSize:14,lineHeight:22,color:C.white,backgroundColor:C.surface2,padding:12,borderRadius:12,marginTop:6},
 helpClose:{minHeight:48,borderRadius:12,backgroundColor:C.mint,alignItems:'center',justifyContent:'center'},
 helpCloseText:{color:C.background,fontSize:16,fontWeight:'900'},
 seasonHead:{gap:10,alignItems:'flex-start'},
 seasonHelp:{minHeight:44,justifyContent:'center',alignSelf:'flex-start',paddingVertical:8,paddingHorizontal:12,backgroundColor:C.surface2,borderRadius:12},
 seasonHelpText:{color:C.mint,fontWeight:'800',fontSize:13},
 title:{color:C.white,fontSize:28,fontWeight:'900'},note:{color:C.muted,fontSize:14,lineHeight:21},
 panel:{backgroundColor:C.surface,borderRadius:18,padding:16,gap:11},
 heading:{color:C.white,fontWeight:'900',fontSize:19},
 field:{gap:6},label:{fontSize:14,color:C.muted,fontWeight:'700'},
 input:{borderWidth:1,borderColor:C.border,borderRadius:12,backgroundColor:C.surface2,color:C.white,padding:13,minHeight:48,fontSize:15},
 inline:{flexDirection:'row',gap:10,flexWrap:'wrap'},
 playerChoices:{gap:9},
 levelRow:{flexDirection:'row',flexWrap:'wrap',gap:8},
 levelChip:{minHeight:40,paddingHorizontal:14,justifyContent:'center',borderRadius:20,borderWidth:1,borderColor:C.border,backgroundColor:C.surface2},
 levelChipSelected:{borderColor:C.mint,backgroundColor:C.mint},
 levelChipText:{color:C.white,fontWeight:'800',fontSize:13},levelChipTextSelected:{color:C.background},
 playerChoice:{borderWidth:1,borderColor:C.border,borderRadius:13,padding:14,gap:5,backgroundColor:C.surface2},
 playerChoiceSelected:{borderColor:C.mint},
 playerChoiceTitle:{fontWeight:'900',color:C.white,fontSize:14},
 option:{gap:12,padding:12,minHeight:44,justifyContent:'center',borderWidth:1,borderColor:C.border,borderRadius:12},
 chosen:{borderColor:C.mint,backgroundColor:C.surface2},optionText:{color:C.white,fontSize:14,fontWeight:'700'},
 // One row of 4 numbered steps; the current step's name is in the line below.
 steps:{flexDirection:'row',gap:6,marginTop:4},stepBar:{flex:1,height:6,borderRadius:3,backgroundColor:C.surface2},stepBarOn:{backgroundColor:C.mint},
 stepTitle:{color:C.muted,fontSize:15,fontWeight:'700'},stepDone:{borderColor:tc('#2B6170')},
 stepChip:{minHeight:44,justifyContent:'center',paddingVertical:10,paddingHorizontal:11,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.surface},
 stepActive:{borderColor:C.mint,backgroundColor:C.surface2},
 stepText:{color:C.muted,fontSize:13,fontWeight:'700'},
 stepTextActive:{color:C.mint},
 actions:{flexDirection:'row',alignItems:'center',gap:10,marginTop:6},
 backBtn:{minHeight:48,justifyContent:'center',paddingHorizontal:14,borderRadius:14,backgroundColor:C.surface2},backText:{color:C.white,fontSize:15,fontWeight:'800'},
 presetLink:{alignSelf:'center',minHeight:44,justifyContent:'center',paddingHorizontal:12},presetLinkText:{color:C.mint,fontSize:15,fontWeight:'800'},
 summaryTitle:{fontSize:14,fontWeight:'900',color:C.mint,marginTop:9},
 summaryValue:{fontSize:14,lineHeight:21,color:C.white},
 other:{marginTop:18,paddingTop:14,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:C.border,gap:10},otherTitle:{color:C.muted,fontSize:15,fontWeight:'800'},
 otherRow:{flexDirection:'row',flexWrap:'wrap',gap:8},otherChip:{minHeight:44,paddingHorizontal:16,borderRadius:22,backgroundColor:C.surface2,justifyContent:'center'},otherChipText:{color:C.white,fontSize:15,fontWeight:'700'},
});
