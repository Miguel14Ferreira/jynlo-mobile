import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {useRouter} from 'expo-router';
import {acceptingVenues} from '../lib/venue-jynlo-api';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {request,ApiError} from '../lib/api';
import {Button} from './UI';
import {C} from '../lib/theme';

type CourtBooking={organiser:boolean;bookingUrl:string|null;suggestedUrl:string|null;venueName:string|null;
 booked:boolean;bookedAt:string|null;editable:boolean};

/** Organiser books on the club's site and marks it here; players only see whether the court is booked. */
export default function SessionCourtBooking({sessionId,token,venueId,past=false}:{sessionId:number;token:string|null;venueId?:number|null;past?:boolean}){
 const router=useRouter();
 const [jynloBookable,setJynloBookable]=useState(false);
 useEffect(()=>{
  let alive=true;setJynloBookable(false);
  if(venueId)void acceptingVenues().then(ids=>{if(alive)setJynloBookable(ids.includes(venueId));});
  return()=>{alive=false;};
 },[venueId]);
 const [data,setData]=useState<CourtBooking|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const path=`/api/sessions/${sessionId}/court-booking`;
 function apply(d:CourtBooking){setData(d);}
 useEffect(()=>{
  let alive=true;setData(null);
  if(!token)return;
  request<CourtBooking>(path,{token}).then(d=>{if(alive)apply(d);}).catch(()=>{/* optional panel */});
  return()=>{alive=false;};
 },[sessionId,token]);
 if(!data)return null;
 // After kick-off a booking reminder makes no sense: hide it unless the court was booked.
 if(past&&!data.booked)return null;
 async function save(booked:boolean){
  if(busy||!token)return;
  setBusy(true);setError('');
  try{apply(await request<CourtBooking>(path,{token,method:'PUT',body:{bookingUrl:data?.bookingUrl??null,booked}}));}
  catch(e){setError(e instanceof ApiError&&e.status<500&&e.message?e.message:t('Não foi possível guardar. Tenta novamente.'));}
  finally{setBusy(false);}
 }
 // One tick for the organiser; how the court was booked (phone, club site, Jynlo) is not asked here.
 return <View style={[styles.panel,data.booked&&styles.booked]}>
  <View style={styles.head}>
   <Text style={styles.title}>{t('Campo')}</Text>
   {data.editable&&!past?<Pressable accessibilityRole="checkbox" accessibilityState={{checked:data.booked,disabled:busy}} disabled={busy}
     onPress={()=>{void save(!data.booked);}} style={styles.check}>
     <View style={[styles.box,data.booked&&styles.boxOn]}>{data.booked?<Text style={styles.tick}>✓</Text>:null}</View>
     <Text style={styles.checkLabel}>{t('Já está reservado')}</Text>
    </Pressable>
   :<Text style={[styles.state,data.booked&&styles.stateOk]}>{t(data.booked?'✓ Campo reservado':'O organizador ainda vai reservar o campo.')}</Text>}
  </View>
  {data.editable&&!past&&jynloBookable&&venueId&&!data.booked?<Button secondary title={t('Reservar na Jynlo')}
    onPress={()=>router.push({pathname:'/venues/[id]',params:{id:String(venueId),session:String(sessionId)}})}/>:null}
  {error?<Text style={styles.error}>{error}</Text>:null}
 </View>;
}
const styles=StyleSheet.create({
 panel:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface},
 booked:{borderColor:tc('rgba(94,230,200,0.55)')},
 check:{flexDirection:'row',alignItems:'center',gap:8,minHeight:36},
 box:{width:22,height:22,borderRadius:6,borderWidth:2,borderColor:C.mint,alignItems:'center',justifyContent:'center'},
 boxOn:{backgroundColor:C.mint},tick:{color:C.background,fontWeight:'900',fontSize:14},
 checkLabel:{color:C.white,fontWeight:'800',fontSize:15},
 head:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:8},
 title:{color:C.white,fontSize:17,fontWeight:'900'},
 state:{color:tc('#fcd34d'),fontWeight:'800',fontSize:14},stateOk:{color:tc('#7ae5c5')},
 hint:{color:C.muted,fontSize:14,lineHeight:20},
 input:{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.background,color:C.white,fontSize:15},
 error:{color:tc('#ffb4b4'),fontSize:14}
});
