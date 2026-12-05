import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {DEMO_MODE} from '../lib/api';
import {communityResultsOverview,type CommunityStanding} from '../lib/community-results-api';
import {pickMyLeague,type MyLeague} from '../lib/home-league-core.cjs';
import {MobileTheme} from '../lib/theme';
import {JynloIcon} from './JynloIcon';
import type {CommunityGroup} from '../lib/types';

const colors=MobileTheme.colors;
const MAX_LOOKUPS=4;
const demoTable=(me:string):CommunityStanding[]=>[
 {position:1,username:'marco',fullName:'Marco',games:6,wins:5,draws:0,losses:1,points:15,goals:9,assists:4},
 {position:2,username:'rui',fullName:'Rui',games:6,wins:4,draws:1,losses:1,points:13,goals:5,assists:6},
 {position:3,username:me,fullName:me,games:6,wins:4,draws:0,losses:2,points:12,goals:7,assists:3},
 {position:4,username:'bruno',fullName:'Bruno',games:5,wins:2,draws:1,losses:2,points:7,goals:2,assists:2},
];

/** «A tua liga»: the player's real position in one of their community tables. Hidden when there is none. */
export function HomeLeagueCard({communities,token,username}:{communities:CommunityGroup[];token:string;username:string}){
 const router=useRouter();
 const [league,setLeague]=useState<MyLeague|null>(null);
 const ids=communities.slice(0,MAX_LOOKUPS).map(c=>c.id).join(',');
 useEffect(()=>{
  let alive=true;
  const shown=communities.slice(0,MAX_LOOKUPS);
  if(!shown.length){setLeague(null);return;}
  const load=DEMO_MODE
   ?Promise.resolve([{communityId:shown[0]!.id,communityName:shown[0]!.name,standings:demoTable(username)}])
   :Promise.allSettled(shown.map(c=>communityResultsOverview(c.id,token).then(o=>({communityId:c.id,communityName:c.name,
     standings:o.settings&&o.settings.rankingsEnabled===false?[]:o.standings||[]})))).then(r=>r.flatMap(x=>x.status==='fulfilled'?[x.value]:[]));
  void load.then(items=>{if(alive)setLeague(pickMyLeague(items,username));}).catch(()=>{if(alive)setLeague(null);});
  return ()=>{alive=false;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ids,token,username]);
 if(!league)return null;
 const sub=league.gapAbove==null?t('Estás em 1.º lugar'):league.gapAbove===0?t('Empatado com {v} em pontos',{v:league.aboveName||''})
  :league.gapAbove===1?t('A 1 ponto de {v}',{v:league.aboveName||''}):t('A {n} pontos de {v}',{n:league.gapAbove,v:league.aboveName||''});
 return <Pressable accessibilityRole="button"
  accessibilityLabel={t('A tua liga')+': '+t('{p}.º de {n} em {v}',{p:league.position,n:league.total,v:league.communityName})+'. '+sub}
  onPress={()=>router.push({pathname:'/communities/[id]',params:{id:String(league.communityId)}})} style={({pressed})=>[styles.card,pressed&&{opacity:0.85}]}>
  <Text maxFontSizeMultiplier={1.2} style={styles.position}>{league.position}<Text style={styles.ordinal}>.º</Text><Text style={styles.total}> /{league.total}</Text></Text>
  <View style={styles.copy}>
   <Text style={styles.title} numberOfLines={1}>{t('A tua liga')} · {league.communityName}</Text>
   <Text style={styles.sub} numberOfLines={1}>{sub} · {league.points} {t('pts')}</Text>
  </View>
  <JynloIcon name="chevron-right" size={20} color={colors.accent}/>
 </Pressable>;
}

const styles=StyleSheet.create({
 card:{backgroundColor:colors.surface,borderRadius:18,paddingHorizontal:16,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:14},
 position:{color:colors.text,fontSize:34,lineHeight:40,fontWeight:'800',letterSpacing:-1},
 ordinal:{fontSize:18,fontWeight:'800',letterSpacing:0},
 total:{color:colors.muted,fontSize:15,fontWeight:'700',letterSpacing:0},
 copy:{flex:1,minWidth:0,gap:2},
 title:{color:colors.text,fontSize:14,fontWeight:'800'},
 sub:{color:tc('#FFB547'),fontSize:12,fontWeight:'700'},
});
