import {tc} from '../lib/theme-mode';
import React,{useCallback} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t,currentLocale} from '../lib/i18n';
import {C} from '../lib/theme';
import {SportIcon} from './SportIcon';
import {sportName} from '../lib/sport-names.cjs';
import {cityName} from '../lib/city-name.cjs';
import {refreshCommunityOpenGames,useCommunityOpenGames} from '../lib/use-community-open-games';
import type {CommunityGroup} from '../lib/types';

/**
 * «Nas tuas comunidades» on Início: the next games of my communities that I am not in yet,
 * whatever the number of missing players (a 3/10 game tomorrow must not stay hidden).
 */
export default function CommunityGamesRail({token,username,communities}:{token:string|null;username:string|null;communities:CommunityGroup[]}){
 const router=useRouter();
 const games=useCommunityOpenGames(token,username);
 useFocusEffect(useCallback(()=>{void refreshCommunityOpenGames(token,username);},[token,username]));
 if(!games.length)return null;
 const names=new Map(communities.map(c=>[c.id,c.name]));
 const loc=currentLocale();
 const when=(iso:string)=>{const d=new Date(iso),today=new Date();
  const day=d.toDateString()===today.toDateString()?t('Hoje'):d.toDateString()===new Date(today.getTime()+86400000).toDateString()?t('Amanhã')
   :d.toLocaleDateString(loc,{weekday:'short',day:'numeric'}).replace('.','');
  return day+' · '+d.toLocaleTimeString(loc,{hour:'2-digit',minute:'2-digit'});};
 return <View style={styles.wrap} testID="community-games-rail">
  <View style={styles.head}><Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Nas tuas comunidades')}</Text>
   <Pressable accessibilityRole="button" onPress={()=>router.push('/(tabs)/groups')} hitSlop={8}><Text style={styles.link}>{t('Ver comunidades')}</Text></Pressable></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10,paddingRight:4}}>
   {games.map(s=>{const missing=Math.max(0,s.maxParticipants-s.participantCount);const community=s.communityId?names.get(s.communityId):undefined;
    return <Pressable key={s.id} accessibilityRole="button" style={styles.card}
     accessibilityLabel={t('{sport} em {city}, {when}. Faltam {n}.',{sport:sportName(s.sport),city:cityName(s.city),when:when(s.gameDate),n:String(missing)})}
     onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(s.id)}})}>
     <View style={styles.top}><View style={styles.icon}><SportIcon sport={s.sport} size={20} color={C.mint}/></View>
      <Text style={styles.count}>{s.participantCount}/{s.maxParticipants}</Text></View>
     <Text style={styles.sport} numberOfLines={1}>{sportName(s.sport)}</Text>
     <Text style={styles.meta} numberOfLines={1}>{when(s.gameDate)}</Text>
     <Text style={styles.meta} numberOfLines={1}>{community||cityName(s.city)}</Text>
     <View style={styles.cta}><Text style={styles.ctaText}>{t('Ver e entrar')}</Text></View>
    </Pressable>;})}
  </ScrollView>
 </View>;
}

const styles=StyleSheet.create({
 wrap:{gap:10},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 title:{color:C.white,fontSize:18,fontWeight:'900'},link:{color:C.mint,fontSize:14,fontWeight:'800'},
 card:{width:164,padding:12,gap:4,borderRadius:18,backgroundColor:C.surface,borderWidth:1,borderColor:tc('rgba(97,237,206,.28)')},
 top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:4},
 icon:{width:36,height:36,borderRadius:12,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center'},
 count:{color:C.white,fontSize:15,fontWeight:'900'},
 sport:{color:C.white,fontSize:16,fontWeight:'800'},meta:{color:C.muted,fontSize:13},
 cta:{marginTop:6,minHeight:34,borderRadius:12,backgroundColor:C.mint,alignItems:'center',justifyContent:'center'},
 ctaText:{color:tc('#07211C'),fontWeight:'900'},
});
