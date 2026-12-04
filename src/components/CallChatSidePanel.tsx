import {ChatMentionText} from './ChatMentions';
import {Glyph} from './Glyph';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {KeyboardFrame} from './KeyboardFrame';
import {t} from '../lib/i18n';
import {ActivityIndicator,AppState,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import {C} from '../lib/theme';
import {directChatHistory,sendDirectChat,type DirectChatEntry} from '../lib/chat-api';
import {ApiError} from '../lib/api';
import {confirmedDirectChatSend} from '../lib/chat-send-receipt.cjs';
import {uncertainChatSend} from '../lib/chat-send-uncertainty.cjs';
import {observeDirectChat} from '../lib/direct-chat-realtime';
import SecureChatAttachment from './SecureChatAttachment';
import {chatAttachmentList,appendChatMediaSelection} from '../lib/chat-attachments-core.cjs';
import {sendDirectPhoto} from '../lib/direct-photo-attachment';
import {sendChatPhotoAlbum} from '../lib/chat-photo-album';
import {validateChatPhoto} from '../lib/chat-photo-validation';

/** This panel shares the authenticated DM history and never creates a parallel
 * call-only conversation. The video room remains mounted while it is shown.
 */
export default function CallChatSidePanel({peer,self,token,visible,wide,typing=false}:{
 peer:string;self:string;token:string;visible:boolean;wide:boolean;typing?:boolean
}){
 const [messages,setMessages]=useState<DirectChatEntry[]>([]);
 const [draft,setDraft]=useState(''),[sending,setSending]=useState(false);
 const [uncertainSend,setUncertainSend]=useState<{identity:string;body:string}|null>(null);
 const uncertainSendRef=useRef<{identity:string;body:string}|null>(null);
 const pendingSend=useRef<{identity:string;request:number}|null>(null),sendEpoch=useRef(0);
 const [loading,setLoading]=useState(false),[error,setError]=useState('');
 const [syncWarning,setSyncWarning]=useState(''),[accessRevoked,setAccessRevoked]=useState(false);
 const identity=peer+'|'+self+'|'+token;
 const generation=useRef(0),owner=useRef(''),busy=useRef(false),queued=useRef(false),sendLock=useRef(false);
 // Preserve an acknowledged POST only until the server GET includes it (or 45s).
 const recentlyConfirmed=useRef(new Map<number,{message:DirectChatEntry;at:number}>());
 // Render-time isolation: effects clear state later, but private messages must
 // never appear under a different recipient or authenticated account even once.
 const sameConversation=owner.current===identity;
 const visibleMessages=sameConversation?messages:[];
 const visibleDraft=sameConversation?draft:'';
 const visibleError=sameConversation?error:'';
 const visibleSyncWarning=sameConversation?syncWarning:'';
 const readOwner=useRef('');
 const list=useRef<ScrollViewInstance|null>(null);
 const nearBottom=useRef(true),firstHistoryPositionPending=useRef(true);
 const previousLatestMessageId=useRef(0);
 const [unseenBelow,setUnseenBelow]=useState(false);
 // Only newer IDs count as incoming messages; edits and history refreshes do not.
 useEffect(()=>{
  const latest=messages.reduce((max,message)=>Number.isSafeInteger(message.id)?Math.max(max,message.id):max,0);
  if(latest>previousLatestMessageId.current&&previousLatestMessageId.current>0&&
     !nearBottom.current&&!firstHistoryPositionPending.current)setUnseenBelow(true);
  previousLatestMessageId.current=latest;
 },[messages]);
 const load=useCallback(async(version:number,silent=true)=>{
  if(!visible||!token||!peer||accessRevoked)return;
  if(busy.current){queued.current=true;return;}
  busy.current=true;
  readOwner.current=identity+'|'+version;
  if(!silent)setLoading(true);
  try{
   const rows=await directChatHistory(peer,token);
   if(generation.current!==version||owner.current!==identity)return;
   if(!Array.isArray(rows))throw Error(t('Histórico da conversa inválido.'));
   setMessages(()=>{
    // The API is authoritative for deletes, edits and moderation.
    // Only a newly acknowledged POST may survive a lagging GET.
    const byId=new Map<number,DirectChatEntry>();
    const serverIds=new Set<number>();
    for(const row of rows)if(Number.isSafeInteger(row.id)&&row.id>0){
     byId.set(row.id,row);serverIds.add(row.id);
    }
    const now=Date.now();
    for(const [id,entry] of recentlyConfirmed.current){
     if(serverIds.has(id)||now-entry.at>45_000){recentlyConfirmed.current.delete(id);continue;}
     byId.set(id,entry.message);
    }
    return [...byId.values()].sort((a,b)=>a.id-b.id).slice(-60);
   });
   setSyncWarning('');setAccessRevoked(false);
  }catch(e){
   if(generation.current===version&&owner.current===identity){
    if(e instanceof ApiError&&[401,403,404,410].includes(e.status)){
     setMessages([]);setDraft('');recentlyConfirmed.current.clear();setAccessRevoked(true);
     setError(t('Já não tens acesso ao chat deste contacto.'));
    }else setSyncWarning(t('Sem ligação ao histórico. As mensagens apresentadas podem estar desatualizadas.'));
   }
  }finally{
   if(readOwner.current!==identity+'|'+version)return;
   busy.current=false;readOwner.current='';
   if(generation.current===version&&owner.current===identity){
    setLoading(false);
    if(queued.current){queued.current=false;void load(version,true);}
   }
  }
 },[peer,token,identity,visible,accessRevoked]);
 useEffect(()=>{
  if(owner.current!==identity){
   owner.current=identity;generation.current++;
   setMessages([]);setDraft('');setError('');setSyncWarning('');setAccessRevoked(false);
   recentlyConfirmed.current.clear();readOwner.current='';busy.current=false;
   sendLock.current=false;setSending(false);queued.current=false;
   nearBottom.current=true;firstHistoryPositionPending.current=true;
   previousLatestMessageId.current=0;setUnseenBelow(false);
   uncertainSendRef.current=null;setUncertainSend(null);
  }
  if(!visible){
   // Closing the panel does not cancel an in-flight server POST. Keep the
   // same conversation locked until its result is known, even after reopening.
   sendLock.current=pendingSend.current?.identity===identity;
   setSending(sendLock.current);
   return;
  }
  const version=++generation.current;
  nearBottom.current=true;firstHistoryPositionPending.current=true;
  previousLatestMessageId.current=0;setUnseenBelow(false);
  sendLock.current=pendingSend.current?.identity===identity;
  setSending(sendLock.current);
  let active=true;
  void load(version,false);
  const stop=observeDirectChat({peer,self,token,onInvalidated:()=>{
   if(active&&generation.current===version&&AppState.currentState==='active')void load(version,true);
  }});
  // Socket notifications are hints, and this read-only fallback works offline.
  const timer=setInterval(()=>{
   if(active&&generation.current===version&&AppState.currentState==='active'&&!sendLock.current)
    void load(version,true);
  },12000);
  const resume=AppState.addEventListener('change',state=>{
   if(active&&state==='active'&&generation.current===version)void load(version,true);
  });
  return()=>{active=false;generation.current++;stop();clearInterval(timer);resume.remove();queued.current=false;readOwner.current='';busy.current=false;};
 },[identity,visible,peer,self,token,load]);
 // Same as the website: photos and videos can be sent from the call without leaving it.
 const [attaching,setAttaching]=useState(false);
 async function attach(){
  if(!visible||owner.current!==identity||accessRevoked||attaching||sendLock.current||!token)return;
  const actor=identity,version=generation.current;
  setAttaching(true);setError('');
  try{
   const ImagePicker=await import('expo-image-picker');
   const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.8,exif:false,base64:false,allowsMultipleSelection:true,selectionLimit:4});
   if(picked.canceled||!picked.assets?.length||owner.current!==actor)return;
   for(const asset of picked.assets){if(asset.type==='image')validateChatPhoto(asset);}
   const result=appendChatMediaSelection([],picked.assets);
   if(result.error)throw Error(result.error);
   const items=result.items,first=items[0];
   if(!first)return;
   if(items.length>1||first.type==='video')await sendChatPhotoAlbum({scope:'direct',id:peer},token,items,null,'');
   else await sendDirectPhoto(peer,token,first,null);
   if(owner.current!==actor)return;
   nearBottom.current=true;
   void load(version,true);
  }catch(e){
   if(owner.current===actor)setError(e instanceof Error?e.message:t('Não foi possível enviar o anexo.'));
  }finally{setAttaching(false);}
 }
 async function send(){
  if(!visible||owner.current!==identity||accessRevoked||sendLock.current||pendingSend.current?.identity===identity||!token||!draft.trim())return;
  const body=draft.trim(),actor=owner.current;
  if(uncertainSendRef.current?.identity===identity&&uncertainSendRef.current.body===body)return;
  const request=++sendEpoch.current;
  pendingSend.current={identity,request};
  sendLock.current=true;setSending(true);setError('');
  try{
   const confirmed=await sendDirectChat(peer,body,token);
   if(!confirmedDirectChatSend(confirmed,self,peer,body,null))
    throw Error(t('O servidor não confirmou a mensagem. Consulta o histórico antes de repetir.'));
   if(owner.current!==actor)return;
   if(uncertainSendRef.current?.identity===identity&&uncertainSendRef.current.body===body){
    uncertainSendRef.current=null;setUncertainSend(null);
   }
   recentlyConfirmed.current.set(confirmed.id,{message:confirmed,at:Date.now()});
   setMessages(current=>current.some(m=>m.id===confirmed.id)?current:
    [...current,confirmed].sort((a,b)=>a.id-b.id).slice(-60));
   setDraft(current=>current.trim()===body?'':current);
   void load(generation.current,true);
  }catch(e){
   if(owner.current===actor){
    if(uncertainChatSend(e)){
     const uncertain={identity,body};uncertainSendRef.current=uncertain;setUncertainSend(uncertain);
    }
    setError((e instanceof Error?e.message:t('Não foi possível enviar a mensagem.'))+' '+t('Verifica o histórico antes de repetir.'));
   }
  }finally{
   if(pendingSend.current?.request===request)pendingSend.current=null;
   if(owner.current===actor){sendLock.current=false;setSending(false);}
  }
 }
 if(!visible)return null;
 // On a phone the call page itself follows the keyboard; a second avoiding frame here hid the composer.
 const Frame=wide?KeyboardFrame:View;
 return <Frame
  style={[styles.container,wide?styles.wide:styles.narrow,typing&&!wide&&styles.narrowTyping]} accessibilityLabel={t('Chat da chamada')}>
  {typing&&!wide?null:<View style={styles.header}>
   <View style={styles.avatar}><Text style={styles.avatarLetter}>{peer.slice(0,1).toUpperCase()}</Text></View>
   <View style={{flex:1}}><Text style={styles.title}>{t('Chat da chamada')}</Text>
    <Text style={styles.subtitle}>{t('Conversa privada com @{a} · histórico Jynlo',{a:peer})}</Text></View>
   <View style={styles.liveBadge}><View style={styles.liveDot}/><Text style={styles.liveLabel}>{t('Na chamada')}</Text></View>
  </View>}
  {loading?<ActivityIndicator color={C.mint}/>:null}
  {visibleSyncWarning?<Text style={styles.warning}>{visibleSyncWarning}</Text>:null}
  <ScrollView ref={list} style={[styles.history,typing&&!wide&&styles.historyTyping]} contentContainerStyle={styles.historyContent}
   keyboardShouldPersistTaps="handled" nestedScrollEnabled scrollEventThrottle={100}
   onScroll={event=>{
    if(firstHistoryPositionPending.current)return;
    const {contentOffset,layoutMeasurement,contentSize}=event.nativeEvent;
    nearBottom.current=contentOffset.y+layoutMeasurement.height>=contentSize.height-90;
    if(nearBottom.current)setUnseenBelow(false);
   }}
   onContentSizeChange={()=>{
    if(!visibleMessages.length)return;
    if(firstHistoryPositionPending.current){
     firstHistoryPositionPending.current=false;
     nearBottom.current=true;
     list.current?.scrollToEnd({animated:false});
    }else if(nearBottom.current){
     list.current?.scrollToEnd({animated:false});
    }
   }}>
   {!loading&&visibleMessages.length===0?<Text style={styles.empty}>{t('Ainda não há mensagens nesta conversa.')}</Text>:null}
   {visibleMessages.map(message=>{
    const mine=message.username1.toLowerCase()===self.toLowerCase();
    return <View key={message.id} style={[styles.bubble,mine?styles.mine:styles.theirs]}>
     <Text style={styles.sender}>{mine?t('Tu'):'@'+peer}</Text>
     {message.replyToText?<Text style={styles.reply}>↳ {message.replyToText}</Text>:null}
     {!message.deletedAt&&message.text?<ChatMentionText body={message.text} style={styles.body}/>
      :<Text style={styles.body}>{message.deletedAt?t('Mensagem removida'):
      chatAttachmentList(message).length?'':message.attachmentName||t('Mensagem')}</Text>}
     {!message.deletedAt?chatAttachmentList(message).map(attachment=><SecureChatAttachment key={attachment.index} index={attachment.index}
      scope="direct" conversationId={peer} messageId={message.id} token={token} name={attachment.name} mime={attachment.mime} size={attachment.size}
      autoPreview={attachment.mime?.startsWith('image/')===true}/>):null}
     <Text style={styles.time}>{message.date&&Number.isFinite(Date.parse(message.date))?
      new Date(message.date).toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'}):''}</Text>
    </View>;
   })}
  </ScrollView>
  {sameConversation&&unseenBelow?<Pressable accessibilityRole="button" accessibilityLabel={t('Ir para as mensagens novas da chamada')}
   onPress={()=>{nearBottom.current=true;setUnseenBelow(false);list.current?.scrollToEnd({animated:true});}}
   style={styles.newMessagesAction}>
   <Text style={styles.newMessagesText}>{t('Novas mensagens · Ver mais recentes')}</Text>
  </Pressable>:null}
  {visibleError?<Text accessibilityRole="alert" style={styles.warning}>{visibleError}</Text>:null}
  {sameConversation&&uncertainSend?.identity===identity&&uncertainSend.body===draft.trim()?<View style={styles.retryNotice}>
   <Text accessibilityRole="alert" style={styles.warning}>{t('Este envio não foi confirmado. Consulta o histórico antes de repetir a mensagem.')}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Já confirmei no histórico, permitir novo envio na chamada')}
    onPress={()=>{uncertainSendRef.current=null;setUncertainSend(null);setError('');}}>
    <Text style={styles.retryText}>{t('Já confirmei no histórico · Permitir novo envio')}</Text>
   </Pressable>
  </View>:null}
  <View style={styles.composer}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Anexar fotografia ou vídeo na chamada')}
    disabled={!sameConversation||attaching||sending||accessRevoked} onPress={()=>{void attach();}}
    style={[styles.attach,(!sameConversation||attaching||sending||accessRevoked)&&styles.disabled]}>
    {attaching?<ActivityIndicator color={C.mint} size="small"/>:<Glyph name="attach-outline" size={20} color="#D4F6F2"/>}
   </Pressable>
   <TextInput value={visibleDraft} onChangeText={setDraft} editable={sameConversation&&!sending&&!accessRevoked}
    placeholder={t('Mensagem para o chat…')} placeholderTextColor={C.muted}
    multiline maxLength={2000} style={styles.input} accessibilityLabel={t('Escrever mensagem na chamada')}/>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Enviar mensagem durante a chamada')}
    disabled={!sameConversation||sending||accessRevoked||!draft.trim()||(uncertainSend?.identity===identity&&uncertainSend.body===draft.trim())} onPress={()=>{void send();}}
    style={[styles.send,(!sameConversation||sending||accessRevoked||!draft.trim()||(uncertainSend?.identity===identity&&uncertainSend.body===draft.trim()))&&styles.disabled]}>
    <Text style={styles.sendText}>{sending?'…':t('Enviar')}</Text>
   </Pressable>
  </View>
 </Frame>;
}
const styles=StyleSheet.create({
 container:{gap:10,borderRadius:16,borderColor:C.border,borderWidth:1,backgroundColor:C.surface,padding:12,minWidth:0},
 wide:{width:312,minHeight:340,maxHeight:600},
 narrow:{flex:1,minHeight:240},
 // While typing, the panel may shrink to the space above the keyboard: messages give way, the composer stays.
 narrowTyping:{minHeight:0},
 header:{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'},
 liveBadge:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:6,borderRadius:12,backgroundColor:'#123D3B'},
 liveDot:{width:7,height:7,borderRadius:4,backgroundColor:C.mint},
 liveLabel:{color:C.mint,fontSize:10,fontWeight:'800'},
 avatar:{height:38,width:38,borderRadius:19,alignItems:'center',justifyContent:'center',backgroundColor:C.surface2,borderWidth:1,borderColor:C.mint},
 avatarLetter:{color:C.mint,fontWeight:'900',fontSize:17},
 title:{color:C.white,fontSize:15,fontWeight:'900'},
 subtitle:{color:C.muted,fontSize:11,lineHeight:16},
 history:{flexGrow:1,minHeight:160},
 historyTyping:{flex:1,minHeight:48},
 historyContent:{gap:8,paddingVertical:5},
 empty:{color:C.muted,fontSize:12,textAlign:'center',padding:12},
 bubble:{maxWidth:'89%',paddingHorizontal:11,paddingVertical:8,borderRadius:13,gap:3},
 mine:{backgroundColor:'#0E5458',alignSelf:'flex-end'},theirs:{backgroundColor:C.surface2,alignSelf:'flex-start'},
 sender:{color:C.mint,fontSize:10,fontWeight:'800'},
 body:{color:C.white,fontSize:13,lineHeight:19},
 reply:{color:C.muted,fontSize:11,borderLeftWidth:2,borderLeftColor:C.mint,paddingLeft:6},
 time:{color:C.muted,fontSize:10,textAlign:'right'},
 warning:{color:'#FFC3C3',fontSize:11,lineHeight:17},
 newMessagesAction:{paddingVertical:9,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.mint,alignItems:'center',backgroundColor:C.surface2},
 newMessagesText:{color:C.mint,fontSize:12,fontWeight:'800'},
 retryNotice:{gap:6,padding:9,borderRadius:10,backgroundColor:C.surface2,borderWidth:1,borderColor:C.border},
 retryText:{color:C.mint,fontSize:12,fontWeight:'800'},
 composer:{flexDirection:'row',alignItems:'flex-end',gap:8},
 input:{flex:1,minHeight:44,maxHeight:110,borderRadius:11,borderWidth:1,borderColor:C.border,
  color:C.white,backgroundColor:C.surface2,paddingHorizontal:11,paddingVertical:9,fontSize:13},
 send:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:11,borderRadius:11,backgroundColor:C.mint},
 attach:{minHeight:44,minWidth:40,justifyContent:'center',alignItems:'center',borderRadius:11,borderWidth:1,borderColor:C.border},
 attachIcon:{fontSize:18},
 sendText:{color:'#082B31',fontWeight:'900',fontSize:12},
 disabled:{opacity:.45}
});
