import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {t} from '../../../src/lib/i18n';
import {useAuth} from '../../../src/lib/auth';
import {C} from '../../../src/lib/theme';
import {tc} from '../../../src/lib/theme-mode';
import {Loader,Message,Page} from '../../../src/components/UI';
import {profileGames,setShowMyGames,type ProfileGameRow,type ProfileGames} from '../../../src/lib/profile-games-api';
import {displayDate} from '../../../src/lib/portugal-display.cjs';

const two=(n:number)=>String(n).padStart(2,'0');
function when(iso:string|null,withTime:boolean){
 if(!iso)return '';
 const d=displayDate(new Date(iso));if(!Number.isFinite(d.getTime()))return '';
 const day=`${two(d.getDate())}/${two(d.getMonth()+1)}/${d.getFullYear()}`;
 return withTime?`${day} · ${two(d.getHours())}:${two(d.getMinutes())}`:day;
}
const resultLabel=(g:ProfileGameRow)=>g.result==='WIN'?t('Vitória'):g.result==='LOSS'?t('Derrota'):g.result==='DRAW'?t('Empate'):'';

/** «Jogos» on a profile (same as the website): upcoming and played games; a game opens its summary with teams and result. */
export default function ProfileGamesScreen(){
 const params=useLocalSearchParams<{username:string}>();
 const username=typeof params.username==='string'?params.username:'';
 const auth=useAuth();
 const [data,setData]=useState<ProfileGames|null>(null);
 const [error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 useEffect(()=>{
  let alive=true;
  if(!auth.token||!username)return;
  profileGames(username,auth.token).then(d=>{if(alive)setData(d);}).catch(()=>{if(alive)setError(t('Não foi possível carregar os jogos.'));});
  return()=>{alive=false;};
 },[username,auth.token]);
 async function toggle(show:boolean){
  if(!auth.token||!data||saving)return;
  setSaving(true);
  try{const r=await setShowMyGames(show,auth.token);setData(d=>d?{...d,showGames:r.show}:d);}
  catch{setError(t('Não foi possível guardar. Tenta outra vez.'));}
  finally{setSaving(false);}
 }
 const row=(g:ProfileGameRow,upcoming:boolean)=><Pressable key={g.sessionId} accessibilityRole="button"
  onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(g.sessionId)}})} style={({pressed})=>[styles.row,pressed&&{opacity:.75}]}>
  <Text style={styles.title} numberOfLines={1}>{g.sport||t('Jogo')}{g.place?` · ${g.place}`:''}</Text>
  <Text style={styles.muted}>{when(g.gameDate,upcoming)}</Text>
  {!upcoming&&g.scoreA!==null&&g.scoreB!==null?<Text style={[styles.score,g.result==='WIN'&&styles.win,g.result==='LOSS'&&styles.loss]}>
   {t('Equipa A')} {g.scoreA}–{g.scoreB} {t('Equipa B')}{resultLabel(g)?` · ${resultLabel(g)}`:''}</Text>
  :!upcoming&&resultLabel(g)?<Text style={[styles.score,g.result==='WIN'&&styles.win,g.result==='LOSS'&&styles.loss]}>{resultLabel(g)}</Text>:null}
 </Pressable>;
 if(!auth.token)return <Page><Message>{t('Inicia sessão para ver os jogos.')}</Message></Page>;
 return <Page>
  <Text style={styles.h1}>{t('Jogos de @{u}',{u:username})}</Text>
  {data?.own?<View style={styles.switchRow}>
   <Text style={[styles.title,{flex:1}]}>{t('Mostrar os meus jogos no perfil')}</Text>
   <Switch value={data.showGames} disabled={saving} onValueChange={v=>{void toggle(v);}} accessibilityLabel={t('Mostrar os meus jogos no perfil')}/>
  </View>:null}
  {data?.own&&!data.showGames?<Text style={styles.muted}>{t('Só tu vês esta lista.')}</Text>:null}
  {error?<Message tone="error">{error}</Message>:!data?<Loader/>:data.hidden?<Message>{t('Esta pessoa escolheu não mostrar os seus jogos.')}</Message>:<>
   {data.upcoming.length?<><Text style={styles.h2}>{t('Próximos')}</Text>{data.upcoming.map(g=>row(g,true))}</>:null}
   <Text style={styles.h2}>{t('Jogados')}</Text>
   {data.played.length?data.played.map(g=>row(g,false)):<Text style={styles.muted}>{t('Ainda não há jogos jogados.')}</Text>}
  </>}
 </Page>;
}

const styles=StyleSheet.create({
 h1:{color:C.white,fontSize:24,fontWeight:'900',marginBottom:8},
 h2:{color:tc('#7fe3cf'),fontSize:13,fontWeight:'900',letterSpacing:.6,textTransform:'uppercase',marginTop:16,marginBottom:6},
 row:{gap:3,padding:14,borderRadius:14,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,marginBottom:8},
 title:{color:C.white,fontWeight:'800',fontSize:15},
 muted:{color:C.muted,fontSize:14},
 score:{color:C.white,fontWeight:'800',fontSize:14},win:{color:tc('#6ee7b7')},loss:{color:tc('#fca5a5')},
 switchRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48}
});
