import {tc} from '../lib/theme-mode';
import React,{useCallback,useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {MobileTheme} from '../lib/theme';
import {sportName} from '../lib/sport-names.cjs';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {mediaRequestSource} from '../lib/protected-media-source';
import {mvpCardMode,chosenName,type MvpCandidate,type MvpVote} from '../lib/mvp-vote-core.cjs';
import {pendingMvpVote,sessionMvp,skipMvp,voteMvp} from '../lib/mvp-vote-api';

const colors=MobileTheme.colors;

/**
 * Optional «Quem foi o MVP?» after a game, offered like a tip: pick a player or «Agora não».
 * Without sessionId (Início) it shows the latest game waiting for this player's answer and hides once answered.
 * With sessionId (game screen) it also shows my vote («Mudar voto») and the MVP after the vote closes.
 */
export function MvpVoteCard({token,sessionId=null}:{token:string|null|undefined;sessionId?:number|null}){
 const router=useRouter();
 const feed=sessionId==null;
 const [vote,setVote]=useState<MvpVote|null>(null);
 const [busy,setBusy]=useState(false);
 const [changing,setChanging]=useState(false);
 const [thanked,setThanked]=useState(false);
 const [error,setError]=useState('');
 useFocusEffect(useCallback(()=>{
  let alive=true;
  if(!token){setVote(null);return;}
  setThanked(false);setChanging(false);setError('');
  (feed?pendingMvpVote(token):sessionMvp(sessionId as number,token))
   .then(v=>{if(alive)setVote(v);}).catch(()=>{if(alive)setVote(null);});
  return ()=>{alive=false;};
 },[token,sessionId,feed]));
 const send=async(action:'vote'|'skip',c?:MvpCandidate)=>{
  if(!token||!vote||busy)return;
  setBusy(true);setError('');
  try{
   const next=action==='vote'?await voteMvp(vote.sessionId,c!.username,token):await skipMvp(vote.sessionId,token);
   setChanging(false);
   if(feed){if(action==='vote'){setThanked(true);setVote(next);}else setVote(null);}
   else setVote(next);
  }catch{setError(t('Não foi possível guardar. Tenta outra vez.'));}
  finally{setBusy(false);}
 };
 const mode=mvpCardMode(vote,{feed,changing,thanked});
 if(mode==='hidden'||!vote)return null;
 if(mode==='thanks')return <View style={[styles.card,styles.row]} accessibilityRole="text"><Text style={styles.body}>{t('Obrigado! O MVP aparece quando a votação fechar.')}</Text></View>;
 if(mode==='answered')return <View style={[styles.card,styles.row]}>
  <Text style={[styles.body,{flex:1}]}>{vote.myChoice?t('Votaste em {v} para MVP. O resultado aparece quando a votação fechar.',{v:chosenName(vote)}):t('Não votaste no MVP deste jogo.')}</Text>
  <Pressable accessibilityRole="button" onPress={()=>setChanging(true)} hitSlop={8}><Text style={styles.link}>{vote.myChoice?t('Mudar voto'):t('Votar agora')}</Text></Pressable>
 </View>;
 if(mode==='result'){
  const names=vote.winners.map(w=>w.name).join(', ');
  return <View style={[styles.card,styles.row]} accessibilityRole="text">
   <Text style={styles.kicker}>MVP</Text>
   <Text style={[styles.winner,{flex:1}]} numberOfLines={2}>{vote.winners.length===1?names:t('Empate entre {v}',{v:names})}</Text>
   <Text style={styles.muted}>{vote.votes===1?t('1 voto'):t('{n} votos',{n:vote.votes??0})}</Text>
  </View>;
 }
 return <View style={styles.card} accessibilityLabel={t('Quem foi o MVP?')}>
  <Text style={styles.kicker}>{t('MVP · opcional')}</Text>
  <Text style={styles.title}>{t('Quem foi o MVP?')}</Text>
  {feed&&vote.sport?<Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(vote.sessionId)}})}>
   <Text style={styles.game}>{sportName(vote.sport)}</Text></Pressable>:null}
  <Text style={styles.muted}>{t('Escolhe quem se destacou. O resultado aparece quando a votação fechar.')}</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.players}>
   {vote.candidates.map(c=>{const picked=vote.myChoice===c.username;return <Pressable key={c.username} accessibilityRole="button"
     accessibilityLabel={t('Votar em {v} para MVP',{v:c.name})} accessibilityState={{selected:picked,disabled:busy}} disabled={busy}
     onPress={()=>void send('vote',c)} style={({pressed})=>[styles.player,picked&&styles.playerPicked,pressed&&{opacity:0.8}]}>
     <Avatar candidate={c} token={token}/>
     <Text style={styles.playerName} numberOfLines={1}>{c.name}</Text>
    </Pressable>;})}
  </ScrollView>
  <View style={styles.actions}>
   <Pressable accessibilityRole="button" disabled={busy} hitSlop={8}
    onPress={()=>vote.answered?setChanging(false):void send('skip')}>
    <Text style={styles.later}>{vote.answered?t('Cancelar'):t('Agora não')}</Text>
   </Pressable>
  </View>
  {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
 </View>;
}

function Avatar({candidate,token}:{candidate:MvpCandidate;token:string|null|undefined}){
 const [failed,setFailed]=useState(false);
 const src=resolveJynloMedia(candidate.profilePicUrl);
 if(src&&!failed)return <Image source={mediaRequestSource(src,token)} onError={()=>setFailed(true)} style={styles.avatar}/>;
 return <View style={[styles.avatar,styles.initial]}><Text style={styles.initialText}>{(candidate.name||candidate.username||'?').trim().charAt(0).toUpperCase()}</Text></View>;
}

const styles=StyleSheet.create({
 card:{backgroundColor:colors.surface,borderRadius:18,padding:16,gap:8},
 row:{flexDirection:'row',alignItems:'center',gap:12},
 kicker:{color:colors.accent,fontSize:11,fontWeight:'800',letterSpacing:1.2,textTransform:'uppercase'},
 title:{color:colors.text,fontSize:18,fontWeight:'800'},
 game:{color:tc('#FFB547'),fontSize:13,fontWeight:'700'},
 body:{color:colors.text,fontSize:14},
 muted:{color:colors.muted,fontSize:13},
 winner:{color:colors.text,fontSize:16,fontWeight:'800'},
 link:{color:colors.accent,fontSize:14,fontWeight:'800'},
 players:{gap:10,paddingVertical:4},
 player:{width:84,alignItems:'center',gap:6,paddingVertical:10,paddingHorizontal:6,borderRadius:14,borderWidth:1,borderColor:tc('#1C4552'),backgroundColor:tc('#0A2A35')},
 playerPicked:{borderColor:colors.accent,backgroundColor:tc('#11404E')},
 avatar:{width:48,height:48,borderRadius:24},
 initial:{backgroundColor:tc('#1C4552'),alignItems:'center',justifyContent:'center'},
 initialText:{color:colors.text,fontSize:18,fontWeight:'800'},
 playerName:{color:colors.text,fontSize:12,fontWeight:'700',maxWidth:'100%'},
 actions:{flexDirection:'row',justifyContent:'flex-end'},
 later:{color:colors.muted,fontSize:14,fontWeight:'700',paddingVertical:6},
 error:{color:tc('#FF8A80'),fontSize:13},
});
