import {tc} from '../lib/theme-mode';
import {offerPushAfter} from '../lib/push-context-ask';
import React,{useCallback,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {currentLocale,t} from '../lib/i18n';
import {C} from '../lib/theme';
import {useAuth} from '../lib/auth';
import {answerSessionInvite,pendingSessionInvites} from '../lib/api';
import {myCommunityInvites,respondCommunityInvite} from '../lib/community-api';
import {confirmedSessionJoin} from '../lib/session-join-receipt.cjs';
import {sportName} from '../lib/sport-names.cjs';
import {JynloIcon} from './JynloIcon';
import type {CommunityInvite,PendingSessionInvite} from '../lib/types';

type Row={key:string;kind:'game';invite:PendingSessionInvite}|{key:string;kind:'community';invite:CommunityInvite};

// Hidden with × for this app session; they come back next time until answered (like the web card).
const hiddenKeys=new Set<string>();

/**
 * "Convites para ti" at the top of the feed: game and community invites stay here,
 * with Aceitar / Recusar, until the person answers (or the game has passed).
 */
/** gamesOnly: the «Convites e pedidos» screen, which lists community invites and follow requests itself. */
export function InvitesForYouCard({gamesOnly=false}:{gamesOnly?:boolean}={}){
 const auth=useAuth();
 const router=useRouter();
 const [rows,setRows]=useState<Row[]>([]);
 const [busy,setBusy]=useState<string|null>(null);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const generation=useRef(0);
 const lock=useRef(false);
 useFocusEffect(useCallback(()=>{
  const run=++generation.current;
  if(!auth.token||!auth.username){setRows([]);return;}
  const token=auth.token,username=auth.username;
  void Promise.allSettled([pendingSessionInvites(token,username),gamesOnly?Promise.resolve([] as CommunityInvite[]):myCommunityInvites(token,username)]).then(([games,communities])=>{
   if(run!==generation.current)return;
   const next:Row[]=[
    ...(games.status==='fulfilled'&&Array.isArray(games.value)?games.value:[]).map(invite=>({key:'g'+invite.id,kind:'game' as const,invite})),
    ...(communities.status==='fulfilled'&&Array.isArray(communities.value)?communities.value:[]).map(invite=>({key:'c'+invite.id,kind:'community' as const,invite})),
   ].filter(r=>gamesOnly||!hiddenKeys.has(r.key));
   setRows(next);
  });
  return()=>{generation.current++;};
 },[auth.token,auth.username,gamesOnly]));
 if(!auth.token||(rows.length===0&&!notice))return null;
 async function answer(row:Row,accept:boolean){
  if(!auth.token||!auth.username||lock.current)return;
  lock.current=true;setBusy(row.key);setError('');setNotice('');
  try{
   if(row.kind==='game'){
    const response=await answerSessionInvite(row.invite.sessionId,row.invite.id,accept,auth.token,auth.username);
    if(accept&&!confirmedSessionJoin(response))throw Error('unconfirmed');
    if(accept)void offerPushAfter('invite',auth.username,auth.token);
    setNotice(accept?t('Convite aceite. Estás no jogo!'):t('Convite recusado.'));
   }else{
    await respondCommunityInvite(row.invite.id,accept?'accept':'reject',auth.token,auth.username);
    setNotice(accept?t('Entraste na comunidade {c}.',{c:row.invite.communityName}):t('Convite recusado.'));
   }
   setRows(list=>list.filter(r=>r.key!==row.key));
  }catch{setError(t('Não foi possível responder ao convite. Tenta novamente.'));}
  finally{lock.current=false;setBusy(null);}
 }
 function hide(row:Row){hiddenKeys.add(row.key);setRows(list=>list.filter(r=>r.key!==row.key));}
 const when=(date?:string|null)=>date?new Date(date).toLocaleString(currentLocale(),{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
 return <View style={styles.box} testID="invites-for-you">
  {rows.length?<Text maxFontSizeMultiplier={1.3} style={styles.title}>{gamesOnly?t('Convites para jogos'):t('Convites para ti')}</Text>:null}
  {notice?<Text style={styles.notice} accessibilityRole="alert">{notice}</Text>:null}
  {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
  {(gamesOnly?rows:rows.slice(0,5)).map(row=>{
   const game=row.kind==='game';
   const title=game?`${sportName(row.invite.sport)||t('Jogo')} · ${row.invite.city||t('Local a confirmar')}`:row.invite.communityName;
   const sub=game?t('Convidado por @{a}',{a:row.invite.inviterUsername})+(row.invite.gameDate?' · '+when(row.invite.gameDate):'')
    :t('Convite para a comunidade · @{a}',{a:row.invite.invitedByUsername});
   const open=()=>game?router.push({pathname:'/sessions/[id]',params:{id:String(row.invite.sessionId)}})
    :router.push('/communities/invites');
   return <View key={row.key} style={styles.row}>
    <Pressable accessibilityRole="button" accessibilityLabel={game?t('Ver detalhes do jogo'):t('Ver convite')} onPress={open} style={styles.who}>
     <View style={styles.icon}><JynloIcon name={game?'calendar':'community'} size={20} color={C.mint}/></View>
     <View style={{flex:1,minWidth:0}}>
      <Text maxFontSizeMultiplier={1.3} style={styles.rowTitle} numberOfLines={1}>{title}</Text>
      <Text maxFontSizeMultiplier={1.3} style={styles.sub} numberOfLines={2}>{sub}</Text>
     </View>
    </Pressable>
    <View style={styles.actions}>
     <Pressable testID="invite-accept" accessibilityRole="button" accessibilityLabel={t('Aceitar')} disabled={busy!==null}
      onPress={()=>{void answer(row,true);}} style={[styles.pill,styles.pillOn]}>
      <Text maxFontSizeMultiplier={1.3} style={styles.pillOnText}>{busy===row.key?'…':t('Aceitar')}</Text></Pressable>
     <Pressable testID="invite-decline" accessibilityRole="button" accessibilityLabel={t('Recusar')} disabled={busy!==null}
      onPress={()=>{void answer(row,false);}} style={styles.pill}>
      <Text maxFontSizeMultiplier={1.3} style={styles.pillText}>{t('Recusar')}</Text></Pressable>
     {gamesOnly?null:<Pressable accessibilityRole="button" accessibilityLabel={t('Esconder este convite')} hitSlop={8} onPress={()=>hide(row)} style={styles.hide}>
      <Text maxFontSizeMultiplier={1.2} style={styles.hideText}>×</Text></Pressable>}
    </View>
   </View>;
  })}
  {!gamesOnly&&rows.length>5?<Pressable accessibilityRole="button" onPress={()=>router.push('/communities/invites')}>
   <Text style={styles.more}>{t('Ver todos os convites ({n})',{n:rows.length})}</Text></Pressable>:null}
 </View>;
}

const styles=StyleSheet.create({
 box:{marginTop:14,gap:10,padding:14,borderRadius:18,borderWidth:1,borderColor:tc('rgba(56,224,192,.45)'),backgroundColor:tc('rgba(56,224,192,.07)')},
 title:{color:C.white,fontSize:16,fontWeight:'900'},
 notice:{color:C.mint,fontWeight:'700'},
 error:{color:tc('#FFB8B8')},
 row:{gap:8},
 who:{flexDirection:'row',alignItems:'center',gap:12},
 icon:{width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(56,224,192,.16)')},
 rowTitle:{color:C.white,fontWeight:'900'},
 sub:{color:C.muted,fontSize:12},
 actions:{flexDirection:'row',alignItems:'center',gap:8,paddingLeft:50},
 pill:{minHeight:34,paddingHorizontal:14,borderRadius:17,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.border},
 pillOn:{backgroundColor:C.mint,borderColor:C.mint},
 pillOnText:{color:tc('#07211C'),fontWeight:'900'},
 pillText:{color:C.white,fontWeight:'800'},
 hide:{marginLeft:'auto',paddingHorizontal:6},
 hideText:{color:C.muted,fontSize:22,lineHeight:24},
 more:{color:C.mint,fontWeight:'800'},
});
