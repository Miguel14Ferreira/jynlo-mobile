import {tc} from '../../src/lib/theme-mode';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Glyph} from '../../src/components/Glyph';
import {t} from '../../src/lib/i18n';
import {Alert,Animated,AppState,BackHandler,Easing,Pressable,ScrollView,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {KeyboardStickyView} from 'react-native-keyboard-controller';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from 'expo-router';
import {JynloIcon} from '../../src/components/JynloIcon';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {AudioSession,LiveKitRoom,VideoTrack,isTrackReference,registerGlobals,useTracks,useRoomContext} from '@livekit/react-native';
import {Track} from 'livekit-client';
import {Button,Loader,Message,Page} from '../../src/components/UI';
import {useAuth} from '../../src/lib/auth';
import {C} from '../../src/lib/theme';
import {chooseVideoStageTracks,videoStageDimensions} from '../../src/lib/video-stage-layout.cjs';
import {switchLocalCamera} from '../../src/lib/camera-flip';
import {ensureLiveCapturePermissions} from '../../src/lib/live-capture-permissions';
import {observePersonalLives} from '../../src/lib/personal-live-realtime';
import {
 joinPersonalLive,heartbeatPersonalLive,endPersonalLive,
 personalLiveMessages,personalLiveControls,sendPersonalLiveMessage,requestPersonalLiveGuest,
 setPersonalLiveChatEnabled,decidePersonalLiveGuest,personalLiveExtras,reactPersonalLive,setPersonalLiveScore,LIVE_REACTIONS,
 type PersonalLiveExtras,type PersonalLiveScore,
 type PersonalLiveConnection,type PersonalLiveMessage,type PersonalLiveControls
} from '../../src/lib/personal-live-api';

let globalsReady=false;
function LiveVideoStage({host,expanded}:{host:boolean;expanded:boolean}){
 const tracks=useTracks([Track.Source.Camera]);
 const {width,height}=useWindowDimensions();
 const {dominant,previews,remaining}=chooseVideoStageTracks(tracks.filter(isTrackReference));
 // Kept for the stage size contract; the live itself now fills the screen.
 const dimensions=videoStageDimensions(width,height,expanded);
 void dimensions;
 // A guest on the live: the screen splits in two, one person on top of the other.
 const split=!!dominant&&previews.length>0;
 return <View style={styles.videoStage}>
  {dominant?<View style={split?styles.half:styles.videoMain}>
    <VideoTrack trackRef={dominant} style={styles.video} objectFit="cover"/>
   </View>:<View style={styles.videoPlaceholder}><Text style={styles.placeholderText}>
    {host?t('A transmitir. Ativa a câmara se ainda não apareceu imagem.'):t('À espera da imagem do apresentador…')}
   </Text></View>}
  {previews.map(track=><View key={track.participant.identity+'|'+track.source} style={split?styles.half:styles.videoPreview}>
    <VideoTrack trackRef={track} style={styles.video} objectFit="cover"/>
    <Text style={styles.videoPreviewLabel}>{track.participant.isLocal?t('Tu'):t('Convidado')}</Text>
   </View>)}
  {remaining>0?<View style={styles.remainingCount}><Text style={styles.remainingCountText}>{t('+{a} câmaras',{a:remaining})}</Text></View>:null}
 </View>;
}
/** Emojis that float up the right side of the screen, like Instagram lives. */
function FloatingReactions({items}:{items:{key:number;emoji:string}[]}){
 return <View pointerEvents="none" style={styles.reactionLayer}>{items.map(item=><FloatingReaction key={item.key} emoji={item.emoji} seed={item.key}/>)}</View>;
}
function FloatingReaction({emoji,seed}:{emoji:string;seed:number}){
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{Animated.timing(progress,{toValue:1,duration:2600,easing:Easing.out(Easing.quad),useNativeDriver:true}).start();},[progress]);
 const drift=((seed*37)%40)-20;
 return <Animated.Text style={[styles.reaction,{right:16+((seed*13)%30),opacity:progress.interpolate({inputRange:[0,.75,1],outputRange:[1,1,0]}),
  transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[0,-320]})},{translateX:progress.interpolate({inputRange:[0,1],outputRange:[0,drift]})},
   {scale:progress.interpolate({inputRange:[0,.15,1],outputRange:[.6,1.2,1]})}]}]}>{emoji}</Animated.Text>;
}
function BroadcastControls({publisher}:{publisher:boolean}){
 const room=useRoomContext();
 const [micOn,setMicOn]=useState(true),[cameraOn,setCameraOn]=useState(true),[front,setFront]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!publisher)return null;
 const toggle=async(kind:'mic'|'camera')=>{
  if(busy)return;
  setBusy(true);setError('');
  try{
   if(kind==='mic'){
    await room.localParticipant.setMicrophoneEnabled(!micOn);
    setMicOn(value=>!value);
   }else{
    await room.localParticipant.setCameraEnabled(!cameraOn);
    setCameraOn(value=>!value);
   }
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível mudar o dispositivo.'));}
  finally{setBusy(false);}
 };
 const flip=async()=>{
  if(busy||!cameraOn)return;
  setBusy(true);setError('');
  try{
   await switchLocalCamera(room,front?'environment':'user');
   setFront(value=>!value);
  }catch{setError(t('Não foi possível trocar de câmara.'));}
  finally{setBusy(false);}
 };
 return <View style={styles.broadcastControls}>
  <Pressable accessibilityRole="button" accessibilityLabel={micOn?t('Desligar microfone'):t('Ligar microfone')}
   disabled={busy} style={[styles.round,!micOn&&styles.roundOff]} onPress={()=>void toggle('mic')}>
    <JynloIcon name={micOn?'microphone':'microphone-off'} size={22} color={micOn?C.white:tc('#0B2530')}/>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={cameraOn?t('Desligar câmara'):t('Ligar câmara')}
   disabled={busy} style={[styles.round,!cameraOn&&styles.roundOff]} onPress={()=>void toggle('camera')}>
    <JynloIcon name={cameraOn?'video':'video-off'} size={22} color={cameraOn?C.white:tc('#0B2530')}/>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Virar a câmara')} disabled={busy||!cameraOn} style={styles.round} onPress={()=>void flip()}>
    <JynloIcon name="flip-camera" size={22} color={C.white}/>
  </Pressable>
  {error?<Text style={styles.note}>{error}</Text>:null}
 </View>;
}
export default function PersonalLiveRoom(){
 const {id:rawId}=useLocalSearchParams<{id:string}>(),id=Number(rawId);
 const auth=useAuth(),router=useRouter(),navigation=useNavigation(),insets=useSafeAreaInsets();
 const [connection,setConnection]=useState<PersonalLiveConnection|null>(null);
 const [ready,setReady]=useState(false),[loading,setLoading]=useState(true),[ending,setEnding]=useState(false);
 const [error,setError]=useState(''),[chatError,setChatError]=useState('');
 const [messages,setMessages]=useState<PersonalLiveMessage[]>([]);
 const [controls,setControls]=useState<PersonalLiveControls|null>(null);
 const [draft,setDraft]=useState(''),[sending,setSending]=useState(false),[showChat,setShowChat]=useState(true);
 const [expandedVideo,setExpandedVideo]=useState(false);
 const [requesting,setRequesting]=useState(false),[moderating,setModerating]=useState(false);
 const active=useRef(false),endingRef=useRef(false),sendLock=useRef(false);
 const connectionRole=useRef<PersonalLiveConnection['role']|null>(null),switchingRole=useRef(false);
 const role=connection?.role;
 // Viewers, floating reactions and the scoreboard: polled every 2 seconds while watching.
 const [extras,setExtras]=useState<PersonalLiveExtras|null>(null);
 const [floating,setFloating]=useState<{key:number;emoji:string}[]>([]);
 const seenReactions=useRef(new Set<number>());
 const [manageOpen,setManageOpen]=useState(false);
 const [scoreDraft,setScoreDraft]=useState<PersonalLiveScore>({nameA:'',nameB:'',a:0,b:0});
 const addFloating=useCallback((emoji:string,key:number)=>{
  setFloating(current=>[...current.slice(-14),{key,emoji}]);
  setTimeout(()=>setFloating(current=>current.filter(item=>item.key!==key)),2800);
 },[]);
 const host=role==='HOST';
 useFocusEffect(useCallback(()=>{
  active.current=true;endingRef.current=false;
  if(!auth.token||!Number.isSafeInteger(id)||id<=0){
   setLoading(false);setError(t('Direto inválido ou sessão expirada.'));
   return()=>{active.current=false;};
  }
  setLoading(true);setError('');setExpandedVideo(false);setShowChat(true);
  void joinPersonalLive(auth.token,id).then(async value=>{
   if(!active.current)return;
   if(!globalsReady){registerGlobals();globalsReady=true;}
   await AudioSession.startAudioSession();
   if(!active.current){void AudioSession.stopAudioSession();return;}
   connectionRole.current=value.role;setConnection(value);setReady(true);
  }).catch(e=>{if(active.current)setError(e instanceof Error?e.message:t('Não foi possível entrar no direto.'));})
   .finally(()=>{if(active.current)setLoading(false);});
  return()=>{
   active.current=false;connectionRole.current=null;setConnection(null);setReady(false);
   void AudioSession.stopAudioSession();
  };
 },[auth.token,id]));
 const refresh=useCallback(async()=>{
  if(!auth.token||!Number.isSafeInteger(id)||id<=0||!active.current)return;
  const [chat,state]=await Promise.allSettled([personalLiveMessages(auth.token,id),personalLiveControls(auth.token,id)]);
  if(!active.current)return;
  if(chat.status==='fulfilled')setMessages(chat.value.slice(-100));
  if(state.status==='fulfilled'){
   setControls(state.value);
   // Guest approval grants publishing only with a NEW LiveKit token.
   if(!state.value.isGuest&&connectionRole.current==='GUEST'&&!switchingRole.current){
    // A host can revoke co-host privileges at any moment. A previously
    // approved guest must not keep a publishing UI after server revocation.
    switchingRole.current=true;
    void joinPersonalLive(auth.token,id).then(next=>{
     if(active.current&&next.role==='VIEWER'){connectionRole.current='VIEWER';setConnection(next);}
    }).catch(()=>{if(active.current)setChatError(t('Não foi possível atualizar as permissões do direto.'));})
     .finally(()=>{switchingRole.current=false;});
   }
   if(state.value.isGuest&&connectionRole.current==='VIEWER'&&!switchingRole.current){
    switchingRole.current=true;
    void (async()=>{
     await ensureLiveCapturePermissions();
     const token=auth.token;
     if(!token)throw new Error(t('Inicia sessão para entrar no direto.'));
     return joinPersonalLive(token,id);
    })().then(next=>{
     if(active.current&&next.role==='GUEST'){connectionRole.current='GUEST';setConnection(next);}
    }).catch(()=>{if(active.current)setChatError(t('A aprovação foi recebida, mas o vídeo ainda não ligou.'));})
      .finally(()=>{switchingRole.current=false;});
   }
  }
 },[id,auth.token]);
 useEffect(()=>{
  if(!connection||!ready)return;
  void refresh();
  const stop=auth.token?observePersonalLives({token:auth.token,onInvalidated:()=>{if(AppState.currentState==='active')void refresh();}}):()=>{};
  const poll=setInterval(()=>{if(AppState.currentState==='active')void refresh();},30000);
  return()=>{stop();clearInterval(poll);};
 },[connection?.serverUrl,ready,refresh,auth.token]);
 useEffect(()=>{
  if(!host||!auth.token||!ready)return;
  // Host heartbeats are intentionally scoped to the active room. If the app
  // disappears, the server expires an abandoned broadcast after two minutes.
  const beat=()=>{if(AppState.currentState==='active'&&!endingRef.current)
   void heartbeatPersonalLive(auth.token!,id).catch(()=>{if(active.current)setError(t('Não foi possível confirmar o direto no servidor.'));});
  };
  beat();
  const timer=setInterval(beat,30000);
  return()=>clearInterval(timer);
 },[auth.token,id,host,ready]);
 // The live fills the screen: no title bar while it runs.
 useEffect(()=>{(navigation as unknown as {setOptions?:(o:{headerShown:boolean})=>void}).setOptions?.({headerShown:!connection});},[navigation,!!connection]);
 useEffect(()=>{
  if(!connection||!ready||!auth.token)return;
  const token=auth.token;let alive=true;
  const tick=()=>{if(AppState.currentState!=='active')return;
   void personalLiveExtras(token,id).then(value=>{
    if(!alive)return;
    setExtras(value);
    for(const reaction of value.reactions){
     if(seenReactions.current.has(reaction.id))continue;
     seenReactions.current.add(reaction.id);addFloating(reaction.emoji,reaction.id);
    }
   }).catch(()=>{});
  };
  tick();const timer=setInterval(tick,2000);
  return()=>{alive=false;clearInterval(timer);};
 },[connection?.serverUrl,ready,auth.token,id,addFloating]);
 const react=(emoji:string)=>{
  if(!auth.token)return;
  const local=-Date.now();addFloating(emoji,local);
  void reactPersonalLive(auth.token,id,emoji).then(r=>{seenReactions.current.add(r.id);}).catch(()=>{});
 };
 const saveScore=async(next:PersonalLiveScore|null)=>{
  if(!host||!auth.token)return;
  try{const value=await setPersonalLiveScore(auth.token,id,next);if(active.current)setExtras(current=>current?{...current,score:value??null}:current);}
  catch(e){if(active.current)setChatError(e instanceof Error?e.message:t('Não foi possível atualizar o resultado.'));}
 };
 const bump=(side:'a'|'b',delta:number)=>{
  const base=extras?.score??{nameA:scoreDraft.nameA||t('Equipa A'),nameB:scoreDraft.nameB||t('Equipa B'),a:0,b:0};
  void saveScore({...base,[side]:Math.max(0,base[side]+delta)});
 };
 const leave=()=>{router.back();};
 const end=()=>{
  if(!host||!auth.token||endingRef.current)return;
  Alert.alert(t('Terminar direto?'),t('A transmissão será encerrada para todos os espectadores.'),[
   {text:t('Continuar em direto'),style:'cancel'},
   {text:t('Terminar'),style:'destructive',onPress:()=>{
    if(endingRef.current)return;
    endingRef.current=true;setEnding(true);setError('');
    void endPersonalLive(auth.token!,id).then(()=>{if(active.current)router.replace('/live');})
     .catch(e=>{endingRef.current=false;if(active.current)setError(e instanceof Error?e.message:t('Não foi possível encerrar o direto.'));})
     .finally(()=>{if(active.current)setEnding(false);});
   }}
  ]);
 };
 // The host leaving with Android's back button must not leave the live «on» for everyone:
 // ask to end it, like the «Terminar» button.
 useEffect(()=>{
  if(!host)return;
  const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(endingRef.current)return true;end();return true;});
  return()=>sub.remove();
 });
 const send=async()=>{
  const message=draft.trim();
  if(!auth.token||!connection||!message||sendLock.current||controls?.mutedByHost||(!host&&controls?.chatEnabled===false))return;
  sendLock.current=true;setSending(true);setChatError('');
  try{
   const sent=await sendPersonalLiveMessage(auth.token,id,message);
   if(active.current){
    setMessages(current=>current.some(item=>item.id===sent.id)?current:[...current,sent].slice(-100));
    setDraft(current=>current.trim()===message?'':current);
   }
  }catch(e){if(active.current)setChatError(e instanceof Error?e.message:t('A mensagem não foi confirmada.'));}
  finally{sendLock.current=false;if(active.current)setSending(false);}
 };
 const toggleChat=async()=>{
  if(!host||!auth.token||!controls||moderating)return;
  setModerating(true);setChatError('');
  try{const value=await setPersonalLiveChatEnabled(auth.token,id,!controls.chatEnabled);
   if(active.current)setControls(value);
  }catch(e){if(active.current)setChatError(e instanceof Error?e.message:t('Não foi possível alterar o chat.'));}
  finally{if(active.current)setModerating(false);}
 };
 const decide=async(requestId:number,approve:boolean)=>{
  if(!host||!auth.token||moderating)return;
  setModerating(true);setChatError('');
  try{await decidePersonalLiveGuest(auth.token,id,requestId,approve);if(active.current)await refresh();}
  catch(e){if(active.current)setChatError(e instanceof Error?e.message:t('Não foi possível decidir o pedido.'));}
  finally{if(active.current)setModerating(false);}
 };
 const ask=async()=>{
  if(!auth.token||host||requesting)return;
  setRequesting(true);setChatError('');
  try{await requestPersonalLiveGuest(auth.token,id);if(active.current)void refresh();}
  catch(e){if(active.current)setChatError(e instanceof Error?e.message:t('Não foi possível enviar o pedido.'));}
  finally{if(active.current)setRequesting(false);}
 };
 if(!connection)return <Page>
  <View style={styles.header}>
   <Text style={styles.heading}>{t('● LIVE')}</Text>
   <Text style={styles.subtitle}>{t('A assistir ao direto')}</Text>
  </View>
  {error?<Message tone="error">{error}</Message>:null}
  {loading?<Loader/>:null}
  {!loading?<Button title={t('Voltar aos diretos')} secondary onPress={leave}/>:null}
 </Page>;
 const chatBlocked=controls?.mutedByHost===true||(!host&&controls?.chatEnabled===false);
 return <View style={styles.fullScreen}>
  {ready?<LiveKitRoom key={id+'-'+role} serverUrl={connection.serverUrl}
   token={connection.token} connect audio={host||role==='GUEST'} video={host||role==='GUEST'}
   onDisconnected={()=>{if(active.current&&!endingRef.current&&connectionRole.current===role)setError(t('A ligação ao vídeo terminou. Volta à lista para entrar novamente.'));}}
   onError={e=>{if(active.current)setError(t('Erro na transmissão: {v}',{v:e.message}));}}>
   <LiveVideoStage host={host} expanded={expandedVideo}/>
   <View style={[styles.hostControls,{top:insets.top+64}]}><BroadcastControls publisher={host||role==='GUEST'}/></View>
  </LiveKitRoom>:<View style={styles.videoStage}><Loader/></View>}
  <FloatingReactions items={floating}/>
  {/* Top: AO VIVO, how many are watching, and leave or end. */}
  <View style={[styles.topBar,{paddingTop:insets.top+10}]}>
   <View style={styles.livePill}><Text style={styles.livePillText}>{t('AO VIVO')}</Text></View>
   {extras?<View style={styles.viewersPill}><Text style={styles.viewersText}><Glyph name="eye-outline" size={13} color={tc('#fff')}/> {extras.viewers}</Text></View>:null}
   <View style={{flex:1}}/>
   {host?<Pressable accessibilityRole="button" accessibilityLabel={t('Gerir o direto')} onPress={()=>setManageOpen(v=>!v)} style={styles.topButton}>
    <JynloIcon name="settings" size={20} color={C.white}/></Pressable>:null}
   <Pressable accessibilityRole="button" accessibilityLabel={host?t('Terminar direto para todos'):t('Sair do direto')}
    disabled={ending} onPress={host?end:leave} style={[styles.topButton,host&&styles.endButton]}>
    {host?<Text style={styles.endText}>{ending?t('A terminar…'):t('Terminar')}</Text>:<JynloIcon name="close" size={22} color={C.white}/>}
   </Pressable>
  </View>
  {extras?.score?<View style={[styles.scoreboard,{top:insets.top+60}]} accessibilityLabel={t('Resultado ao vivo')}>
   <Text style={styles.scoreTeam} numberOfLines={1}>{extras.score.nameA}</Text>
   <Text style={styles.scoreValue}>{extras.score.a} - {extras.score.b}</Text>
   <Text style={styles.scoreTeam} numberOfLines={1}>{extras.score.nameB}</Text>
  </View>:null}
  {error?<View style={[styles.errorBox,{top:insets.top+110}]}><Message tone="error">{error}</Message></View>:null}
  {/* Host tools: chat on/off, scoreboard and requests to join, in a sheet over the video. */}
  {host&&manageOpen&&controls?<ScrollView style={[styles.sheet,{top:insets.top+64}]} contentContainerStyle={{gap:10}}>
   <Text style={styles.subtitle}>{t('Moderação do direto')}</Text>
   <Button secondary title={controls.chatEnabled?t('Desativar chat'):t('Ativar chat')} disabled={moderating} onPress={()=>void toggleChat()}/>
   <Text style={styles.subtitle}>{t('Resultado ao vivo')}</Text>
   <View style={styles.scoreEditRow}>
    <TextInput value={scoreDraft.nameA} onChangeText={v=>setScoreDraft(d=>({...d,nameA:v}))} placeholder={t('Equipa A')} placeholderTextColor={C.muted} style={[styles.input,{flex:1}]} maxLength={24}/>
    <TextInput value={scoreDraft.nameB} onChangeText={v=>setScoreDraft(d=>({...d,nameB:v}))} placeholder={t('Equipa B')} placeholderTextColor={C.muted} style={[styles.input,{flex:1}]} maxLength={24}/>
   </View>
   <View style={styles.scoreEditRow}>
    <Button secondary title={t('+1 {v}',{v:scoreDraft.nameA||t('Equipa A')})} onPress={()=>bump('a',1)}/>
    <Button secondary title={t('+1 {v}',{v:scoreDraft.nameB||t('Equipa B')})} onPress={()=>bump('b',1)}/>
   </View>
   <View style={styles.scoreEditRow}>
    <Button secondary title={t('−1 {v}',{v:scoreDraft.nameA||t('Equipa A')})} onPress={()=>bump('a',-1)}/>
    <Button secondary title={t('−1 {v}',{v:scoreDraft.nameB||t('Equipa B')})} onPress={()=>bump('b',-1)}/>
   </View>
   {extras?.score?<Button secondary title={t('Esconder o resultado')} onPress={()=>void saveScore(null)}/>:
    <Button title={t('Mostrar o resultado')} onPress={()=>void saveScore({nameA:scoreDraft.nameA||t('Equipa A'),nameB:scoreDraft.nameB||t('Equipa B'),a:0,b:0})}/>}
   {controls.pendingRequests.filter(item=>item.status==='PENDING').map(item=>
    <View key={item.id} style={styles.requestRow}>
     <Text style={styles.note}>{t('@{a} quer entrar no direto',{a:item.username})}</Text>
     <Button title={t('Aceitar')} disabled={moderating} onPress={()=>void decide(item.id,true)}/>
     <Button secondary title={t('Recusar')} disabled={moderating} onPress={()=>void decide(item.id,false)}/>
    </View>)}
  </ScrollView>:null}
  {/* Bottom: the latest messages over the video, then reactions and the message box. */}
  {/* The chat composer rides on top of the keyboard (Android draws edge-to-edge: the window is not resized). */}
  <KeyboardStickyView offset={{closed:0,opened:insets.bottom}} style={styles.bottomDock}>
  <View style={[styles.bottomPanel,{paddingBottom:insets.bottom+10}]}>
   {showChat?<View style={styles.chatOverlay} accessibilityLabel={t('Chat do direto')}>
    {messages.slice(-6).map(message=><View key={message.id} style={styles.message}>
     <Text style={styles.author}>@{message.username}</Text><Text style={styles.messageText}>{message.message}</Text>
    </View>)}
    {controls?.chatEnabled===false&&!host?<Text style={styles.note}>{t('O apresentador desativou o chat.')}</Text>:null}
    {controls?.mutedByHost?<Text style={styles.note}>{t('O apresentador silenciou as tuas mensagens.')}</Text>:null}
    {chatError?<Text style={styles.chatError}>{chatError}</Text>:null}
   </View>:null}
   {!host&&!controls?.isGuest?(controls?.requestStatus==='PENDING'
    ?<Text style={styles.note}>{t('Pedido enviado. O apresentador pode aprovar a tua participação.')}</Text>
    :<Pressable accessibilityRole="button" disabled={requesting} onPress={()=>void ask()} style={styles.askButton}>
      <Text style={styles.askText}>{requesting?t('A enviar…'):t('Pedir para entrar no direto')}</Text></Pressable>):null}
   <View style={styles.reactionRow}>
    {LIVE_REACTIONS.map(emoji=><Pressable key={emoji} accessibilityRole="button" accessibilityLabel={t('Reagir com {v}',{v:emoji})}
     onPress={()=>react(emoji)} style={styles.reactionButton}><Text style={styles.reactionEmoji}>{emoji}</Text></Pressable>)}
    <Pressable accessibilityRole="button" accessibilityLabel={showChat?t('Ocultar chat do direto'):t('Mostrar chat do direto')}
     accessibilityState={{expanded:showChat}} onPress={()=>setShowChat(value=>!value)} style={styles.reactionButton}>
     <JynloIcon name="messages" size={20} color={C.white}/></Pressable>
   </View>
   <View style={styles.compose}>
    <TextInput value={draft} onChangeText={setDraft} style={styles.input} maxLength={500}
     placeholder={chatBlocked?t('O chat está fechado'):t('Escrever mensagem…')} placeholderTextColor={C.muted}
     accessibilityLabel={t('Mensagem no chat do direto')} returnKeyType="send" onSubmitEditing={()=>void send()}
     editable={!sending&&!chatBlocked}/>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Enviar mensagem')} style={styles.send}
      disabled={!draft.trim()||sending||chatBlocked}
      onPress={()=>void send()}><JynloIcon name="send" size={20} color={C.background}/></Pressable>
   </View>
  </View>
  </KeyboardStickyView>
 </View>;
}
const styles=StyleSheet.create({
 header:{gap:4},heading:{color:tc('#FF838C'),fontWeight:'900',fontSize:19},
 subtitle:{color:C.white,fontWeight:'900',fontSize:16},
 fullScreen:{flex:1,backgroundColor:tc('#020D12')},
 videoStage:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:tc('#021017')},
 videoMain:{width:'100%',height:'100%'},half:{width:'100%',height:'50%',overflow:'hidden'},
 video:{width:'100%',height:'100%'},
 videoPreview:{position:'absolute',right:12,top:120,width:110,height:150,overflow:'hidden',borderRadius:13,borderWidth:2,borderColor:C.white,backgroundColor:tc('#021017')},
 videoPreviewLabel:{position:'absolute',bottom:6,left:6,fontSize:11,fontWeight:'900',color:C.white,backgroundColor:tc('rgba(0,0,0,0.45)'),paddingHorizontal:6,paddingVertical:3,borderRadius:6},
 remainingCount:{position:'absolute',right:12,top:12,backgroundColor:tc('#0B273BCF'),borderRadius:9,paddingHorizontal:9,paddingVertical:5},
 remainingCountText:{fontSize:11,color:C.white,fontWeight:'900'},
 videoPlaceholder:{flex:1,alignItems:'center',justifyContent:'center',padding:15},
 placeholderText:{color:C.muted,textAlign:'center',fontSize:14},
 topBar:{position:'absolute',top:0,left:0,right:0,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:14,paddingBottom:14,backgroundColor:tc('rgba(0,0,0,0.32)')},
 livePill:{backgroundColor:tc('#E24B4A'),borderRadius:6,paddingHorizontal:9,paddingVertical:4},livePillText:{color:C.white,fontWeight:'900',fontSize:12,letterSpacing:.5},
 viewersPill:{backgroundColor:tc('rgba(0,0,0,0.45)'),borderRadius:6,paddingHorizontal:9,paddingVertical:4},viewersText:{color:C.white,fontWeight:'800',fontSize:12},
 topButton:{minWidth:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(255,255,255,0.16)'),paddingHorizontal:8},
 endButton:{backgroundColor:tc('#E24B4A'),paddingHorizontal:14},endText:{color:C.white,fontWeight:'900',fontSize:13},
 hostControls:{position:'absolute',left:12},
 broadcastControls:{gap:10},
 round:{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(0,0,0,0.42)')},roundOff:{backgroundColor:C.white},
 scoreboard:{position:'absolute',alignSelf:'center',flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,paddingVertical:7,borderRadius:12,backgroundColor:tc('rgba(0,0,0,0.62)'),maxWidth:'80%'},
 scoreTeam:{color:C.white,fontWeight:'800',fontSize:13,maxWidth:110},scoreValue:{color:C.mint,fontWeight:'900',fontSize:20},
 errorBox:{position:'absolute',left:14,right:14},
 sheet:{position:'absolute',right:12,left:70,maxHeight:'60%',padding:14,borderRadius:16,backgroundColor:tc('rgba(4,22,30,0.96)')},
 scoreEditRow:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 requestRow:{gap:8,paddingVertical:8,borderBottomWidth:1,borderColor:C.border},
 reactionLayer:{position:'absolute',right:0,bottom:150,width:90,height:340},
 reaction:{position:'absolute',bottom:0,fontSize:30},
 bottomDock:{position:'absolute',left:0,right:0,bottom:0},
 bottomPanel:{gap:8,paddingHorizontal:12,paddingTop:30},
 chatOverlay:{gap:4,maxWidth:'78%'},
 message:{flexDirection:'row',flexWrap:'wrap',gap:6,alignSelf:'flex-start',backgroundColor:tc('rgba(0,0,0,0.38)'),borderRadius:12,paddingHorizontal:10,paddingVertical:5},
 author:{color:C.mint,fontSize:13,fontWeight:'900'},messageText:{color:C.white,fontSize:13,flexShrink:1},
 note:{fontSize:12,lineHeight:18,color:tc('#CFE7EA')},chatError:{fontSize:12,color:tc('#FFB4B4')},
 askButton:{alignSelf:'flex-start',minHeight:36,paddingHorizontal:12,borderRadius:18,backgroundColor:tc('rgba(255,255,255,0.16)'),justifyContent:'center'},askText:{color:C.white,fontWeight:'800',fontSize:12},
 reactionRow:{flexDirection:'row',gap:6,justifyContent:'flex-end'},
 reactionButton:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(0,0,0,0.38)')},reactionEmoji:{fontSize:20},
 compose:{flexDirection:'row',gap:8,alignItems:'center'},
 input:{color:C.white,backgroundColor:tc('rgba(0,0,0,0.45)'),borderRadius:22,borderWidth:1,borderColor:tc('rgba(255,255,255,0.25)'),paddingHorizontal:14,minHeight:44,flex:1},
 send:{backgroundColor:C.mint,borderRadius:22,width:44,height:44,alignItems:'center',justifyContent:'center'},
});
