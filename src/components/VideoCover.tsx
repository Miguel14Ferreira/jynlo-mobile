import React,{useEffect,useMemo,useState} from 'react';
import {Image,StyleSheet,Text,View,type ImageStyle,type StyleProp} from 'react-native';
import {useVideoPlayer,type VideoThumbnail} from 'expo-video';
import {mediaRequestSource} from '../lib/protected-media-source';
import {Glyph} from './Glyph';

/** "0:06", "1:12". */
export function formatVideoLength(seconds:number):string{
 if(!Number.isFinite(seconds)||seconds<=0)return '';
 const total=Math.round(seconds),m=Math.floor(total/60),s=total%60;
 return m+':'+String(s).padStart(2,'0');
}

/**
 * A still from the video itself (about half a second in) as its cover, with ▶ and the length,
 * like Instagram's profile grid. The player never plays here: it only reads one frame.
 */
export default function VideoCover({uri,token,style}:{uri:string;token:string|null;style?:StyleProp<ImageStyle>}){
 const source=useMemo(()=>mediaRequestSource(uri,token),[uri,token]);
 const player=useVideoPlayer(source,p=>{p.muted=true;p.loop=false;});
 const [cover,setCover]=useState<VideoThumbnail|null>(null);
 const [length,setLength]=useState('');
 useEffect(()=>{
  let alive=true;
  const take=()=>{
   if(player.duration>0)setLength(formatVideoLength(player.duration));
   void player.generateThumbnailsAsync([Math.min(0.5,Math.max(0,(player.duration||1)/2))])
    .then(frames=>{if(alive&&frames?.[0])setCover(frames[0]);}).catch(()=>{});
  };
  const sub=player.addListener('statusChange',({status})=>{if(status==='readyToPlay')take();});
  if(player.status==='readyToPlay')take();
  return()=>{alive=false;sub.remove();};
 },[player]);
 return <View style={styles.box}>
  {cover?<Image source={cover} style={[styles.image,style]} resizeMode="cover"/>:<View style={styles.blank}/>}
  <View pointerEvents="none" style={styles.play}><Glyph name="play" size={14} color="#fff"/></View>
  {length?<View pointerEvents="none" style={styles.length}><Text style={styles.lengthText}>{length}</Text></View>:null}
 </View>;
}

const styles=StyleSheet.create({
 box:{flex:1,backgroundColor:'#020A10'},
 image:{width:'100%',height:'100%'},
 blank:{flex:1,backgroundColor:'#0B2530'},
 play:{position:'absolute',top:7,left:7,width:24,height:24,borderRadius:12,backgroundColor:'rgba(0,0,0,.6)',alignItems:'center',justifyContent:'center'},
 length:{position:'absolute',bottom:6,left:6,paddingHorizontal:6,paddingVertical:2,borderRadius:7,backgroundColor:'rgba(0,0,0,.6)'},
 lengthText:{color:'#fff',fontSize:11,fontWeight:'800'},
});
