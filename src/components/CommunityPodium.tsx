import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {DEMO_MODE} from '../lib/api';
import {communityResultsOverview,type CommunityStanding} from '../lib/community-results-api';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {C} from '../lib/theme';

const PODIUM=[tc('#FFD166'),tc('#C9D6DF'),tc('#E0A270')];
const demo:CommunityStanding[]=[
 {position:1,username:'marco',fullName:'Marco',games:6,wins:5,draws:0,losses:1,points:15,goals:9,assists:4},
 {position:2,username:'rui',fullName:'Rui',games:6,wins:4,draws:1,losses:1,points:13,goals:5,assists:6},
 {position:3,username:'tiago',fullName:'Tiago',games:6,wins:4,draws:0,losses:2,points:12,goals:7,assists:3},
];

/** B «Desportiva»: the top three of the community table as a podium, and where the player stands. Hidden without a table. */
export function CommunityPodium({communityId,token,username}:{communityId:number;token:string|null;username:string|null}){
 const router=useRouter();
 const [rows,setRows]=useState<CommunityStanding[]|null>(null);
 useEffect(()=>{
  let alive=true;
  if(DEMO_MODE){setRows(demo);return;}
  if(!token){setRows(null);return;}
  void communityResultsOverview(communityId,token).then(o=>{
   if(!alive)return;
   setRows(o.settings&&o.settings.rankingsEnabled===false?null:(o.standings||[]).filter(r=>r.games>0));
  }).catch(()=>{if(alive)setRows(null);});
  return ()=>{alive=false;};
 },[communityId,token]);
 if(!rows||rows.length<3)return null;
 const top=[rows[1]!,rows[0]!,rows[2]!];
 const mine=username?rows.find(r=>r.username?.toLowerCase()===username.toLowerCase()):undefined;
 const above=mine?rows.find(r=>r.position===mine.position-1):undefined;
 return <Pressable accessibilityRole="button" accessibilityLabel={t('Ver classificação')}
  onPress={()=>router.push({pathname:'/communities/[id]/results',params:{id:String(communityId)}})} style={styles.wrap}>
  <View style={styles.podium}>
   {top.map((r,i)=>{const place=i===1?1:i===0?2:3;const color=PODIUM[place-1]!;const photo=resolveJynloMedia(r.profilePicUrl);
    return <View key={r.username||place} style={styles.col}>
     <View style={[styles.avatar,place===1&&styles.avatarFirst,{borderColor:color}]}>
      {photo?<Image source={{uri:photo}} style={styles.photo}/>:<Text style={styles.initial}>{(r.fullName||r.username||'?').charAt(0).toUpperCase()}</Text>}
     </View>
     <Text style={styles.name} numberOfLines={1}>{r.fullName||r.username}</Text>
     <View style={[styles.step,{height:place===1?96:place===2?72:56,borderTopColor:color,backgroundColor:color+'26'}]}>
      <Text maxFontSizeMultiplier={1.2} style={[styles.place,{color}]}>{place}</Text>
      <Text style={styles.pts}>{t('{a} pts',{a:r.points})}</Text>
     </View>
    </View>;})}
  </View>
  {mine?<View style={styles.me}>
   <Text style={styles.meTitle}>{t('Estás em {p}.º',{p:mine.position})}</Text>
   <Text style={styles.meSub} numberOfLines={1}>{above?(above.points-mine.points<=0?t('Empatado com {v} em pontos',{v:above.fullName||above.username||''}):t('A {n} pontos de {v}',{n:above.points-mine.points,v:above.fullName||above.username||''})):t('Lideras a tabela')}</Text>
  </View>:null}
 </Pressable>;
}

const styles=StyleSheet.create({
 wrap:{backgroundColor:tc('#0F4F52'),borderRadius:22,padding:16,gap:12},
 podium:{flexDirection:'row',alignItems:'flex-end',justifyContent:'center',gap:10},
 col:{flex:1,alignItems:'center',gap:6,minWidth:0},
 avatar:{width:40,height:40,borderRadius:20,borderWidth:2,backgroundColor:tc('#123F4B'),alignItems:'center',justifyContent:'center',overflow:'hidden'},
 avatarFirst:{width:48,height:48,borderRadius:24},
 photo:{width:'100%',height:'100%'},initial:{color:C.white,fontWeight:'800',fontSize:16},
 name:{color:C.white,fontSize:13,fontWeight:'700',maxWidth:'100%'},
 step:{width:'100%',borderTopWidth:3,borderTopLeftRadius:12,borderTopRightRadius:12,alignItems:'center',justifyContent:'center'},
 place:{fontSize:26,fontWeight:'800',lineHeight:30},pts:{color:tc('#D4F6F2'),fontSize:12,fontWeight:'600'},
 me:{backgroundColor:tc('rgba(0,0,0,0.18)'),borderRadius:14,paddingHorizontal:12,paddingVertical:10,gap:2},
 meTitle:{color:C.white,fontSize:15,fontWeight:'800'},meSub:{color:tc('#FFB547'),fontSize:12,fontWeight:'700'},
});
