import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {VideoView,useVideoPlayer} from 'expo-video';
import {t} from '../lib/i18n';
import {tc} from '../lib/theme-mode';
import {C} from '../lib/theme';
import {Glyph} from './Glyph';

const clock=(sec:number)=>{const s=Math.max(0,Math.floor(sec||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

/**
 * A chat video played inside its message, like WhatsApp. Our own buttons (not the native
 * controls) so the message bubble's long-press for reactions never swallows the taps.
 * Only ever given the local cached file, never the authenticated URL.
 */
export default function ChatInlineVideo({uri,onFullScreen,autoPlay=true}:{uri:string;onFullScreen:()=>void;autoPlay?:boolean}){
 const player=useVideoPlayer({uri},p=>{p.loop=false;if(autoPlay)p.play();});
 const [playing,setPlaying]=useState(autoPlay);
 const [time,setTime]=useState({now:0,total:0});
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const a=player.addListener('playingChange',({isPlaying})=>setPlaying(isPlaying));
  const b=player.addListener('statusChange',({status})=>{if(status==='error')setFailed(true);});
  const c=player.addListener('playToEnd',()=>{setPlaying(false);try{player.currentTime=0;}catch{}});
  const tick=setInterval(()=>{try{setTime({now:player.currentTime||0,total:player.duration||0});}catch{}},250);
  return()=>{a.remove();b.remove();c.remove();clearInterval(tick);};
 },[player]);
 const toggle=()=>{try{if(player.playing)player.pause();else player.play();}catch{}};
 const progress=time.total>0?Math.min(1,time.now/time.total):0;
 return <View style={styles.box}>
  <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false}/>
  {failed?<View style={styles.center}><Text style={styles.err}>{t('Não foi possível reproduzir este vídeo.')}</Text></View>:
  <Pressable testID="chat-inline-video-toggle" accessibilityRole="button" accessibilityLabel={playing?t('Pausar vídeo'):t('Reproduzir vídeo')}
   onPress={toggle} style={styles.center}>
   {!playing?<View style={styles.play}><Glyph name="play" size={30} color={tc('#06231F')}/></View>:null}
  </Pressable>}
  <View style={styles.bar}>
   <Text style={styles.time}>{clock(time.now)} / {clock(time.total)}</Text>
   <View style={styles.track}><View style={[styles.fill,{width:`${progress*100}%`}]}/></View>
   <Pressable testID="chat-inline-video-fullscreen" accessibilityRole="button" accessibilityLabel={t('Ver vídeo em ecrã inteiro')} hitSlop={10}
    onPress={()=>{try{player.pause();}catch{}onFullScreen();}}>
    <Glyph name="expand-outline" size={18} color="#fff"/></Pressable>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 box:{width:260,maxWidth:'100%',height:220,borderRadius:12,overflow:'hidden',backgroundColor:'#000'},
 video:{width:'100%',height:'100%'},
 center:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'},
 play:{width:58,height:58,borderRadius:29,backgroundColor:C.mint,alignItems:'center',justifyContent:'center',paddingLeft:4},
 err:{color:'#fff',textAlign:'center',padding:16},
 bar:{position:'absolute',left:0,right:0,bottom:0,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:7,backgroundColor:'rgba(0,0,0,.45)'},
 time:{color:'#fff',fontSize:11,fontVariant:['tabular-nums']},
 track:{flex:1,height:3,borderRadius:2,backgroundColor:'rgba(255,255,255,.3)',overflow:'hidden'},
 fill:{height:3,backgroundColor:C.mint},
});
