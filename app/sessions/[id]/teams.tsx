import React,{useEffect,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {currentLocale,t} from '../../../src/lib/i18n';
import {C} from '../../../src/lib/theme';
import {Button,Loader,Message,Page} from '../../../src/components/UI';
import {request} from '../../../src/lib/api';
import {resolveJynloMedia} from '../../../src/lib/social-feed-api';
import {sportName} from '../../../src/lib/sport-names.cjs';

type Player={name:string;hasAccount:boolean;username?:string|null;photoUrl?:string|null};
type TeamsPage={sessionId:number;sport:string|null;gameDate:string|null;venueName:string|null;city:string|null;
 communityName:string|null;teamA:Player[];teamB:Player[]};

/** /equipas/:id?t=… opened from the organiser's WhatsApp message: the two teams, in the app (same as the web page). */
export default function SharedTeamsScreen(){
 const params=useLocalSearchParams<{id:string;t?:string}>();
 const router=useRouter();
 const id=typeof params.id==='string'&&/^[1-9]\d*$/.test(params.id)?Number(params.id):NaN;
 const token=typeof params.t==='string'&&/^[A-Za-z0-9_-]{20,64}$/.test(params.t)?params.t:'';
 const [page,setPage]=useState<TeamsPage|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{
  if(!Number.isSafeInteger(id)||!token){setLoading(false);return;}
  let alive=true;
  request<TeamsPage>(`/api/public/sessions/${id}/teams?t=${encodeURIComponent(token)}`)
   .then(p=>{if(alive)setPage(p);}).catch(()=>{if(alive)setPage(null);}).finally(()=>{if(alive)setLoading(false);});
  return()=>{alive=false;};
 },[id,token]);
 const when=(iso:string|null)=>{if(!iso)return '';try{return new Date(iso).toLocaleString(currentLocale(),{weekday:'long',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}catch{return '';}};
 const team=(label:string,players:Player[],b:boolean)=><View style={[styles.team,b&&styles.teamB]}>
  <View style={styles.teamTop}><Text maxFontSizeMultiplier={1.2} style={[styles.letter,b&&styles.letterB]}>{label}</Text>
   <Text style={styles.count}>{players.length===1?t('1 jogador'):t('{n} jogadores',{n:players.length})}</Text></View>
  {players.map((p,i)=>{const photo=resolveJynloMedia(p.photoUrl);return <Pressable key={i} style={styles.player} disabled={!p.username}
   accessibilityRole={p.username?'link':undefined} accessibilityLabel={p.name+(p.hasAccount?'':' · '+t('Sem conta'))}
   onPress={()=>p.username&&router.push({pathname:'/social/[username]',params:{username:p.username}})}>
   <View style={styles.avatar}>{photo?<Image source={{uri:photo}} style={styles.avatarPhoto}/>:<Text style={styles.avatarLetter}>{p.name.slice(0,1).toUpperCase()||'J'}</Text>}</View>
   <Text numberOfLines={1} style={styles.name}>{p.name}</Text></Pressable>;})}
 </View>;
 return <Page>
  {loading?<Loader/>:!page?<>
   <Text style={styles.title}>{t('Equipas indisponíveis')}</Text>
   <Message>{t('O link já não é válido ou as equipas ainda não foram confirmadas.')}</Message>
  </>:<>
   <Text style={styles.title}>{t('Equipas')} · {sportName(page.sport||'')||t('Jogo')}</Text>
   <Text style={styles.meta}>{[when(page.gameDate),page.venueName||page.city,page.communityName].filter(Boolean).join(' · ')}</Text>
   <View style={styles.versus}>{team('A',page.teamA,false)}{team('B',page.teamB,true)}</View>
   <Button secondary title={t('Ver o jogo')} onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(page.sessionId)}})}/>
  </>}
 </Page>;
}

const styles=StyleSheet.create({
 title:{color:C.white,fontSize:24,fontWeight:'900'},
 meta:{color:C.muted,marginBottom:6},
 versus:{gap:12},
 team:{borderRadius:16,padding:14,gap:10,backgroundColor:C.surface,borderTopWidth:4,borderTopColor:C.mint},
 teamB:{borderTopColor:'#F5A524'},
 teamTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 letter:{color:C.mint,fontSize:26,fontWeight:'900'},
 letterB:{color:'#F5A524'},
 count:{color:C.muted,fontWeight:'700'},
 player:{flexDirection:'row',alignItems:'center',gap:10},
 avatar:{width:40,height:40,borderRadius:20,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 avatarPhoto:{width:40,height:40},
 avatarLetter:{color:C.mint,fontWeight:'900'},
 name:{color:C.white,fontWeight:'700',flex:1},
});
