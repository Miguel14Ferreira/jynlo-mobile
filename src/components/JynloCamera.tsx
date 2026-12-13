import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Linking,Modal,PanResponder,Pressable,StyleSheet,Text,View} from 'react-native';
import {CameraView,useCameraPermissions,useMicrophonePermissions,type CameraType} from 'expo-camera';
import type {ImagePickerAsset} from 'expo-image-picker';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {JynloIcon} from './JynloIcon';

/**
 * The app's own camera. The phone's camera app saves selfies un-mirrored (Samsung, for example), so the photo
 * came out the other way round from what you saw. Here the selfie is saved exactly as it looks on the screen,
 * the same everywhere in the app (posts, chats, Stories, teams).
 */
/** Accepts the same options the screens already passed to the image picker camera. */
export type JynloCameraOptions={allowVideo?:boolean;videoMaxDuration?:number;quality?:number;front?:boolean;
 mediaTypes?:string|string[];exif?:boolean;base64?:boolean;cameraType?:unknown;allowsEditing?:boolean;aspect?:[number,number];
 /** Stories: like Instagram, a gallery button and a swipe up open the phone's photo picker (no broad gallery permission). */
 gallery?:boolean};
export type JynloCameraResult={canceled:false;assets:ImagePickerAsset[]}|{canceled:true;assets:null};

type Request={options:JynloCameraOptions;resolve:(r:JynloCameraResult)=>void};
let pending:Request|null=null;
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(l=>l());

/** Same result shape as the image picker camera, so screens only swap the function. */
export function launchJynloCamera(options:JynloCameraOptions={}):Promise<JynloCameraResult>{
 if(pending){pending.resolve({canceled:true,assets:null});}
 const media=Array.isArray(options.mediaTypes)?options.mediaTypes:options.mediaTypes?[options.mediaTypes]:[];
 const allowVideo=options.allowVideo??media.some(m=>String(m).toLowerCase().startsWith('video'));
 const front=options.front??String(options.cameraType??'').toLowerCase()==='front';
 return new Promise(resolve=>{pending={options:{...options,allowVideo,front},resolve};notify();});
}

async function fileSize(uri:string):Promise<number|undefined>{
 try{const {File}=await import('expo-file-system');const f=new File(uri);return f.exists?f.size:undefined;}catch{return undefined;}
}

/** Mounted once at the root of the app. */
export function JynloCameraHost(){
 const [request,setRequest]=useState<Request|null>(pending);
 useEffect(()=>{const l=()=>setRequest(pending);listeners.add(l);return()=>{listeners.delete(l);};},[]);
 if(!request)return null;
 const finish=(r:JynloCameraResult)=>{const current=pending;pending=null;notify();current?.resolve(r);};
 return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>finish({canceled:true,assets:null})} statusBarTranslucent>
  <CameraScreen options={request.options} onDone={finish}/>
 </Modal>;
}

function CameraScreen({options,onDone}:{options:JynloCameraOptions;onDone:(r:JynloCameraResult)=>void}){
 const insets=useSafeAreaInsets();
 const camera=useRef<CameraView|null>(null);
 const [camPermission,requestCam]=useCameraPermissions();
 const [micPermission,requestMic]=useMicrophonePermissions();
 const [facing,setFacing]=useState<CameraType>(options.front?'front':'back');
 const [mode,setMode]=useState<'picture'|'video'>('picture');
 const [recording,setRecording]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [ready,setReady]=useState(false);
 const maxSeconds=Math.max(5,Math.min(options.videoMaxDuration??30,60));
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{if(camPermission&&!camPermission.granted&&camPermission.canAskAgain)void requestCam();},[camPermission,requestCam]);
 useEffect(()=>{
  if(!recording){setElapsed(0);return;}
  const started=Date.now();
  const timer=setInterval(()=>setElapsed(Math.floor((Date.now()-started)/1000)),250);
  return()=>clearInterval(timer);
 },[recording]);
 const cancel=()=>{if(recording)camera.current?.stopRecording();onDone({canceled:true,assets:null});};
 const pickingRef=useRef(false);
 async function pickFromGallery(){
  if(!options.gallery||recording||pickingRef.current)return;
  pickingRef.current=true;
  try{
   const ImagePicker=await import('expo-image-picker');
   const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:options.allowVideo?['images','videos']:['images'],
    quality:options.quality??0.86,exif:false,base64:false,allowsMultipleSelection:false});
   if(!picked.canceled&&picked.assets?.length)onDone({canceled:false,assets:[picked.assets[0]!]});
  }catch{setError(t('Não foi possível abrir a galeria.'));}
  finally{pickingRef.current=false;}
 }
 // Swipe up anywhere on the camera opens the gallery (Stories).
 const swipe=useRef(PanResponder.create({
  onMoveShouldSetPanResponder:(_e,g)=>!!options.gallery&&g.dy<-24&&Math.abs(g.dy)>Math.abs(g.dx)*1.5,
  onPanResponderRelease:(_e,g)=>{if(g.dy<-70)void pickFromGallery();},
 })).current;

 async function shoot(){
  if(!camera.current||busy||!ready)return;
  if(mode==='picture'){
   setBusy(true);setError('');
   try{
    const photo=await camera.current.takePictureAsync({quality:options.quality??0.86,exif:false});
    if(!photo?.uri)throw Error();
    onDone({canceled:false,assets:[{uri:photo.uri,width:photo.width,height:photo.height,type:'image',mimeType:'image/jpeg',
     fileName:'jynlo-camera-'+Date.now()+'.jpg',fileSize:await fileSize(photo.uri)} as ImagePickerAsset]});
   }catch{setError(t('Não foi possível tirar a fotografia. Tenta outra vez.'));}
   finally{setBusy(false);}
   return;
  }
  if(recording){camera.current.stopRecording();return;}
  if(!micPermission?.granted){
   const answer=await requestMic();
   if(!answer.granted){setError(t('Para gravar vídeo com som, autoriza o microfone nas definições.'));return;}
  }
  setError('');setRecording(true);
  try{
   const video=await camera.current.recordAsync({maxDuration:maxSeconds});
   setRecording(false);
   if(!video?.uri)return;
   onDone({canceled:false,assets:[{uri:video.uri,width:0,height:0,type:'video',mimeType:'video/mp4',
    fileName:'jynlo-video-'+Date.now()+'.mp4',fileSize:await fileSize(video.uri),duration:null} as unknown as ImagePickerAsset]});
  }catch{setRecording(false);setError(t('Não foi possível gravar o vídeo. Tenta outra vez.'));}
 }

 if(!camPermission)return <View style={styles.center}><ActivityIndicator color={C.mint}/></View>;
 if(!camPermission.granted)return <View style={[styles.center,{padding:28,gap:14}]}>
  <Text style={styles.permTitle}>{t('A Jynlo precisa da câmara')}</Text>
  <Text style={styles.permText}>{t('Autoriza a câmara para tirares fotografias e gravares vídeos na app.')}</Text>
  <Pressable accessibilityRole="button" style={styles.permButton} onPress={()=>{if(camPermission.canAskAgain)void requestCam();else void Linking.openSettings();}}>
   <Text style={styles.permButtonText}>{camPermission.canAskAgain?t('Autorizar câmara'):t('Abrir definições')}</Text></Pressable>
  <Pressable accessibilityRole="button" onPress={cancel}><Text style={styles.permText}>{t('Cancelar')}</Text></Pressable>
 </View>;

 return <View style={styles.screen} {...(options.gallery?swipe.panHandlers:{})}>
  <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} mode={mode} mirror={facing==='front'}
   videoQuality="720p" videoBitrate={2_500_000}
   onCameraReady={()=>setReady(true)} onMountError={()=>setError(t('Não foi possível abrir a câmara.'))}/>
  <View style={[styles.top,{paddingTop:insets.top+10}]}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar câmara')} onPress={cancel} hitSlop={10} style={styles.round}>
    <JynloIcon name="close" size={24} color={C.white}/></Pressable>
   {recording?<Text style={styles.timer}>● {elapsed}s / {maxSeconds}s</Text>:<View/>}
   <View style={{width:44}}/>
  </View>
  {error?<Text style={styles.error}>{error}</Text>:null}
  <View style={[styles.bottom,{paddingBottom:insets.bottom+22}]}>
   {options.allowVideo&&!recording?<View style={styles.modes}>
    {(['picture','video'] as const).map(m=><Pressable key={m} accessibilityRole="button" accessibilityState={{selected:mode===m}} onPress={()=>setMode(m)} style={[styles.modeChip,mode===m&&styles.modeOn]}>
     <Text style={[styles.modeText,mode===m&&styles.modeTextOn]}>{m==='picture'?t('Fotografia'):t('Vídeo')}</Text></Pressable>)}
   </View>:null}
   {options.gallery&&!recording?<Text style={styles.swipeHint}>{t('⌃ Desliza para cima para a galeria')}</Text>:null}
   <View style={styles.controls}>
    {options.gallery?<Pressable accessibilityRole="button" accessibilityLabel={t('Escolher da galeria')} disabled={recording}
     onPress={()=>{void pickFromGallery();}} style={[styles.round,{width:52,height:52,borderRadius:14}]}>
     <JynloIcon name="gallery" size={24} color={C.white}/></Pressable>:<View style={{width:52}}/>}
    <Pressable accessibilityRole="button" accessibilityLabel={mode==='picture'?t('Tirar fotografia'):recording?t('Parar gravação'):t('Gravar vídeo')}
     disabled={busy||!ready} onPress={()=>{void shoot();}} style={[styles.shutter,mode==='video'&&styles.shutterVideo,(busy||!ready)&&{opacity:.5}]}>
     {recording?<View style={styles.stopSquare}/>:null}
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Virar a câmara')} disabled={recording} onPress={()=>setFacing(f=>f==='front'?'back':'front')} style={[styles.round,{width:52,height:52,borderRadius:26}]}>
     <JynloIcon name="flip-camera" size={24} color={C.white}/></Pressable>
   </View>
  </View>
 </View>;
}

const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#000'},
 center:{flex:1,backgroundColor:C.background,alignItems:'center',justifyContent:'center'},
 top:{position:'absolute',left:0,right:0,top:0,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:16},
 round:{width:44,height:44,borderRadius:22,backgroundColor:'rgba(0,0,0,.45)',alignItems:'center',justifyContent:'center'},
 timer:{color:'#fff',fontWeight:'800',backgroundColor:'rgba(200,30,30,.85)',paddingHorizontal:12,paddingVertical:6,borderRadius:14,overflow:'hidden'},
 error:{position:'absolute',top:120,left:20,right:20,color:'#fff',backgroundColor:'rgba(120,30,30,.9)',padding:12,borderRadius:12,textAlign:'center'},
 bottom:{position:'absolute',left:0,right:0,bottom:0,alignItems:'center',gap:16},
 modes:{flexDirection:'row',gap:8,backgroundColor:'rgba(0,0,0,.45)',padding:4,borderRadius:20},
 modeChip:{paddingHorizontal:14,paddingVertical:7,borderRadius:16},modeOn:{backgroundColor:'#fff'},
 modeText:{color:'#fff',fontWeight:'700',fontSize:13},modeTextOn:{color:'#000'},
 controls:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',width:'100%',paddingHorizontal:36},
 shutter:{width:76,height:76,borderRadius:38,backgroundColor:'#fff',borderWidth:5,borderColor:'rgba(255,255,255,.45)',alignItems:'center',justifyContent:'center'},
 shutterVideo:{backgroundColor:'#E5484D'},
 swipeHint:{color:'#fff',fontSize:12,fontWeight:'700',opacity:.85,textShadowColor:'rgba(0,0,0,.6)',textShadowRadius:4},
 stopSquare:{width:26,height:26,borderRadius:5,backgroundColor:'#fff'},
 permTitle:{color:C.white,fontSize:18,fontWeight:'900',textAlign:'center'},
 permText:{color:C.muted,fontSize:14,textAlign:'center'},
 permButton:{backgroundColor:C.mint,paddingHorizontal:20,minHeight:46,borderRadius:12,justifyContent:'center'},
 permButtonText:{color:C.background,fontWeight:'800'},
});
