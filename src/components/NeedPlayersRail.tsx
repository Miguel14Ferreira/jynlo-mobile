import {tc} from '../lib/theme-mode';
import React,{useCallback,useRef,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t,currentLocale} from '../lib/i18n';
import {C} from '../lib/theme';
import {discoverSessions} from '../lib/api';
import {SportIcon} from './SportIcon';
import {sportName} from '../lib/sport-names.cjs';
import {cityName} from '../lib/city-name.cjs';
import {pickNeedPlayers} from '../lib/need-players-core.cjs';
import type {SessionSummary} from '../lib/types';

/**
 * «Precisam de ti» on Início: games nearby, in the next 3 days, short of 1 to 4 players.
 * Uses the phone's location only if it was already allowed (never asks here); otherwise the soonest games.
 */
export default function NeedPlayersRail({token,username}:{token:string|null;username:string|null}){
 const router=useRouter();
 const [items,setItems]=useState<SessionSummary[]>([]);
 const version=useRef(0);
 useFocusEffect(useCallback(()=>{
  const v=++version.current;
  void (async()=>{
   let area:{latitude:number;longitude:number;radiusKm:number}|null=null;
   try{
    const Location=await import('expo-location');
    const permission=await Location.getForegroundPermissionsAsync();
    if(permission.granted){const p=await Location.getLastKnownPositionAsync({maxAge:6*3600000});
     if(p)area={latitude:p.coords.latitude,longitude:p.coords.longitude,radiusKm:25};}
   }catch{/* no location: soonest games */}
   try{
    const list=await discoverSessions({availableOnly:true,...(area?{...area,sort:'distance' as const}:{})},token,username||undefined);
    if(v===version.current)setItems(pickNeedPlayers(list));
   }catch{if(v===version.current)setItems([]);}
  })();
  return()=>{version.current++;};
 },[token,username]));
 if(!items.length)return null;
 const loc=currentLocale();
 const when=(iso:string)=>{const d=new Date(iso),today=new Date();
  const day=d.toDateString()===today.toDateString()?t('Hoje'):d.toDateString()===new Date(today.getTime()+86400000).toDateString()?t('Amanhã')
   :d.toLocaleDateString(loc,{weekday:'short'}).replace('.','');
  return day+' · '+d.toLocaleTimeString(loc,{hour:'2-digit',minute:'2-digit'});};
 return <View style={styles.wrap}>
  <View style={styles.head}><Text style={styles.title}>{t('Precisam de ti')}</Text>
   <Pressable accessibilityRole="button" onPress={()=>router.push('/(tabs)/explore')} hitSlop={8}><Text style={styles.link}>{t('Ver mais')}</Text></Pressable></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10,paddingRight:4}}>
   {items.map(s=>{const missing=s.maxParticipants-s.participantCount;
    return <Pressable key={s.id} accessibilityRole="button" style={styles.card}
     accessibilityLabel={t('{sport} em {city}, faltam {n}',{sport:sportName(s.sport),city:cityName(s.city),n:String(missing)})}
     onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(s.id)}})}>
     <View style={styles.top}><View style={styles.icon}><SportIcon sport={s.sport} size={20} color={C.mint}/></View>
      <View style={styles.badge}><Text style={styles.badgeText}>{missing===1?t('Falta 1'):t('Faltam {n}',{n:String(missing)})}</Text></View></View>
     <Text style={styles.sport} numberOfLines={1}>{sportName(s.sport)}</Text>
     <Text style={styles.meta} numberOfLines={1}>{when(s.gameDate)}</Text>
     <Text style={styles.meta} numberOfLines={1}>{cityName(s.city)}{s.distanceKm!=null?' · '+(s.distanceKm<10?s.distanceKm.toFixed(1):Math.round(s.distanceKm))+' km':''}</Text>
    </Pressable>;})}
  </ScrollView>
 </View>;
}
const styles=StyleSheet.create({
 wrap:{gap:10},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 title:{color:C.white,fontSize:18,fontWeight:'800'},link:{color:C.mint,fontSize:14,fontWeight:'800'},
 card:{width:156,padding:12,gap:4,borderRadius:18,backgroundColor:C.surface},
 top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:4},
 icon:{width:36,height:36,borderRadius:12,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center'},
 badge:{paddingHorizontal:8,paddingVertical:3,borderRadius:10,backgroundColor:tc('rgba(255,181,71,0.18)')},
 badgeText:{color:tc('#FFB547'),fontSize:12,fontWeight:'800'},
 sport:{color:C.white,fontSize:16,fontWeight:'800'},meta:{color:C.muted,fontSize:13},
});
