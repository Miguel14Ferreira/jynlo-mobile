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
  onPress={()=>router.push({pathname:'/communities/[id]',params:{id:String(league.communityId)}})} style={styles.card}>
  <View style={styles.top}>
   <Text style={styles.label}>{t('A TUA LIGA')}</Text>
   <Text style={styles.community} numberOfLines={1}>{league.communityName}</Text>
  </View>
  <View style={styles.row}>
   <Text maxFontSizeMultiplier={1.2} style={styles.position}>{league.position}<Text style={styles.ordinal}>.º</Text><Text style={styles.total}> /{league.total}</Text></Text>
   <View style={styles.stats}>
    <Text maxFontSizeMultiplier={1.2} style={styles.points}>{league.points}<Text style={styles.unit}> {t('pts')}</Text></Text>
    <Text style={styles.games}>{league.games===1?t('1 jogo'):t('{n} jogos',{n:league.games})}</Text>
   </View>
  </View>
  <View style={styles.foot}>
   <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
   <Text style={styles.open}>{t('Ver tabela')}</Text>
   <JynloIcon name="chevron-right" size={16} color={colors.accent}/>
  </View>
 </Pressable>;
}

const styles=StyleSheet.create({
 card:{backgroundColor:colors.surface,borderRadius:18,padding:16,gap:10},
 top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
 label:{color:colors.accent,fontSize:11,fontWeight:'800',letterSpacing:1.2},
 community:{color:colors.muted,fontSize:13,fontWeight:'700',flexShrink:1},
 row:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between'},
 position:{color:colors.text,fontSize:44,lineHeight:48,fontWeight:'800',letterSpacing:-1.4},
 ordinal:{fontSize:24,fontWeight:'800',letterSpacing:0},
 total:{color:colors.muted,fontSize:20,fontWeight:'700',letterSpacing:0},
 stats:{alignItems:'flex-end',gap:2},
 points:{color:colors.text,fontSize:24,lineHeight:28,fontWeight:'800'},
 unit:{color:colors.muted,fontSize:13,fontWeight:'700'},
 games:{color:colors.muted,fontSize:12,fontWeight:'600'},
 foot:{flexDirection:'row',alignItems:'center',gap:4,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.border,paddingTop:10},
 sub:{color:'#FFB547',fontSize:13,fontWeight:'700',flex:1},
 open:{color:colors.accent,fontSize:13,fontWeight:'800'},
});
