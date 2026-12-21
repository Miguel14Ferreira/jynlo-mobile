import {tc} from '../lib/theme-mode';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import * as SecureStore from 'expo-secure-store';
import {t} from '../lib/i18n';
import type {HostInstance} from 'react-native';
import {Animated,AppState,Image,Keyboard,PanResponder,PermissionsAndroid,Platform,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {publicSportsProfile} from '../lib/social-relations-api';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {JynloIcon} from '../components/JynloIcon';
import CallChatSidePanel from '../components/CallChatSidePanel';
import {useFocusEffect,useLocalSearchParams,useNavigation,useRouter} from 'expo-router';
import {Alert} from 'react-native';
import {AudioSession,LiveKitRoom,VideoTrack,isTrackReference,registerGlobals,useRemoteParticipants,useRoomContext,useTracks} from '@livekit/react-native';
import {FriendPicker} from '../components/FriendPicker';
import {Track} from 'livekit-client';
import {Button,DemoBanner,Eyebrow,Loader,Message,Page} from '../components/UI';
import {useAuth} from '../lib/auth';
import {ApiError} from '../lib/api';
import {C} from '../lib/theme';
import {chooseVideoStageTracks} from '../lib/video-stage-layout.cjs';
import {switchLocalCamera} from '../lib/camera-flip';
import {
 directCallAvailability,pendingDirectCall,startDirectCall,acceptDirectCall,declineDirectCall,endDirectCall,directCallMembers,inviteDirectCallMember,
 joinGroupCall,groupCallHeartbeat,leaveGroupCall,type GroupCallKind,
 type DirectCallSession,type DirectCallInvitation,type DirectCallMedia
} from '../lib/direct-call-api';
import {setActiveCall} from '../lib/active-call';
import {useAudioPlayer} from 'expo-audio';

// Register native WebRTC globals only when a call connects, not while Expo Router registers routes.
let liveKitGlobalsRegistered=false;

const PEER=/^[a-zA-Z0-9_.@\u00C0-\u024F-](?:[a-zA-Z0-9_.@\u00C0-\u024F -]{0,126}[a-zA-Z0-9_.@\u00C0-\u024F-])?$/;
async function ensureCallPermissions(media:DirectCallMedia):Promise<void>{
 if(Platform.OS!=='android')return;
 const needed:Array<typeof PermissionsAndroid.PERMISSIONS.RECORD_AUDIO|typeof PermissionsAndroid.PERMISSIONS.CAMERA>=[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
 if(media==='video')needed.push(PermissionsAndroid.PERMISSIONS.CAMERA);
 const results=await PermissionsAndroid.requestMultiple(needed);
 if(needed.some(permission=>results[permission]!==PermissionsAndroid.RESULTS.GRANTED)){
  throw Error(t('Para participares nesta chamada, permite o acesso ao microfone')+(media==='video'?' '+t('e à câmara'):'')+' '+t('nas definições do Android.'));
 }
}
const pad2=(n:number)=>String(n).padStart(2,'0');
/** "02:35", or "1:02:35" past an hour. */
export function callDuration(ms:number):string{
 const s=Math.max(0,Math.floor(ms/1000)),m=Math.floor(s/60),h=Math.floor(m/60);
 return h?`${h}:${pad2(m%60)}:${pad2(s%60)}`:`${pad2(m)}:${pad2(s%60)}`;
}
type Corner='tl'|'tr'|'bl'|'br';
export type CallLayoutChoice='auto'|'grid'|'focus';
/**
 * Automatic: two people with both cameras on side by side; with one camera, the other person fills
 * the screen and you stay in a corner. Three or more: everyone the same size. A choice overrides it.
 */
export function callLayoutFor(choice:CallLayoutChoice,people:number,bothCamerasOn:boolean):'grid'|'focus'{
 if(choice!=='auto')return choice;
 if(people>=3)return 'grid';
 return bothCamerasOn?'grid':'focus';
}
export function nextLayoutChoice(choice:CallLayoutChoice):CallLayoutChoice{
 return choice==='auto'?'grid':choice==='grid'?'focus':'auto';
}
const LAYOUT_KEY='jynlo.call-layout';
/** Grid cell for n other people: 2 stacked, 3-4 in a 2x2, 5 in 2x3. */
export function gridCell(n:number):{width:`${number}%`;height:`${number}%`}{
 const cols=n<=2?1:2,rows=Math.max(1,Math.ceil(n/cols));
 return {width:cols===1?'100%':'49.8%',height:`${Math.floor(1000/rows)/10-0.3}%` as `${number}%`};
}
/** The nearest corner to where a dragged self-view was let go. */
export function nearestCorner(x:number,y:number,width:number,height:number):Corner{
 return ((y<height/2?'t':'b')+(x<width/2?'l':'r')) as Corner;
}
function PeerAvatar({name,photo,size,ring=false}:{name:string;photo:string|null;size:number;ring?:boolean}){
 return <View style={[styles.peerAvatar,{width:size,height:size,borderRadius:size/2},ring&&styles.peerAvatarRing]}>
  {photo?<Image source={{uri:photo}} style={{width:'100%',height:'100%'}} accessibilityIgnoresInvertColors/>
   :<Text maxFontSizeMultiplier={1.2} style={[styles.peerAvatarText,{fontSize:Math.round(size*.38)}]}>{(name||'?').slice(0,1).toUpperCase()}</Text>}
 </View>;
}
function RoundAction({icon,label,onPress,active=true,danger=false,disabled=false}:{icon:React.ComponentProps<typeof JynloIcon>['name'];label:string;onPress:()=>void;active?:boolean;danger?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={4}
  style={({pressed})=>[styles.round,!active&&styles.roundOff,danger&&styles.roundDanger,(pressed||disabled)&&{opacity:.7}]}>
  <View style={danger?styles.hangupIcon:undefined}><JynloIcon name={icon} size={24} color={!active&&!danger?tc('#0B2530'):C.white}/></View>
 </Pressable>;
}
/** WhatsApp-style call: the other person edge to edge, you in a corner, round buttons over the video. */
function MediaControls({media,cameraStartsOff=false,onHangup,onMinimize,peer,self,token,peerName,peerPhoto,connected,connectedAt,callId,members,peerUnreachable=false}:{media:DirectCallMedia;cameraStartsOff?:boolean;peerUnreachable?:boolean;onHangup:()=>void;onMinimize:()=>void;peer:string;self:string;token:string;peerName:string;peerPhoto:string|null;connected:boolean;connectedAt:number|null;callId:string;members:{username:string;identity:string}[]}){
 const room=useRoomContext();
 const tracks=useTracks([Track.Source.Camera]);
 const remotes=useRemoteParticipants();
 const insets=useSafeAreaInsets();
 // Up to 6 people (the server's limit): with two or more others the screen becomes a grid.
 const group=remotes.length>=2;
 const [adding,setAdding]=useState(false),[addPicked,setAddPicked]=useState<string[]>([]),[addBusy,setAddBusy]=useState(false),[addNote,setAddNote]=useState('');
 const usernameOf=(identity:string,name?:string)=>members.find(m=>m.identity===identity)?.username||name||identity;
 const inCall=new Set(members.map(m=>m.username.toLowerCase()));
 async function inviteMore(){
  if(addBusy||!addPicked.length)return;
  setAddBusy(true);setAddNote('');
  const failed:string[]=[];
  for(const username of addPicked){
   try{await inviteDirectCallMember(callId,username,token);}catch{failed.push(username);}
  }
  setAddBusy(false);setAddPicked([]);
  if(failed.length)setAddNote(t('Não foi possível convidar: {a}',{a:failed.map(u=>'@'+u).join(', ')}));
  else{setAdding(false);setAddNote('');}
 }
 const [muted,setMuted]=useState(false),[cameraOff,setCameraOff]=useState(media==='voice'||cameraStartsOff);
 const [showChat,setShowChat]=useState(false),[chrome,setChrome]=useState(true),[swapped,setSwapped]=useState(false);
 const [speaker,setSpeaker]=useState(media==='video'&&!cameraStartsOff),[frontCamera,setFrontCamera]=useState(true);
 const [corner,setCorner]=useState<Corner>('tr'),[now,setNow]=useState(Date.now());
 const [layoutChoice,setLayoutChoice]=useState<CallLayoutChoice>('auto');
 useEffect(()=>{void SecureStore.getItemAsync(LAYOUT_KEY).then(v=>{if(v==='grid'||v==='focus')setLayoutChoice(v);}).catch(()=>{});},[]);
 const cycleLayout=()=>setLayoutChoice(current=>{const next=nextLayoutChoice(current);void SecureStore.setItemAsync(LAYOUT_KEY,next).catch(()=>{});return next;});
 const [keyboardOpen,setKeyboardOpen]=useState(false),[keyboardTop,setKeyboardTop]=useState<number|null>(null);
 // Where this screen sits in the window: the chat sheet stops right above the keyboard whether or not
 // the system resized the window.
 const [frame,setFrame]=useState({y:0,width:0,height:0});
 const rootRef=useRef<HostInstance|null>(null);
 const measureRoot=useCallback(()=>{rootRef.current?.measureInWindow((_x:number,y:number,w:number,h:number)=>{if(Number.isFinite(y))setFrame({y,width:w,height:h});});},[]);
 useEffect(()=>{
  const shown=Keyboard.addListener('keyboardDidShow',event=>{
   setKeyboardOpen(true);setKeyboardTop(event.endCoordinates.screenY);setTimeout(measureRoot,60);
  });
  const hidden=Keyboard.addListener('keyboardDidHide',()=>{setKeyboardOpen(false);setKeyboardTop(null);setTimeout(measureRoot,60);});
  return()=>{shown.remove();hidden.remove();};
 },[measureRoot]);
 // Video calls: speaker. Voice calls: earpiece, like a phone call.
 useEffect(()=>{void selectSpeaker(media==='video'&&!cameraStartsOff);},[media,cameraStartsOff]);
 useEffect(()=>{
  if(!connectedAt)return;
  const timer=setInterval(()=>setNow(Date.now()),1000);
  return()=>clearInterval(timer);
 },[connectedAt]);
 // On video the buttons step aside after a few seconds; a tap brings them back.
 useEffect(()=>{
  if(media!=='video'||!connected||!chrome||showChat)return;
  const timer=setTimeout(()=>setChrome(false),5000);
  return()=>clearTimeout(timer);
 },[media,connected,chrome,showChat]);
 const typingInChat=showChat&&keyboardOpen;
 const [changing,setChanging]=useState(false),[error,setError]=useState('');
 async function toggle(kind:'microphone'|'camera'){
  if(changing)return;
  setChanging(true);setError('');
  try{
   if(kind==='microphone'){
    await room.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
   }else{
    await room.localParticipant.setCameraEnabled(cameraOff);
    setCameraOff(!cameraOff);
   }
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível alterar o dispositivo.'));}
  finally{setChanging(false);}
 }
 async function flipCamera(){
  if(changing||cameraOff)return;
  setChanging(true);setError('');
  try{
   await switchLocalCamera(room,frontCamera?'environment':'user');
   setFrontCamera(!frontCamera);
  }catch{setError(t('Não foi possível trocar de câmara.'));}
  finally{setChanging(false);}
 }
 async function selectSpeaker(on:boolean){
  try{
   const outputs=await AudioSession.getAudioOutputs();
   const wanted=Platform.OS==='ios'?(on?'force_speaker':'default'):(on?'speaker':'earpiece');
   if(outputs.includes(wanted))await AudioSession.selectAudioOutput(wanted);
   setSpeaker(on);
  }catch{/* Keep the current route. */}
 }
 const {dominant,previews}=chooseVideoStageTracks(tracks.filter(isTrackReference));
 const all=[dominant,...previews].filter(Boolean) as NonNullable<typeof dominant>[];
 const remote=all.find(track=>!track.participant.isLocal)||null,local=all.find(track=>track.participant.isLocal)||null;
 const layout=callLayoutFor(layoutChoice,remotes.length+1,!!remote&&!!local&&!cameraOff);
 // Side by side (two people) or everyone in the grid (three or more): no corner self-view.
 const sideBySide=!group&&layout==='grid'&&media==='video'&&connected&&!!remote&&!!local;
 const gridWithSelf=group&&layout==='grid';
 const main=swapped?local:remote,pip=sideBySide||gridWithSelf?null:group?local:swapped?remote:local;
 const portrait=(frame.height||640)>=(frame.width||360);
 const status=!connected?t('A chamar…'):connectedAt?callDuration(now-connectedAt):t('A ligar…');
 const showChrome=chrome||media!=='video'||!connected||showChat;
 const pipW=Math.round(Math.min(120,Math.max(88,(frame.width||360)*.27))),pipH=Math.round(pipW*1.45);
 const pipTop=insets.top+(showChrome?72:14),pipBottom=insets.bottom+(showChrome?104:18);
 const pan=useRef(new Animated.ValueXY()).current;
 const responder=useRef(PanResponder.create({
  onStartShouldSetPanResponder:()=>true,
  onPanResponderMove:Animated.event([null,{dx:pan.x,dy:pan.y}],{useNativeDriver:false}),
  onPanResponderRelease:(event,gesture)=>{
   pan.setValue({x:0,y:0});
   if(Math.abs(gesture.dx)<6&&Math.abs(gesture.dy)<6){setSwapped(value=>!value);return;}
   setCorner(nearestCorner(event.nativeEvent.pageX,event.nativeEvent.pageY-frameRef.current.y,frameRef.current.width||360,frameRef.current.height||640));
  },
  onPanResponderTerminate:()=>pan.setValue({x:0,y:0}),
 })).current;
 const frameRef=useRef(frame);frameRef.current=frame;
 const pipPosition={...(corner[0]==='t'?{top:pipTop}:{bottom:pipBottom}),...(corner[1]==='l'?{left:12}:{right:12})};
 const sheetBottom=keyboardOpen&&keyboardTop!=null?Math.max(0,frame.y+frame.height-keyboardTop):0;
 // Without the keyboard the sheet still has to clear Android's navigation bar (edge-to-edge), or the composer hides behind it.
 const sheetPad=keyboardOpen?0:insets.bottom;
 return <View ref={rootRef} onLayout={measureRoot} style={styles.callRoot}>
  <Pressable accessibilityRole="button" accessibilityLabel={showChrome?t('Esconder os botões da chamada'):t('Mostrar os botões da chamada')}
   onPress={()=>{if((media==='video'||group)&&connected)setChrome(value=>!value);}} style={StyleSheet.absoluteFill}>
   {sideBySide?<View style={[styles.grid,{flexDirection:portrait?'column':'row',flexWrap:'nowrap'}]}>
    {[remote!,local!].map(track=><View key={track.participant.identity} style={[styles.tile,{flex:1}]}>
     <VideoTrack trackRef={track} style={styles.video} objectFit="cover" mirror={track.participant.isLocal&&frontCamera}/>
     <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.tileName}>{track.participant.isLocal?t('Tu'):'@'+usernameOf(track.participant.identity,track.participant.name)}</Text>
    </View>)}
   </View>:group?<View style={styles.grid}>
    {gridWithSelf&&local?<View style={[styles.tile,gridCell(Math.min(remotes.length+1,6))]}>
     <VideoTrack trackRef={local} style={styles.video} objectFit="cover" mirror={frontCamera}/>
     <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.tileName}>{t('Tu')}</Text>
    </View>:null}
    {remotes.slice(0,5).map(participant=>{
     const track=all.find(item=>item.participant.identity===participant.identity)||null;
     const who=usernameOf(participant.identity,participant.name);
     return <View key={participant.identity} style={[styles.tile,gridCell(Math.min(remotes.length+(gridWithSelf&&local?1:0),6))]}>
      {track&&media==='video'?<VideoTrack trackRef={track} style={styles.video} objectFit="cover"/>
       :<View style={styles.tileEmpty}><PeerAvatar name={who} photo={null} size={64}/></View>}
      <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.tileName}>{'@'+who}</Text>
     </View>;
    })}
   </View>:media==='video'&&connected&&main?<VideoTrack trackRef={main} style={styles.video} objectFit="cover" mirror={main.participant.isLocal&&frontCamera}/>
    :<View style={styles.callCentre}>
     <PeerAvatar name={peerName} photo={peerPhoto} size={media==='video'&&connected?120:132} ring={!connected}/>
     <Text maxFontSizeMultiplier={1.3} style={styles.callName}>{peerName}</Text>
     <Text maxFontSizeMultiplier={1.3} style={styles.callStatus}>{media==='video'&&connected?t('Câmara desligada'):media==='voice'&&connected?t('Chamada de voz · {a}',{a:status}):status}</Text>
     {!connected&&peerUnreachable?<Text accessibilityRole="alert" maxFontSizeMultiplier={1.3} style={styles.callUnreachable}>{t('{name} pode não receber esta chamada: não tem as notificações da Jynlo ativas no telemóvel nem a app aberta. Manda-lhe uma mensagem.',{name:peerName})}</Text>:null}
    </View>}
  </Pressable>
  {media==='video'&&connected&&pip&&!showChat&&!adding?<Animated.View {...responder.panHandlers} accessibilityRole="button"
   accessibilityLabel={t('A tua câmara: toca para trocar com o vídeo principal, arrasta para mudar de canto')}
   style={[styles.pip,{width:pipW,height:pipH},pipPosition,{transform:pan.getTranslateTransform()}]}>
   <VideoTrack trackRef={pip} style={styles.video} objectFit="cover" mirror={pip.participant.isLocal&&frontCamera}/>
  </Animated.View>:null}
  {showChrome&&!typingInChat?<View style={[styles.callTop,{paddingTop:insets.top+8}]}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Minimizar a chamada e continuar a usar a app')} onPress={onMinimize} hitSlop={8} style={styles.topIcon}>
    <JynloIcon name="chevron-down" size={24} color={C.white}/>
   </Pressable>
   {group?<View style={{flex:1,minWidth:0}}><Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.topName}>{t('Chamada de grupo · {n} pessoas',{n:remotes.length+1})}</Text>
     <Text maxFontSizeMultiplier={1.3} style={styles.topStatus}>{status}</Text></View>
    :media==='video'&&connected?<><PeerAvatar name={peerName} photo={peerPhoto} size={30}/>
    <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.topName}>{peerName}</Text>
     <Text maxFontSizeMultiplier={1.3} style={styles.topStatus}>{status}</Text></View></>:<View style={{flex:1}}/>}
   {connected&&remotes.length<5?<Pressable accessibilityRole="button" accessibilityLabel={t('Adicionar pessoas à chamada')} onPress={()=>{setAdding(true);setAddNote('');}} hitSlop={8} style={styles.topIcon}>
    <JynloIcon name="person-add" size={24} color={C.white}/></Pressable>:null}
  </View>:null}
  {showChat?<View style={[styles.chatSheet,{bottom:sheetBottom,top:typingInChat?insets.top+8:'34%',paddingBottom:sheetPad+12}]}>
   {typingInChat?<Pressable accessibilityRole="button" accessibilityLabel={t('Voltar ao vídeo da chamada')} onPress={()=>Keyboard.dismiss()} style={styles.typingBar}>
    <View style={styles.typingDot}/><Text style={styles.typingBarText}>{t('Chamada em curso com @{a} · toca para voltar ao vídeo',{a:peer})}</Text>
   </Pressable>:<View style={styles.sheetHead}>
    <View style={styles.grabber}/>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Ocultar chat da chamada')} onPress={()=>{Keyboard.dismiss();setShowChat(false);}} hitSlop={8} style={styles.sheetClose}>
     <JynloIcon name="close" size={20} color={C.white}/></Pressable>
   </View>}
   <CallChatSidePanel peer={peer} self={self} token={token} visible wide={false} typing={typingInChat}/>
  </View>:null}
  {adding?<View style={[styles.chatSheet,styles.addSheet,{bottom:sheetBottom,top:keyboardOpen?insets.top+8:'30%',paddingBottom:sheetPad+12}]}>
   <View style={styles.sheetHead}><View style={styles.grabber}/>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={()=>{Keyboard.dismiss();setAdding(false);setAddPicked([]);}} hitSlop={8} style={styles.sheetClose}>
     <JynloIcon name="close" size={20} color={C.white}/></Pressable></View>
   <Text maxFontSizeMultiplier={1.3} style={styles.addTitle}>{t('Adicionar à chamada')}</Text>
   <Text maxFontSizeMultiplier={1.3} style={styles.addHint}>{t('Até 6 pessoas por chamada. Quem convidares recebe a chamada a tocar.')}</Text>
   <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled">
    <FriendPicker token={token} group={null} selected={addPicked} max={Math.max(1,5-remotes.length)}
     onChange={next=>setAddPicked(next.filter(u=>!inCall.has(u.toLowerCase())&&u.toLowerCase()!==peer.toLowerCase()))} disabled={addBusy}/>
   </ScrollView>
   {addNote?<Message tone="error">{addNote}</Message>:null}
   <Button title={addBusy?t('A convidar…'):addPicked.length?t('Convidar {n}',{n:addPicked.length}):t('Escolhe quem convidar')} disabled={addBusy||!addPicked.length} onPress={()=>{void inviteMore();}}/>
  </View>:null}
  {error&&!showChat?<View style={[styles.callError,{top:insets.top+70}]}><Message tone="error">{error}</Message></View>:null}
  {showChrome&&!showChat&&!adding?<View style={[styles.callBar,{paddingBottom:insets.bottom+18}]}>
   <RoundAction icon={muted?"microphone-off":"microphone"} label={muted?t('Ligar microfone'):t('Desligar microfone')} active={!muted} disabled={changing} onPress={()=>{void toggle('microphone');}}/>
   {media==='video'?<>
    <RoundAction icon={cameraOff?"video-off":"video"} label={cameraOff?t('Ligar câmara'):t('Desligar câmara')} active={!cameraOff} disabled={changing} onPress={()=>{void toggle('camera');}}/>
    <RoundAction icon="flip-camera" label={t('Virar a câmara')} disabled={changing||cameraOff} onPress={()=>{void flipCamera();}}/>
   </>:<RoundAction icon={speaker?"volume":"volume-off"} label={speaker?t('Desligar o altifalante'):t('Ligar o altifalante')} active={speaker} onPress={()=>{void selectSpeaker(!speaker);}}/>}
   {media==='video'&&connected?<RoundAction icon={layout==='grid'?'layout-grid':'layout-focus'}
    label={t('Vista: {a}',{a:layoutChoice==='auto'?t('Automática'):layoutChoice==='grid'?t('Lado a lado'):t('Em destaque')})} onPress={cycleLayout}/>:null}
   <RoundAction icon="messages" label={t('Abrir chat da chamada')} onPress={()=>setShowChat(true)}/>
   <RoundAction icon="hangup" label={t('Terminar chamada')} danger onPress={onHangup}/>
  </View>:null}
 </View>;
}
export default function DirectCallScreen(){
 const params=useLocalSearchParams<{peer?:string;answer?:string;group?:string;title?:string;media?:string}>();
 // A call in a group conversation: group="kind:id", title = the conversation name (shown instead of a person).
 const groupMatch=typeof params.group==='string'?/^(community|session|team|private):([a-zA-Z0-9_-]{1,64})$/.exec(params.group):null;
 const group=groupMatch?{kind:groupMatch[1] as GroupCallKind,id:groupMatch[2] as string}:null;
 // Coming from the incoming-call screen: answer straight away ("video" with camera, "voice" without).
 const autoAnswer=params.answer==='video'||params.answer==='voice'?params.answer:null;
 const autoAnswered=useRef('');
 const peer=group?(typeof params.title==='string'?params.title:''):typeof params.peer==='string'?params.peer:'';
 const validTarget=group?true:PEER.test(peer);
 const auth=useAuth(),router=useRouter(),navigation=useNavigation();
 const [available,setAvailable]=useState(false),[providerStatus,setProviderStatus]=useState('');
 const [pending,setPending]=useState<DirectCallInvitation|null>(null);
 const [session,setSession]=useState<DirectCallSession|null>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [audioReady,setAudioReady]=useState(false),[connectedToPeer,setConnectedToPeer]=useState(false);
 const generation=useRef(0),operation=useRef(false),sessionRef=useRef<DirectCallSession|null>(null),ending=useRef(false);
 // Ringback for the caller: a calling tone (425 Hz, like a phone line) loops while the other person has not answered.
 const ringback=useAudioPlayer(require('../../assets/sounds/ringback.wav'));
 const ringing=!!session&&!connectedToPeer;
 useEffect(()=>{
  try{
   if(ringing){ringback.loop=true;ringback.volume=0.8;void ringback.seekTo(0);ringback.play();}
   else ringback.pause();
  }catch{/* the call works without the tone */}
 },[ringing,ringback]);
 // Name and photo of the other person, for the full-screen call.
 const [peerInfo,setPeerInfo]=useState<{name:string;photo:string|null}>({name:peer,photo:null});
 useEffect(()=>{
  setPeerInfo({name:peer,photo:null});
  if(!auth.token||!PEER.test(peer))return;
  let alive=true;
  void publicSportsProfile(peer,auth.token).then(p=>{
   if(alive)setPeerInfo({name:p.nickname||p.fullName||peer,photo:resolveJynloMedia(p.profilePicUrl)||null});
  }).catch(()=>{});
  return()=>{alive=false;};
 },[peer,auth.token]);
 // Call time starts when the other person is in.
 const [connectedAt,setConnectedAt]=useState<number|null>(null);
 const [members,setMembers]=useState<{username:string;identity:string}[]>([]);
 // Session ownership is updated synchronously in start/accept/end handlers.
 // A delayed React effect must never resurrect an already closed server session.
 const refresh=useCallback(async(version:number)=>{
  if(!auth.token||!validTarget)return;
  try{
   const [status,invitation]=await Promise.all([directCallAvailability(auth.token),pendingDirectCall(auth.token)]);
   if(version!==generation.current)return;
   setAvailable(status.enabled&&status.status==='ready');setProviderStatus(status.status);
   setPending(!group&&invitation&&invitation.caller.toLowerCase()===peer.toLowerCase()?invitation:null);
  }catch(e){if(version===generation.current)setError(e instanceof Error?e.message:t('Não foi possível consultar as chamadas.'));}
  finally{if(version===generation.current)setLoading(false);}
 },[auth.token,peer]);
 useFocusEffect(useCallback(()=>{
  const version=++generation.current;
  // A new screen generation must not inherit a pending action lock.
  operation.current=false;setBusy(false);
  setLoading(true);setError('');setPending(null);setProviderStatus('');setAvailable(false);
  void refresh(version);
  const timer=setInterval(()=>{if(AppState.currentState==='active'&&!operation.current&&!sessionRef.current)void refresh(version);},10000);
  return()=>{
   clearInterval(timer);generation.current++;
   // Discard any in-flight operation from this generation. Its later finally
   // must not unlock actions started when the screen is reopened.
   operation.current=false;
   // Opening another screen keeps the call running (this screen stays mounted
   // underneath). The call only ends on hang up or when this screen is closed.
  };
 },[refresh]));
 useEffect(()=>()=>{
  setActiveCall(null);
  const orphan=sessionRef.current;
  if(orphan){
   sessionRef.current=null;
   if(auth.token)void endDirectCall(orphan.callId,auth.token).catch(()=>{});
  }
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{setActiveCall(session?{peer,media:session.media}:null);},[session?.callId,peer]);
 useEffect(()=>{if(session&&connectedToPeer)setConnectedAt(value=>value??Date.now());else setConnectedAt(null);},[session?.callId,connectedToPeer]);
 // The call takes the whole screen, like WhatsApp: no title bar while it runs or rings.
 useEffect(()=>{
  (navigation as unknown as {setOptions?:(o:{headerShown:boolean})=>void}).setOptions?.({headerShown:!session&&!pending});
 },[navigation,!!session,!!pending]);
 // Minimise: open the app on top of this screen, which stays mounted with the call running.
 const minimize=useCallback(()=>{Keyboard.dismiss();router.push('/');},[router]);
 // Going back would close this screen and the call with it: ask first.
 useEffect(()=>{
  if(!session)return;
  const nav=navigation as unknown as {addListener:(name:'beforeRemove',cb:(event:{preventDefault:()=>void;data:{action:unknown}})=>void)=>()=>void;dispatch:(action:never)=>void};
  return nav.addListener('beforeRemove',event=>{
   if(!sessionRef.current)return;
   event.preventDefault();
   Alert.alert(t('Sair da chamada?'),t('Podes minimizar e continuar a usar a app sem desligar. Voltas à chamada pela barra verde no topo.'),[
    {text:t('Cancelar'),style:'cancel'},
    {text:t('Minimizar'),onPress:minimize},
    {text:t('Terminar e sair'),style:'destructive',onPress:()=>{void hangup().finally(()=>nav.dispatch(event.data.action as never));}},
   ]);
  });
 },[session?.callId,navigation]);
 useEffect(()=>{
  if(!session){setAudioReady(false);return;}
  let active=true;
  setAudioReady(false);
  const startAudio=async()=>{
   if(!liveKitGlobalsRegistered){
    registerGlobals();
    liveKitGlobalsRegistered=true;
   }
   await AudioSession.startAudioSession();
  };
  void startAudio().then(()=>{
   if(!active){void AudioSession.stopAudioSession();return;}
   setAudioReady(true);
  }).catch(e=>{
   if(!active)return;
   setError((e instanceof Error?e.message:t('Não foi possível iniciar o áudio.'))+' '+t('A chamada foi terminada.'));
   const failedSession=sessionRef.current;
   if(failedSession?.callId===session.callId){
    sessionRef.current=null;
    setSession(null);
    if(auth.token)void endDirectCall(failedSession.callId,auth.token).catch(()=>{});
   }
  });
  return()=>{active=false;void AudioSession.stopAudioSession();};
 },[session?.callId,auth.token]);
 useEffect(()=>{
  if(!session||!auth.token){setConnectedToPeer(false);return;}
  let active=true;
  const callId=session.callId;
  let inspectInFlight=false;
  const inspect=async()=>{
   if(inspectInFlight)return;
   inspectInFlight=true;
   try{
    if(group){
     // Group calls: the heartbeat keeps this person in the call and returns who is in it.
     const status=await groupCallHeartbeat(group.kind,group.id,auth.token!);
     if(active&&sessionRef.current?.callId===callId){setConnectedToPeer(true);setMembers(status.members??[]);}
     return;
    }
    const members=await directCallMembers(callId,auth.token!);
    if(active&&sessionRef.current?.callId===callId){setConnectedToPeer(members.participants.length>=2);setMembers(members.participants);}
   }catch(e){
    if(!active||sessionRef.current?.callId!==callId)return;
    // A caller may receive 403 while the invitation is still ringing.
    // Once connected, 403 instead means the session is no longer accessible.
    if(e instanceof ApiError&&e.status===403&&!connectedToPeer)return;
    if(e instanceof ApiError&&[403,404,410].includes(e.status)){
     sessionRef.current=null;setSession(null);setConnectedToPeer(false);
     setError(t('A chamada terminou, expirou ou deixou de estar acessível.'));
    }
   }finally{inspectInFlight=false;}
  };
  void inspect();
  const timer=setInterval(()=>{if(AppState.currentState==='active')void inspect();},8000);
  return()=>{active=false;clearInterval(timer);};
 },[session?.callId,auth.token,connectedToPeer]);
 async function create(media:DirectCallMedia){
  if(operation.current||!auth.token||!available||!validTarget)return;
  setCameraOnJoin(true);
  const version=generation.current;operation.current=true;setBusy(true);setError('');
  try{
   await ensureCallPermissions(media);
   if(version!==generation.current)return;
   const result=group?{...await joinGroupCall(group.kind,group.id,media,auth.token),peer}:await startDirectCall(peer,media,auth.token);
   if(version!==generation.current){void (group?leaveGroupCall(group.kind,group.id,auth.token):endDirectCall(result.callId,auth.token)).catch(()=>{});return;}
   setPending(null);setConnectedToPeer(false);ending.current=false;sessionRef.current=result;setSession(result);
  }catch(e){if(version===generation.current)setError(
   // The server limits repeated calls (10 s between calls, 3 per minute to the same person) to stop ringing someone non-stop.
   e instanceof ApiError&&e.status===429?t('Acabaste de ligar. Espera um minuto antes de voltares a ligar a esta pessoa.')
   :e instanceof Error?e.message:t('Não foi possível iniciar a chamada.'));}
  finally{if(version===generation.current){operation.current=false;setBusy(false);}}
 }
 // Opened from a group chat's call button: join straight away with the chosen media.
 const groupAutoStarted=useRef(false);
 useEffect(()=>{
  if(!group||groupAutoStarted.current||!available||busy||session)return;
  const media=params.media==='video'?'video':'voice';
  groupAutoStarted.current=true;
  void create(media);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[available,busy,session]);
 // A video call can be answered with the camera off; it can be turned on during the call.
 const [cameraOnJoin,setCameraOnJoin]=useState(true);
 // Like WhatsApp: tapping call from a chat rings straight away (no chooser). It is a call with the camera off,
 // which either person can turn on during the call; "video" opens it with the camera already on.
 const directAutoStarted=useRef(false);
 useEffect(()=>{
  if(group||autoAnswer||directAutoStarted.current||!available||busy||session||pending||loading||!validTarget)return;
  directAutoStarted.current=true;
  setCameraOnJoin(params.media==='video');
  void create('video');
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[available,busy,session,pending,loading]);
 useEffect(()=>{
  if(!autoAnswer||!pending||!available||busy||autoAnswered.current===pending.callId)return;
  autoAnswered.current=pending.callId;
  void answer(true,autoAnswer==='video'&&pending.media==='video');
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[autoAnswer,pending?.callId,available,busy]);
 async function answer(accept:boolean,withCamera=true){
  if(operation.current||!auth.token||!pending)return;
  setCameraOnJoin(withCamera);
  const version=generation.current,invitation=pending;
  operation.current=true;setBusy(true);setError('');
  try{
   if(accept){
    await ensureCallPermissions(invitation.media);
    if(version!==generation.current)return;
    const result=await acceptDirectCall(invitation.callId,auth.token);
    if(version!==generation.current){void endDirectCall(result.callId,auth.token).catch(()=>{});return;}
    setConnectedToPeer(true);ending.current=false;sessionRef.current=result;setSession(result);
   }else await declineDirectCall(invitation.callId,auth.token);
   if(version===generation.current)setPending(null);
  }catch(e){if(version===generation.current)setError(e instanceof Error?e.message:t('Não foi possível responder à chamada.'));}
  finally{if(version===generation.current){operation.current=false;setBusy(false);}}
 }
 const hangup=useCallback(async()=>{
  if(ending.current||!sessionRef.current||!auth.token)return;
  ending.current=true;
  const activeSession=sessionRef.current;
  sessionRef.current=null;setSession(null);
  try{if(group)await leaveGroupCall(group.kind,group.id,auth.token);else await endDirectCall(activeSession.callId,auth.token);}
  catch(e){
   // Already over on the server (the other person hung up or it expired): nothing to warn about.
   if(e instanceof ApiError&&(e.status===404||e.status===410))return;
   setError(t('A ligação terminou neste dispositivo, mas não foi possível confirmar o fim da chamada no servidor.'));
  }
  finally{ending.current=false;}
 },[auth.token]);
 if(!auth.token||!validTarget)return <Page><Message tone="error">{t('Inicia sessão e escolhe um contacto válido para realizar chamadas.')}</Message><Button title={t('Voltar')} secondary onPress={()=>router.back()}/></Page>;
 // During a call the screen takes the whole screen; the chat sheet sits above the keyboard.
 if(session)return <View style={styles.fullScreen}>
  {audioReady?<LiveKitRoom key={session.callId} serverUrl={session.serverUrl} token={session.token}
   connect audio video={session.media==='video'&&cameraOnJoin} onDisconnected={()=>{void hangup();}}
   onError={e=>{setError(t('Falha ao ligar ao LiveKit: {v}',{v:e.message}));void hangup();}}>
    <MediaControls media={session.media} cameraStartsOff={!cameraOnJoin} peer={peer} self={auth.username||''} token={auth.token}
     peerName={peerInfo.name} peerPhoto={peerInfo.photo} connected={connectedToPeer} connectedAt={connectedAt} callId={session.callId} members={members}
     peerUnreachable={session.peerReachable===false}
     onHangup={()=>{void hangup();}} onMinimize={minimize}/>
   </LiveKitRoom>:<CallingFrame name={peerInfo.name} photo={peerInfo.photo} status={t('A preparar o áudio da chamada…')} error={error}
    actions={<RoundButton icon="hangup" label={t('Terminar chamada')} danger onPress={()=>{void hangup();}}/>}/>}
 </View>;
 // Someone is calling: the whole screen, their photo and two round buttons.
 if(pending)return <View style={styles.fullScreen}>
  <CallingFrame name={peerInfo.name} photo={peerInfo.photo} error={error}
   status={t('Chamada a entrar…')}
   extra={pending.media==='video'?<Pressable accessibilityRole="button" disabled={busy||!available} onPress={()=>{void answer(true,true);}} style={styles.textAction}>
    <Text maxFontSizeMultiplier={1.3} style={styles.textActionText}>{t('Atender com câmara')}</Text></Pressable>:null}
   actions={<>
    <RoundButton icon="hangup" label={t('Recusar chamada')} danger disabled={busy} onPress={()=>{void answer(false);}}/>
    <RoundButton icon="microphone" accept label={busy?t('A ligar…'):t('Atender')}
     disabled={busy||!available} onPress={()=>{void answer(true,false);}}/>
   </>}/>
 </View>;
 return <Page><DemoBanner/><Eyebrow>{t('CHAMADAS PRIVADAS')}</Eyebrow>
  <Text style={styles.heading}>{t('Chamada com {a}',{a:peer})}</Text>
  {loading?<Loader/>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {!loading&&!available?<Message>{t('As chamadas estão indisponíveis neste momento ({a}). O chat continua disponível.',{a:providerStatus||t('sem ligação ao servidor')})}</Message>:null}
  {available?<View style={styles.mediaPanel}>
   <Button title={busy?t('A iniciar…'):t('Chamada de voz')} disabled={busy} onPress={()=>{void create('voice');}}/>
   <Button title={t('Chamada de vídeo')} secondary disabled={busy} onPress={()=>{void create('video');}}/>
  </View>:null}
  <Button title={t('Voltar ao chat')} secondary onPress={()=>router.back()}/>
 </Page>;
}
function RoundButton({icon,label,onPress,danger=false,accept=false,disabled=false}:{icon:React.ComponentProps<typeof JynloIcon>['name'];label:string;onPress:()=>void;danger?:boolean;accept?:boolean;disabled?:boolean}){
 return <View style={styles.roundButtonCell}>
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
   style={({pressed})=>[styles.roundBig,danger&&styles.roundDanger,accept&&styles.roundAccept,(pressed||disabled)&&{opacity:.7}]}>
   <View style={danger?styles.hangupIcon:undefined}><JynloIcon name={icon} size={30} color={C.white}/></View>
  </Pressable>
  <Text maxFontSizeMultiplier={1.3} style={styles.roundLabel}>{label}</Text>
 </View>;
}
/** Ringing and connecting: the person's photo large in the middle, round buttons at the bottom. */
function CallingFrame({name,photo,status,actions,extra,error}:{name:string;photo:string|null;status:string;actions:React.ReactNode;extra?:React.ReactNode;error?:string}){
 const insets=useSafeAreaInsets();
 return <View style={[styles.callRoot,{paddingTop:insets.top+40,paddingBottom:insets.bottom+30}]}>
  <View style={styles.callCentre}>
   <PeerAvatar name={name} photo={photo} size={132} ring/>
   <Text maxFontSizeMultiplier={1.3} style={styles.callName}>{name}</Text>
   <Text maxFontSizeMultiplier={1.3} style={styles.callStatus}>{status}</Text>
   {error?<View style={{alignSelf:'stretch',paddingHorizontal:20}}><Message tone="error">{error}</Message></View>:null}
  </View>
  {extra}
  <View style={styles.ringActions}>{actions}</View>
 </View>;
}
const styles=StyleSheet.create({
 heading:{fontSize:22,fontWeight:'900',color:C.white},
 note:{fontSize:13,color:C.muted,lineHeight:19},
 mediaPanel:{gap:12,padding:12,borderWidth:1,borderColor:C.border,borderRadius:18,backgroundColor:C.surface},
 fullScreen:{flex:1,backgroundColor:tc('#020D12')},
 callRoot:{flex:1,backgroundColor:tc('#06222C'),overflow:'hidden'},
 video:{width:'100%',height:'100%'},
 callCentre:{flex:1,alignItems:'center',justifyContent:'center',gap:12,paddingHorizontal:24},
 peerAvatar:{overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:tc('#125C6B')},
 peerAvatarRing:{borderWidth:3,borderColor:C.mint},
 peerAvatarText:{color:tc('#9FF5DC'),fontWeight:'900'},
 callName:{color:C.white,fontSize:24,fontWeight:'900',textAlign:'center'},
 callStatus:{color:tc('#CFE7EA'),fontSize:15,fontWeight:'700',textAlign:'center'},
 callUnreachable:{color:tc('#FFE2A8'),fontSize:14,fontWeight:'600',textAlign:'center',marginTop:14,marginHorizontal:28,lineHeight:20},
 pip:{position:'absolute',borderRadius:14,overflow:'hidden',borderWidth:2,borderColor:C.white,backgroundColor:tc('#021017')},
 callTop:{position:'absolute',top:0,left:0,right:0,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,paddingBottom:16,backgroundColor:tc('rgba(0,0,0,0.38)')},
 topIcon:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 topName:{color:C.white,fontSize:16,fontWeight:'900'},
 topStatus:{color:tc('#CFE7EA'),fontSize:12,fontWeight:'700',marginTop:1},
 callBar:{position:'absolute',left:0,right:0,bottom:0,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:14,paddingTop:16,backgroundColor:tc('rgba(0,0,0,0.30)')},
 round:{width:56,height:56,borderRadius:28,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(255,255,255,0.18)')},
 roundOff:{backgroundColor:C.white},
 roundDanger:{backgroundColor:tc('#E24B4A')},
 roundAccept:{backgroundColor:tc('#1FB872')},
 hangupIcon:{transform:[{rotate:'135deg'}]},
 roundBig:{width:72,height:72,borderRadius:36,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(255,255,255,0.18)')},
 roundButtonCell:{alignItems:'center',gap:8,width:120},
 roundLabel:{color:C.white,fontSize:12,fontWeight:'700',textAlign:'center'},
 ringActions:{flexDirection:'row',justifyContent:'space-evenly',alignItems:'flex-start',paddingHorizontal:20},
 textAction:{alignSelf:'center',minHeight:44,justifyContent:'center',paddingHorizontal:18,marginBottom:18,borderRadius:22,borderWidth:1,borderColor:tc('rgba(255,255,255,0.35)')},
 textActionText:{color:C.white,fontWeight:'800',fontSize:14},
 callError:{position:'absolute',left:14,right:14},
 chatSheet:{position:'absolute',left:0,right:0,gap:6,paddingHorizontal:10,paddingTop:6,paddingBottom:10,
  borderTopLeftRadius:22,borderTopRightRadius:22,backgroundColor:tc('rgba(4,22,30,0.97)')},
 sheetHead:{height:30,alignItems:'center',justifyContent:'center'},
 grabber:{width:44,height:5,borderRadius:3,backgroundColor:tc('rgba(255,255,255,0.35)')},
 sheetClose:{position:'absolute',right:4,top:0,width:36,height:36,alignItems:'center',justifyContent:'center'},
 grid:{flex:1,flexDirection:'row',flexWrap:'wrap',gap:2,backgroundColor:tc('#020D12')},
 tile:{overflow:'hidden',backgroundColor:tc('#0B2E38')},
 tileEmpty:{flex:1,alignItems:'center',justifyContent:'center'},
 tileName:{position:'absolute',left:8,bottom:8,color:C.white,fontSize:12,fontWeight:'800',paddingHorizontal:7,paddingVertical:3,borderRadius:7,backgroundColor:tc('rgba(0,0,0,0.45)')},
 addSheet:{paddingHorizontal:16,gap:10},
 addTitle:{color:C.white,fontSize:18,fontWeight:'900'},
 addHint:{color:tc('#A9C9CE'),fontSize:12,lineHeight:17},
 typingBar:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,minHeight:40,borderRadius:12,backgroundColor:tc('#0B4147')},
 typingDot:{width:8,height:8,borderRadius:4,backgroundColor:C.mint},
 typingBarText:{color:C.white,fontSize:12,fontWeight:'800',flexShrink:1},
});
