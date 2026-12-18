import {tc} from '../lib/theme-mode';
import {ZoomableImage} from './ZoomableImage';
import React,{Suspense,lazy,useCallback,useRef,useState} from 'react';
import {t} from '../lib/i18n';
import {AppState,Image,Modal,Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {File,Paths} from 'expo-file-system';
import {fetch as expoFetch} from 'expo/fetch';
import {useAudioPlayer,useAudioPlayerStatus} from 'expo-audio';
import {useFocusEffect} from 'expo-router';
import {API_BASE,DEMO_MODE} from '../lib/api';
import {C} from '../lib/theme';
import {Glyph} from './Glyph';

type Scope='direct'|'community'|'session'|'team'|'private';
type Props={scope:Scope;conversationId:string|number;messageId:number;token:string|null;
 name:string;mime:string|null|undefined;size:number|null|undefined;index?:number;autoPreview?:boolean;
 kind?:'chat'|'feed';onAuthorizationError?:(status:number)=>void};
const isVoice=(mime:string|null|undefined)=>typeof mime==='string'&&mime.startsWith('audio/');
const isVideo=(mime:string|null|undefined)=>mime==='video/mp4'||mime==='video/webm';
const ChatVideo=lazy(()=>import('./FeedVideo'));
const InlineVideo=lazy(()=>import('./ChatInlineVideo'));
const maxAttachmentSize=(mime:string|null|undefined)=>isVideo(mime)?20*1024*1024:isVoice(mime)?12*1024*1024:mime?.startsWith('application/vnd.openxmlformats-officedocument.')?10*1024*1024:5*1024*1024;
const formats:Record<string,string>={
 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif',
 'application/pdf':'pdf','video/mp4':'mp4','video/webm':'webm',
 'audio/webm':'webm','audio/ogg':'ogg','audio/mpeg':'mp3',
 'audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac',
 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx',
 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'xlsx',
 'application/vnd.openxmlformats-officedocument.presentationml.presentation':'pptx',
 'text/plain':'txt','text/csv':'csv'
};
/** PDF, Word, Excel, PowerPoint, text and CSV open in the phone's own viewer. */
const isDocument=(mime:string|null|undefined)=>mime==='application/pdf'||mime==='text/plain'||mime==='text/csv'||!!mime?.startsWith('application/vnd.openxmlformats-officedocument.');
function attachmentPath(scope:Scope,id:string|number,messageId:number,index=0,kind:'chat'|'feed'='chat'):string{
 if(!Number.isSafeInteger(index)||index<0||index>3)throw Error(t('Índice de anexo inválido.'));
 if(!Number.isSafeInteger(messageId)||messageId<=0)throw Error(t('Anexo inválido.'));
 if(scope==='direct'){
  const peer=String(id);
  if(!/^[a-zA-Z0-9_.@\u00C0-\u024F-](?:[a-zA-Z0-9_.@\u00C0-\u024F -]{0,126}[a-zA-Z0-9_.@\u00C0-\u024F-])?$/.test(peer))throw Error(t('Conversa inválida.'));
  return '/api/chat/me/'+encodeURIComponent(peer)+'/attachments/'+messageId+(index?'/'+index:'');
 }
 const numeric=Number(id);
 if(!Number.isSafeInteger(numeric)||numeric<=0||String(numeric)!==String(id))
  throw Error(t('Conversa inválida.'));
 if(scope==='team')return '/api/teams/'+numeric+'/'+kind+'/attachments/'+messageId+'/'+index;
 if(scope==='private')return '/api/private-groups/'+numeric+'/messages/'+messageId+'/attachments/'+index;
 return '/api/'+(scope==='community'?'communities':'sessions')+'/'+numeric+
  '/messages/attachments/'+messageId+(index?'/'+index:'');
}

/** Authenticated downloads use temporary app cache; native PDF viewer may run outside the app. */
export default function SecureChatAttachment({scope,conversationId,messageId,token,name,mime,size,index=0,autoPreview=false,kind='chat',onAuthorizationError}:Props){
 // After full screen, the video waits in its message instead of starting again by itself.
 const [seenFull,setSeenFull]=React.useState(false);
 const [uri,setUri]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [expanded,setExpanded]=useState(false);
 const [focusTick,setFocusTick]=useState(0);
 const player=useAudioPlayer(null);
 const playback=useAudioPlayerStatus(player);
 const trackWidth=useRef(1),[rate,setRate]=useState(1);
 const scrub=(x:number)=>{const d=playback.duration||0;if(!uri||d<=0)return;
  const at=Math.max(0,Math.min(1,x/Math.max(1,trackWidth.current)))*d;void player.seekTo(at).catch(()=>{});};
 const cached=useRef<File|null>(null),active=useRef(false),pending=useRef(false),generation=useRef(0);
 const abort=useRef<AbortController|null>(null);
 const pdfPreview=useRef(false),wasBackgrounded=useRef(false);
 const cleanup=useCallback(()=>{
  // Release the native decoder's reference before deleting the private cache file.
  try{player.pause();player.replace(null);}catch{}
  abort.current?.abort();abort.current=null;
  const old=cached.current;cached.current=null;
  try{if(old?.exists)old.delete();}catch{}
 },[player]);
 useFocusEffect(useCallback(()=>{
  const version=++generation.current;
  active.current=true;
  pending.current=false;setBusy(false);setError('');setUri(null);setExpanded(false);
  // Coming back to the screen loads the photo preview again (it is cleared when leaving, for privacy).
  setFocusTick(v=>v+1);
  return ()=>{
   if(generation.current===version)generation.current++;
   active.current=false;setUri(null);setExpanded(false);
   // Do not remove a PDF handed to Android while its external viewer is opening.
   if(!pdfPreview.current)cleanup();
  };
 },[cleanup,scope,conversationId,messageId,index,kind,token]));
 React.useEffect(()=>{
  const subscription=AppState.addEventListener('change',state=>{
   if(state==='background'||state==='inactive'){
    wasBackgrounded.current=true;
    // Voice messages must not continue playing after this chat is backgrounded.
    try{player.pause();}catch{}
   }
   if(state==='active'&&wasBackgrounded.current&&pdfPreview.current){
    pdfPreview.current=false;
    cleanup();
   }
  });
  return ()=>{subscription.remove();if(!pdfPreview.current)cleanup();};
 },[cleanup,player]);
 async function open(auto=false){
  if(uri&&!isVoice(mime)){if(!auto)setExpanded(true);return;}
  if(isVoice(mime)&&uri){
   try{
    if(playback.playing)player.pause();
    else{
     if(playback.didJustFinish||playback.duration>0&&playback.currentTime>=playback.duration)
      await player.seekTo(0);
     player.play();
    }
   }catch{setError(t('Não foi possível reproduzir esta mensagem de voz.'));}
   return;
  }
  if(pending.current||pdfPreview.current||!token||DEMO_MODE||!formats[mime||''])return;
  const maxBytes=maxAttachmentSize(mime);
  if(!Number.isFinite(size)||!size||size<=0||size>maxBytes){
   setError(t('Tamanho do anexo inválido.'));return;
  }
  const version=generation.current;
  pending.current=true;setBusy(true);setError('');
  const controller=new AbortController();abort.current=controller;
  // A video of up to 20 MB on mobile data needs much longer than a photo; 20 s cut it off half-way.
  const timeout=setTimeout(()=>controller.abort(),isVideo(mime)?180000:20000);
  let file:File|null=null;
  try{
   const path=attachmentPath(scope,conversationId,messageId,index,kind);
   const response=await expoFetch(API_BASE+path,{
    headers:{Authorization:'Bearer '+token,Accept:mime!},credentials:'omit',redirect:'error',
    signal:controller.signal
   });
   if(!response.ok){
    // A private team attachment is an authorization boundary too. Report a
    // revoked membership to its parent instead of leaving the chat visible.
    if([401,403,409].includes(response.status)&&active.current
      &&generation.current===version&&!controller.signal.aborted)
     onAuthorizationError?.(response.status);
    throw Error(t('Não foi possível abrir o anexo. Verifica as permissões.'));
   }
   const type=(response.headers.get('content-type')||'').split(';')[0]?.trim().toLowerCase()||'';
   if(type!==mime)throw Error(t('O formato recebido não corresponde ao anexo.'));
   const declared=Number(response.headers.get('content-length'));
   if(declared>maxBytes)throw Error(t('O anexo ultrapassa o limite permitido.'));
   const bytes=await response.bytes();
   if(!bytes.length||bytes.length>maxBytes)throw Error(t('O tamanho do anexo é inválido.'));
   if(!active.current||generation.current!==version||controller.signal.aborted)return;
   file=new File(Paths.cache,'jynlo-private-'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+formats[mime!]);
   await file.write(bytes);
   // A file write may finish after the user switched team, feed or account.
   // Do not install the previous conversation's bytes in the new preview.
   if(!active.current||generation.current!==version||controller.signal.aborted)return;
   cached.current=file;file=null;
   if(isDocument(mime)){
    if(!await File.canPreview(cached.current,{mimeType:mime!})){
     throw Error(t('Não existe uma app para abrir este documento neste telemóvel.'));
    }
    if(!active.current||generation.current!==version||controller.signal.aborted)return;
    wasBackgrounded.current=false;
    pdfPreview.current=true;
    // Expo hands the file to the native viewer. Its promise does not wait for closing.
    await File.preview(cached.current,{mimeType:mime!,title:t('Documento privado')});
    if(active.current&&generation.current===version&&!wasBackgrounded.current&&cached.current){
     // iOS may display the viewer inside the app. Keep cache until user closes it.
     setUri(cached.current.uri);
    }
   }else if(active.current&&generation.current===version){
    if(isVoice(mime)){
     // Never give the player the authenticated URL: only an isolated local cache file.
     player.replace(cached.current.uri);
     player.play();
    }
    setUri(cached.current.uri);
    // Videos play inside the message (WhatsApp style); full screen only on request.
    if(!auto&&!isVoice(mime)&&!isVideo(mime))setExpanded(true);
   }
  }catch(e){
   if(generation.current===version){
    pdfPreview.current=false;cleanup();
    if(active.current)setError(e instanceof Error?e.message:t('Não foi possível abrir o anexo.'));
   }
  }finally{
   if(file?.exists)try{file.delete();}catch{}
   clearTimeout(timeout);
   if(abort.current===controller)abort.current=null;
   if(generation.current===version){pending.current=false;if(active.current)setBusy(false);}
  }
 }
 React.useEffect(()=>{
  if(!autoPreview||!token||!mime?.startsWith('image/')||!size||size>5*1024*1024)return;
  const timeout=setTimeout(()=>{if(active.current&&!pending.current)void open(true);},180);
  return ()=>clearTimeout(timeout);
 },[autoPreview,scope,conversationId,messageId,index,kind,token,mime,size,focusTick]);
 function close(){
  // A photo stays in its place once seen (WhatsApp style): only the full-screen view closes.
  if(mime?.startsWith('image/')&&uri){setExpanded(false);return;}
  setExpanded(false);setUri(null);pdfPreview.current=false;wasBackgrounded.current=false;cleanup();
 }
 if(!formats[mime||''])return <Text style={styles.note}>{t('Anexo privado: {a} (formato ainda sem visualizador)',{a:name})}</Text>;
 return <View style={styles.container}>
  {/* Voice notes, like WhatsApp: play/pause, a bar you can tap or drag to any moment, the time and the speed. */}
  {isVoice(mime)?<View style={styles.voice}>
   <Pressable accessibilityRole="button" accessibilityLabel={playback.playing?t('Pausar mensagem de voz'):t('Ouvir mensagem de voz')}
    disabled={busy||!token} onPress={()=>{void open();}} style={styles.voicePlay}>
    {busy?<Text style={styles.voicePlayText}>…</Text>:<Glyph name={uri&&playback.playing?'pause':'play'} size={20} color={tc('#06231F')}/>}</Pressable>
   <View style={{flex:1,gap:4}}>
    <View style={styles.voiceTrack} onLayout={e=>{trackWidth.current=e.nativeEvent.layout.width;}}
     accessibilityRole="adjustable" accessibilityLabel={t('Posição da mensagem de voz')}
     accessibilityValue={{min:0,max:Math.round(playback.duration||0),now:Math.round(playback.currentTime||0)}}
     onStartShouldSetResponder={()=>!!uri&&(playback.duration||0)>0} onMoveShouldSetResponder={()=>!!uri&&(playback.duration||0)>0}
     onResponderGrant={e=>scrub(e.nativeEvent.locationX)} onResponderMove={e=>scrub(e.nativeEvent.locationX)}>
     {VOICE_BARS.map((h,i)=>{const on=(playback.duration||0)>0&&i/VOICE_BARS.length<(playback.currentTime||0)/(playback.duration||1);
      return <View key={i} style={[styles.voiceBar,{height:h},on&&styles.voiceBarOn]}/>;})}
    </View>
    <View style={styles.voiceMeta}>
     <Text style={styles.voiceTime}>{uri?clock(playback.currentTime||0)+' / '+clock(playback.duration||0):t('Mensagem de voz')}</Text>
     {uri?<Pressable accessibilityRole="button" accessibilityLabel={t('Velocidade {v}',{v:rate+'×'})} hitSlop={8}
      onPress={()=>{const next=rate===1?1.5:rate===1.5?2:1;setRate(next);try{player.setPlaybackRate(next);}catch{}}} style={styles.voiceRate}>
      <Text style={styles.voiceRateText}>{rate}×</Text></Pressable>:null}
    </View>
   </View>
  </View>:null}
  {isVideo(mime)&&uri&&!expanded?<Suspense fallback={<Text style={styles.note}>{t('A preparar reprodução…')}</Text>}>
   <InlineVideo uri={uri} autoPlay={!seenFull} onFullScreen={()=>{setSeenFull(true);setExpanded(true);}}/></Suspense>:null}
  {!isVoice(mime)&&!(mime?.startsWith('image/')&&uri)&&!(isVideo(mime)&&uri)?<Pressable accessibilityRole="button" disabled={busy||!token} onPress={()=>{void open();}} style={styles.button}>
   <Text style={styles.action}>{busy?(isVideo(mime)?t('A descarregar o vídeo… pode demorar um pouco'):t('A abrir anexo…')):isVoice(mime)?
     (uri?(playback.playing?t('❚❚ Pausar voz'):t('▶ Reproduzir voz')):t('▶ Ouvir mensagem de voz')):
     isDocument(mime)?t('Abrir documento · {v}',{v:name}):isVideo(mime)?t('▶ Ver vídeo')+(size?' · '+Math.max(1,Math.round(size/1048576))+' MB':''):t('Ver fotografia')}</Text>
  </Pressable>:null}
  {mime?.startsWith('image/')&&uri?<Pressable accessibilityRole="button" accessibilityLabel={t('Ampliar fotografia recebida')} onPress={()=>setExpanded(true)}><Image source={{uri}} resizeMode="cover" style={styles.inlineImage}/></Pressable>:null}
  {/* Full screen, outside the message bubble: its long-press (reactions) no longer swallows the player's taps. */}
  <Modal visible={isVideo(mime)&&!!uri&&expanded} animationType="fade" onRequestClose={()=>setExpanded(false)} supportedOrientations={['portrait','landscape']}
   statusBarTranslucent navigationBarTranslucent>
   {/* Own safe-area inside the Modal: the player's bottom bar (time, settings, full screen)
       must sit above Android's navigation buttons, never under them. */}
   <SafeAreaProvider>
   <SafeAreaView edges={['top','bottom','left','right']} style={styles.videoModal}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar vídeo')} onPress={()=>setExpanded(false)} style={styles.videoClose} hitSlop={10}>
     <Text style={styles.videoCloseText}>✕ {t('Fechar vídeo')}</Text></Pressable>
    <View style={styles.videoStage}>
     {isVideo(mime)&&uri&&expanded?<Suspense fallback={<Text style={styles.note}>{t('A preparar reprodução…')}</Text>}><ChatVideo uri={uri} autoPlay fill/></Suspense>:null}
    </View>
   </SafeAreaView>
   </SafeAreaProvider>
  </Modal>
  {error?<Text style={styles.error}>{error}</Text>:null}
  {isDocument(mime)&&uri?<Pressable accessibilityRole="button" onPress={close} style={styles.button}><Text style={styles.action}>{t('Limpar documento temporário')}</Text></Pressable>:null}
  <Modal visible={expanded&&!!uri&&!isVoice(mime)&&!isVideo(mime)&&!isDocument(mime)} transparent animationType="fade" onRequestClose={close}>
   <View style={styles.overlay}>
    {uri?<ZoomableImage source={{uri}} style={styles.image} accessibilityLabel={t('Fotografia recebida')}/>:null}
    <Pressable accessibilityRole="button" onPress={close} style={styles.close}>
     <Text style={styles.action}>{t('Fechar fotografia')}</Text>
    </Pressable>
   </View>
  </Modal>
 </View>;
}
const clock=(sec:number)=>{const s=Math.max(0,Math.floor(sec));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
// A fixed, natural-looking waveform (the real one is not stored with the message).
const VOICE_BARS=[8,14,20,12,24,16,10,22,28,18,12,26,20,14,24,10,18,26,16,12,22,14,8,18,24,12,16,10];
const styles=StyleSheet.create({
 videoModal:{flex:1,backgroundColor:'#000',justifyContent:'center'},
 videoStage:{flex:1,justifyContent:'center'},
 videoClose:{alignSelf:'flex-end',marginTop:8,marginRight:16,marginBottom:8,paddingHorizontal:14,paddingVertical:8,borderRadius:20,backgroundColor:'rgba(0,0,0,.6)'},
 videoCloseText:{color:'#fff',fontWeight:'800'},
 voice:{flexDirection:'row',alignItems:'center',gap:10,minWidth:230,paddingVertical:4},
 voicePlay:{width:42,height:42,borderRadius:21,backgroundColor:C.mint,alignItems:'center',justifyContent:'center'},
 voicePlayText:{color:tc('#06231F'),fontWeight:'900'},
 voiceTrack:{height:30,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 voiceBar:{width:3,borderRadius:2,backgroundColor:tc('rgba(255,255,255,0.35)')},voiceBarOn:{backgroundColor:C.mint},
 voiceMeta:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 voiceTime:{color:C.muted,fontSize:12,fontVariant:['tabular-nums']},
 voiceRate:{paddingHorizontal:8,paddingVertical:2,borderRadius:10,backgroundColor:tc('rgba(255,255,255,0.12)')},voiceRateText:{color:C.white,fontSize:12,fontWeight:'800'},
 container:{gap:5},inlineImage:{width:240,height:200,maxWidth:'100%',borderRadius:12,backgroundColor:C.surface},note:{color:C.muted,fontSize:12},
 button:{padding:11,borderWidth:1,borderColor:C.border,borderRadius:12},
 action:{color:C.mint,fontWeight:'700'},error:{color:tc('#FF9898'),fontSize:12},
 overlay:{flex:1,backgroundColor:tc('#080B0DEE'),justifyContent:'center',padding:14,gap:16},
 image:{height:'78%',width:'100%'},close:{alignSelf:'center',padding:15}
});
