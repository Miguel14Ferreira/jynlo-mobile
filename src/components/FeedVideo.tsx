import {tc} from '../lib/theme-mode';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {mediaRequestSource} from '../lib/protected-media-source';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {Glyph} from './Glyph';
import {useFeedSound,useFeedVideoActive} from '../lib/feed-video-focus';
import {VideoView,useVideoPlayer} from 'expo-video';

/** Loaded only for an actual feed/story video, never at tab startup. */
export default function FeedVideo({uri,story=false,paused=false,muted=false,onEnd,onReady,onPlaybackError,autoPlay=false,fill=false}:{uri:string;story?:boolean;paused?:boolean;muted?:boolean;autoPlay?:boolean;fill?:boolean;onEnd?:()=>void;onReady?:()=>void;onPlaybackError?:()=>void}){
 const {token}=useAuth();
 const source=useMemo(()=>mediaRequestSource(uri,token),[uri,token]);
 // Post videos behave like Instagram: loop, start on their own without sound while on screen,
 // a tap turns the sound on or off, holding pauses. Chat videos keep the full player controls.
 const insta=!story&&!fill;
 const onScreen=useFeedVideoActive();
 const [soundOn,setSoundOn]=useFeedSound();
 const [screenFocused,setScreenFocused]=useState(true);
 const [held,setHeld]=useState(false);
 const [progress,setProgress]=useState(0);
 const view=useRef<VideoView|null>(null);
 useFocusEffect(useCallback(()=>{setScreenFocused(true);return()=>setScreenFocused(false);},[]));
 const player=useVideoPlayer(source,p=>{
  // Stories must advance when playback finishes, not loop forever; post videos loop.
  p.loop=insta;
  if(insta){p.muted=true;p.timeUpdateEventInterval=0.25;}
  if(story){p.muted=muted;p.play();}
  else if(autoPlay)p.play();
 });
 const ended=useRef(false);
 const readyOnce=useRef(false);
 const [videoFailed,setVideoFailed]=useState(false);
 // A protected media URL can be the same across accounts; playback state cannot.
 useEffect(()=>{ended.current=false;readyOnce.current=false;setVideoFailed(false);},[uri,token]);
 useEffect(()=>{
  if(!story)return;
  if(player.status==='readyToPlay'&&!readyOnce.current){readyOnce.current=true;onReady?.();}
  const listener=player.addListener('statusChange',({status})=>{
   if(status==='readyToPlay'&&!readyOnce.current){readyOnce.current=true;onReady?.();}
   if(status==='error'){
    setVideoFailed(true);onPlaybackError?.();
   }
  });
  return ()=>listener.remove();
 },[player,story,onReady,onPlaybackError]);
 useEffect(()=>{
  if(!story||!onEnd)return;
  const subscription=player.addListener('playToEnd',()=>{
   if(ended.current)return;
   ended.current=true;
   onEnd();
  });
  return ()=>subscription.remove();
 },[player,story,onEnd]);
 useEffect(()=>{if(story){if(paused)player.pause();else player.play();}},[paused,story,player]);
 useEffect(()=>{if(story)player.muted=muted;},[muted,story,player]);
 const shouldPlay=insta&&onScreen&&screenFocused&&!held;
 useEffect(()=>{
  if(!insta)return;
  try{if(shouldPlay)player.play();else player.pause();}catch{/* player already released */}
 },[insta,shouldPlay,player]);
 useEffect(()=>{if(insta)try{player.muted=!soundOn;}catch{/* released */}},[insta,soundOn,player]);
 useEffect(()=>{
  if(!insta)return;
  const sub=player.addListener('timeUpdate',({currentTime})=>{
   const duration=player.duration||0;
   setProgress(duration>0?Math.min(1,currentTime/duration):0);
  });
  const failed=player.addListener('statusChange',({status})=>{if(status==='error')setVideoFailed(true);});
  return()=>{sub.remove();failed.remove();};
 },[insta,player]);
 return <View style={story||fill?styles.storyVideo:styles.postVideo}>
  <VideoView ref={view} player={player} style={styles.videoFill}
   contentFit="contain" nativeControls={!story&&!insta}/>
  {insta?<>
   <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
    accessibilityLabel={soundOn?t('Desligar o som do vídeo'):t('Ligar o som do vídeo')}
    accessibilityHint={t('Mantém premido para pausar.')}
    onPress={()=>setSoundOn(!soundOn)} onLongPress={()=>setHeld(true)} onPressOut={()=>setHeld(false)} delayLongPress={220}/>
   <Pressable style={[styles.chip,styles.chipLeft]} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Ver o vídeo em ecrã inteiro')}
    onPress={()=>{void view.current?.enterFullscreen?.();}}>
    <Glyph name="expand-outline" size={16} color="#fff"/>
   </Pressable>
   <View pointerEvents="none" style={[styles.chip,styles.chipRight]}>
    <Glyph name={soundOn?'volume-high':'volume-mute'} size={16} color="#fff"/>
   </View>
   <View pointerEvents="none" style={styles.track}><View style={[styles.bar,{width:`${Math.round(progress*1000)/10}%`}]}/></View>
  </>:null}
  {videoFailed?<View style={styles.videoError}><Text style={styles.videoErrorText}>{t('Não foi possível reproduzir este vídeo.')}</Text></View>:null}
 </View>;
}
const styles=StyleSheet.create({
 videoFill:{width:'100%',height:'100%'},
 videoError:{...StyleSheet.absoluteFill,backgroundColor:tc('#06131D'),alignItems:'center',justifyContent:'center',padding:20},
 videoErrorText:{color:tc('#fff'),textAlign:'center',fontSize:14},
 storyVideo:{width:'100%',height:'100%'},
 chip:{position:'absolute',bottom:12,width:30,height:30,borderRadius:15,backgroundColor:'rgba(0,0,0,.55)',alignItems:'center',justifyContent:'center'},
 chipLeft:{left:12},chipRight:{right:12},
 track:{position:'absolute',left:0,right:0,bottom:0,height:3,backgroundColor:'rgba(255,255,255,.22)',borderBottomLeftRadius:12,borderBottomRightRadius:12,overflow:'hidden'},
 bar:{height:3,backgroundColor:'#fff'},
 postVideo:{width:'100%',height:300,borderRadius:12,backgroundColor:tc('#020A10')}
});
