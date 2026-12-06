import {tc} from '../../../src/lib/theme-mode';
import React,{useCallback,useMemo,useState} from 'react';
import {ActivityIndicator,Image,Pressable,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams} from 'expo-router';
import {t} from '../../../src/lib/i18n';
import {C} from '../../../src/lib/theme';
import {useAuth} from '../../../src/lib/auth';
import {Button,Message,Page} from '../../../src/components/UI';
import {inviteToSession,sessionOneLink} from '../../../src/lib/api';
import {directConversationPeers} from '../../../src/lib/chat-api';
import {conversationMembers,type ConversationMember} from '../../../src/lib/direct-call-api';
import {sessionShareUrl} from '../../../src/lib/share-links.cjs';

type Person={username:string;name:string;photo:string|null;from:'community'|'chat'};

/** «+N» on the game: who to bring in. People you talk to and your community, one tap each, plus the link. */
export default function SessionInviteScreen(){
 const params=useLocalSearchParams<{id:string;communityId?:string;free?:string;owner?:string}>();
 const id=typeof params.id==='string'&&/^[1-9]\d*$/.test(params.id)?Number(params.id):NaN;
 const communityId=typeof params.communityId==='string'&&/^[1-9]\d*$/.test(params.communityId)?params.communityId:'';
 const free=Number(params.free)||0;
 // Only the organiser can send invitations in Jynlo; players who are going can share the link.
 const owner=params.owner==='1';
 const auth=useAuth();
 const [people,setPeople]=useState<Person[]>([]),[loading,setLoading]=useState(true);
 const [sent,setSent]=useState<Record<string,'busy'|'ok'|string>>({});
 const [query,setQuery]=useState(''),[error,setError]=useState('');
 useFocusEffect(useCallback(()=>{
  const token=auth.token;if(!token||!owner||!Number.isSafeInteger(id)){setLoading(false);return;}
  let live=true;setLoading(true);
  void Promise.all([
   conversationMembers('session',String(id),token).catch(()=>({total:0,members:[] as ConversationMember[]})),
   communityId?conversationMembers('community',communityId,token).catch(()=>({total:0,members:[] as ConversationMember[]})):Promise.resolve({total:0,members:[] as ConversationMember[]}),
   directConversationPeers(token).catch(()=>[] as string[]),
  ]).then(([going,community,peers])=>{
   if(!live)return;
   const skip=new Set([...(going.members.map(m=>(m.username||'').toLowerCase())),(auth.username||'').toLowerCase()]);
   const out=new Map<string,Person>();
   for(const m of community.members){const u=m.username;if(!u||m.guest||skip.has(u.toLowerCase()))continue;
    out.set(u.toLowerCase(),{username:u,name:m.fullName||u,photo:m.profilePicUrl,from:'community'});}
   for(const u of peers){if(!u||skip.has(u.toLowerCase())||out.has(u.toLowerCase()))continue;
    out.set(u.toLowerCase(),{username:u,name:u,photo:null,from:'chat'});}
   setPeople([...out.values()]);
  }).finally(()=>{if(live)setLoading(false);});
  return ()=>{live=false;};
 },[auth.token,auth.username,id,communityId,owner]));
 const shown=useMemo(()=>{const q=query.trim().toLowerCase().replace(/^@/,'');
  return q?people.filter(p=>p.username.toLowerCase().includes(q)||p.name.toLowerCase().includes(q)):people;},[people,query]);
 const invite=(username:string)=>{
  const token=auth.token;if(!token||sent[username]==='busy'||sent[username]==='ok')return;
  setSent(v=>({...v,[username]:'busy'}));setError('');
  inviteToSession(id,username,token,auth.username||undefined)
   .then(()=>setSent(v=>({...v,[username]:'ok'})))
   .catch(e=>{setSent(v=>{const n={...v};delete n[username];return n;});setError(e instanceof Error?e.message:t('Não foi possível enviar o convite.'));});
 };
 const typed=query.trim().replace(/^@/,'');
 const typedIsNew=!!typed&&/^[A-Za-z0-9._-]{2,40}$/.test(typed)&&!people.some(p=>p.username.toLowerCase()===typed.toLowerCase());
 const shareLink=()=>{void (async()=>{
  const url=owner&&auth.token?await sessionOneLink(id,auth.token):sessionShareUrl(id);
  await Share.share({message:url});})().catch(()=>setError(t('Não foi possível abrir a partilha. Tenta novamente.')));};
 if(!Number.isSafeInteger(id))return <Page><Message tone="error">{t('Jogo inválido.')}</Message></Page>;
 return <Page>
  {free>0?<Text maxFontSizeMultiplier={1.2} style={styles.big}>{t('Faltam {n}',{n:String(free)})}</Text>:null}
  <Text style={styles.sub}>{owner?t('Toca em «Convidar» e a pessoa recebe o convite na Jynlo.'):t('Partilha a ligação do jogo com quem queres trazer.')}</Text>
  <Button title={t('Partilhar ligação do jogo')+' ↗'} onPress={shareLink}/>
  {owner?<>
  <TextInput style={styles.search} value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false}
   placeholder={t('Procurar ou escrever @utilizador')} placeholderTextColor={C.muted} accessibilityLabel={t('Procurar jogadores')}/>
  {error?<Message tone="error">{error}</Message>:null}
  {typedIsNew?row({username:typed,name:'@'+typed,photo:null,from:'chat'}):null}
  {loading?<ActivityIndicator color={C.mint} style={{marginTop:20}}/>:!shown.length&&!typedIsNew?
   <Text style={styles.sub}>{t('Ainda não há sugestões. Escreve o nome de utilizador de quem queres convidar.')}</Text>:null}
  {communityId&&shown.some(p=>p.from==='community')?<Text style={styles.group}>{t('Da comunidade')}</Text>:null}
  {shown.filter(p=>p.from==='community').map(row)}
  {shown.some(p=>p.from==='chat')?<Text style={styles.group}>{t('Com quem falas')}</Text>:null}
  {shown.filter(p=>p.from==='chat').map(row)}
  </>:null}
 </Page>;
 function row(p:Person){const state=sent[p.username];
  return <View key={p.from+p.username} style={styles.row}>
   <View style={styles.avatar}>{p.photo?<Image source={{uri:p.photo}} style={styles.photo}/>:<Text style={styles.initial}>{p.name.replace('@','').charAt(0).toUpperCase()}</Text>}</View>
   <View style={{flex:1}}><Text style={styles.name} numberOfLines={1}>{p.name}</Text>
    {p.name!==p.username&&p.name!=='@'+p.username?<Text style={styles.user} numberOfLines={1}>@{p.username}</Text>:null}</View>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Convidar @{u}',{u:p.username})} disabled={!!state} onPress={()=>invite(p.username)}
    style={[styles.btn,state==='ok'&&styles.btnDone]}>
    {state==='busy'?<ActivityIndicator color={tc('#06231F')}/>:<Text style={[styles.btnText,state==='ok'&&styles.btnDoneText]}>{state==='ok'?'✓ '+t('Convidado'):t('Convidar')}</Text>}
   </Pressable>
  </View>;}
}
const styles=StyleSheet.create({
 big:{color:tc('#FFB547'),fontSize:30,fontWeight:'900'},
 sub:{color:C.muted,fontSize:15,lineHeight:21},
 search:{minHeight:48,borderRadius:14,paddingHorizontal:14,color:C.white,fontSize:16,backgroundColor:C.surface2},
 group:{color:C.white,fontSize:16,fontWeight:'800',marginTop:8},
 row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:56},
 avatar:{width:44,height:44,borderRadius:22,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 photo:{width:44,height:44},initial:{color:C.white,fontSize:17,fontWeight:'800'},
 name:{color:C.white,fontSize:16,fontWeight:'700'},user:{color:C.muted,fontSize:13},
 btn:{minHeight:38,minWidth:96,paddingHorizontal:14,borderRadius:19,backgroundColor:C.mint,alignItems:'center',justifyContent:'center'},
 btnText:{color:tc('#06231F'),fontSize:14,fontWeight:'800'},
 btnDone:{backgroundColor:C.surface2},btnDoneText:{color:C.mint},
});
