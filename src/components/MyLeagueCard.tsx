import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {request} from '../lib/api';
import {useAuth} from '../lib/auth';
import {Glyph} from './Glyph';

export type MyLeague={communityId:number;communityName:string;position:number;total:number;points:number;
 games:number;wins:number;gapAbove:number|null;aboveName:string|null};

/** "A 3 pontos de Rui", like the site's «A tua liga» card. */
export function leagueLine(l:MyLeague):string{
 if(l.gapAbove==null)return t('Estás em 1.º lugar');
 if(l.gapAbove===0)return t('Empatado com {v} em pontos',{v:l.aboveName||''});
 if(l.gapAbove===1)return t('A 1 ponto de {v}',{v:l.aboveName||''});
 return t('A {n} pontos de {v}',{n:l.gapAbove,v:l.aboveName||''});
}

/** «A tua liga»: the player's real place in one of their community tables. Nothing when there is none. */
export function MyLeagueCard(){
 const auth=useAuth();
 const router=useRouter();
 const [league,setLeague]=useState<MyLeague|null>(null);
 useEffect(()=>{
  let alive=true;
  if(!auth.token){setLeague(null);return;}
  request<MyLeague|null>('/api/communities/my-league',{token:auth.token,timeoutMs:15000})
   .then(v=>{if(alive)setLeague(v&&v.position>0?v:null);}).catch(()=>{if(alive)setLeague(null);});
  return()=>{alive=false;};
 },[auth.token]);
 if(!league)return null;
 const l=league;
 return <Pressable style={styles.card} accessibilityRole="link"
  accessibilityLabel={t('A tua liga')+': '+t('{p}.º de {n} em {v}',{p:l.position,n:l.total,v:l.communityName})+'. '+leagueLine(l)}
  onPress={()=>router.push({pathname:'/communities/[id]/results',params:{id:String(l.communityId)}})}>
  <View style={styles.top}><Text style={styles.label}>{t('A TUA LIGA')}</Text><Text style={styles.community} numberOfLines={1}>{l.communityName}</Text></View>
  <View style={styles.row}>
   <Text style={styles.pos} maxFontSizeMultiplier={1.2}>{l.position}.º<Text style={styles.small}> /{l.total}</Text></Text>
   <View style={styles.stats}>
    <Text style={styles.points} maxFontSizeMultiplier={1.3}>{l.points}<Text style={styles.smallStat}> {t('pts')}</Text></Text>
    <Text style={styles.games}>{l.games===1?t('1 jogo'):t('{n} jogos',{n:l.games})}</Text>
   </View>
  </View>
  <View style={styles.foot}><Text style={styles.sub} numberOfLines={1}>{leagueLine(l)}</Text>
   <View style={styles.open}><Text style={styles.openText}>{t('Ver tabela')}</Text><Glyph name="chevron-forward" size={14} color="#5ce1d3"/></View></View>
 </Pressable>;
}

const styles=StyleSheet.create({
 card:{gap:10,padding:16,borderRadius:18,backgroundColor:'#0d3340',marginTop:10},
 top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
 label:{color:'#5ce1d3',fontSize:11,fontWeight:'800',letterSpacing:1.4},
 community:{flexShrink:1,color:'#a6c6cd',fontSize:13,fontWeight:'700'},
 row:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end'},
 pos:{color:'#f6fcfe',fontSize:40,lineHeight:44,fontWeight:'800',letterSpacing:-1.2},
 small:{color:'#a6c6cd',fontSize:17,fontWeight:'700',letterSpacing:0},
 stats:{alignItems:'flex-end',gap:2},
 points:{color:'#f6fcfe',fontSize:22,fontWeight:'800'},
 smallStat:{color:'#a6c6cd',fontSize:13,fontWeight:'700'},
 games:{color:'#a6c6cd',fontSize:12,fontWeight:'600'},
 foot:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
 sub:{flex:1,color:'#d4ecef',fontSize:13,fontWeight:'600'},
 open:{flexDirection:'row',alignItems:'center',gap:4},
 openText:{color:'#5ce1d3',fontSize:13,fontWeight:'800'},
});
