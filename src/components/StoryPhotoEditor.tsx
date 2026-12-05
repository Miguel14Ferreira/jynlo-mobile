import React,{forwardRef,useImperativeHandle,useRef,useState} from 'react';
import {Image,PanResponder,Pressable,StyleSheet,Text,View,type GestureResponderEvent} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {captureRef} from 'react-native-view-shot';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';

/** What the Story photo editor can bake into the picture before upload. */
export type StoryPhotoEditorHandle={edited:()=>boolean;capture:()=>Promise<string|null>};
type Stroke={color:string;width:number;d:string};
const COLORS=['#FFFFFF','#111111','#3DCDA5','#F5C542','#F2564B','#4C8DF6'];
/** Simple colour filters, the same on the website: a tinted layer flattened into the photo. */
export const STORY_FILTERS:Array<{id:string;label:string;color:string|null}>=[
 {id:'none',label:'Normal',color:null},{id:'warm',label:'Quente',color:'rgba(255,140,40,0.18)'},
 {id:'cool',label:'Frio',color:'rgba(40,120,255,0.18)'},{id:'night',label:'Noite',color:'rgba(10,20,60,0.35)'},
 {id:'faded',label:'Desbotado',color:'rgba(255,255,255,0.22)'},{id:'gold',label:'Dourado',color:'rgba(230,180,40,0.22)'},
];
const MIN_SCALE=1,MAX_SCALE=4;

function distance(e:GestureResponderEvent){
 const [a,b]=e.nativeEvent.touches;
 if(!a||!b)return 0;
 return Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY);
}

/**
 * Instagram-style basics for a Story photo: pinch to zoom and drag to frame it, mirror a selfie,
 * and draw on top. Only the photo and the drawing are flattened into the uploaded image; the
 * text, location and tags stay as separate Story details, as before.
 */
const StoryPhotoEditor=forwardRef<StoryPhotoEditorHandle,{uri:string;disabled?:boolean;onTouching?:(active:boolean)=>void}>(function StoryPhotoEditor({uri,disabled,onTouching},ref){
 const canvas=useRef<React.ElementRef<typeof View>|null>(null);
 const [mode,setMode]=useState<'move'|'draw'>('move');
 const [mirrored,setMirrored]=useState(false);
 const [scale,setScale]=useState(1),[tx,setTx]=useState(0),[ty,setTy]=useState(0);
 const [strokes,setStrokes]=useState<Stroke[]>([]);
 const [color,setColor]=useState(COLORS[0]!);
 const [filter,setFilter]=useState('none');
 const current=useRef<Stroke|null>(null);
 const [,redraw]=useState(0);
 const gesture=useRef({startScale:1,startTx:0,startTy:0,startDist:0});
 const live=useRef({scale:1,tx:0,ty:0,mode:'move' as 'move'|'draw',color:COLORS[0]!,disabled:false});
 live.current={scale,tx,ty,mode,color,disabled:!!disabled};
 const touching=useRef(onTouching);touching.current=onTouching;

 const responder=useRef(PanResponder.create({
  onStartShouldSetPanResponder:()=>!live.current.disabled,
  onMoveShouldSetPanResponder:()=>!live.current.disabled,
  onPanResponderGrant:e=>{
   touching.current?.(true);
   const l=live.current;
   if(l.mode==='draw'){
    const {locationX:x,locationY:y}=e.nativeEvent;
    current.current={color:l.color,width:6,d:`M${x.toFixed(1)} ${y.toFixed(1)}`};redraw(n=>n+1);return;
   }
   gesture.current={startScale:l.scale,startTx:l.tx,startTy:l.ty,startDist:distance(e)};
  },
  onPanResponderMove:(e,g)=>{
   const l=live.current;
   if(l.mode==='draw'){
    if(!current.current)return;
    const {locationX:x,locationY:y}=e.nativeEvent;
    current.current.d+=` L${x.toFixed(1)} ${y.toFixed(1)}`;redraw(n=>n+1);return;
   }
   const d=distance(e);
   if(d>0){
    if(!gesture.current.startDist)gesture.current.startDist=d;
    const next=Math.min(MAX_SCALE,Math.max(MIN_SCALE,gesture.current.startScale*d/gesture.current.startDist));
    setScale(next);
   }else{
    setTx(gesture.current.startTx+g.dx);setTy(gesture.current.startTy+g.dy);
   }
  },
  onPanResponderTerminate:()=>{touching.current?.(false);current.current=null;},
  onPanResponderRelease:()=>{
   touching.current?.(false);
   if(live.current.mode==='draw'&&current.current){
    const done=current.current;current.current=null;setStrokes(list=>[...list,done]);
   }
  },
  onPanResponderTerminationRequest:()=>false
 })).current;

 const edited=()=>mirrored||scale!==1||tx!==0||ty!==0||strokes.length>0||filter!=='none';
 useImperativeHandle(ref,()=>({
  edited,
  capture:async()=>{
   if(!edited()||!canvas.current)return null;
   return captureRef(canvas.current,{format:'jpg',quality:.9,result:'tmpfile',width:1080});
  }
 }));

 const reset=()=>{setScale(1);setTx(0);setTy(0);};
 return <View style={styles.wrap}>
  <View ref={canvas} collapsable={false} style={styles.canvas} {...responder.panHandlers}>
   <Image source={{uri}} resizeMode="contain" style={[styles.photo,{transform:[{translateX:tx},{translateY:ty},{scale},{scaleX:mirrored?-1:1}]}]}/>
   {STORY_FILTERS.find(f=>f.id===filter)?.color?<View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:STORY_FILTERS.find(f=>f.id===filter)!.color!}]}/>:null}
   <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
    {strokes.map((s,i)=><Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none"/>)}
    {current.current?<Path d={current.current.d} stroke={current.current.color} strokeWidth={current.current.width} strokeLinecap="round" strokeLinejoin="round" fill="none"/>:null}
   </Svg>
  </View>
  <View style={styles.toolbar} pointerEvents="box-none">
   <Tool label={t('Mover e zoom')} on={mode==='move'} onPress={()=>setMode('move')} disabled={disabled}/>
   <Tool label={t('Desenhar')} on={mode==='draw'} onPress={()=>setMode('draw')} disabled={disabled}/>
   <Tool label={t('Espelhar')} on={mirrored} onPress={()=>setMirrored(v=>!v)} disabled={disabled}/>
   <Tool label={t('Filtro: {name}',{name:t(STORY_FILTERS.find(f=>f.id===filter)!.label)})} on={filter!=='none'}
    onPress={()=>setFilter(current=>STORY_FILTERS[(STORY_FILTERS.findIndex(f=>f.id===current)+1)%STORY_FILTERS.length]!.id)} disabled={disabled}/>
   {mode==='move'&&(scale!==1||tx!==0||ty!==0)?<Tool label={t('Repor')} onPress={reset} disabled={disabled}/>:null}
  </View>
  {mode==='draw'?<View style={styles.colors}>
   {COLORS.map(c=><Pressable key={c} accessibilityRole="button" accessibilityLabel={t('Cor do desenho')}
     accessibilityState={{selected:c===color}} onPress={()=>setColor(c)}
     style={[styles.swatch,{backgroundColor:c},c===color&&styles.swatchOn]}/>)}
   {/* Undo sits with the colours, so nothing is hidden behind them. */}
   {strokes.length?<Pressable accessibilityRole="button" accessibilityLabel={t('Anular')} disabled={disabled} hitSlop={8}
     onPress={()=>setStrokes(list=>list.slice(0,-1))} style={styles.undo}><Text style={styles.undoText}>↶</Text></Pressable>:null}
  </View>:null}
 </View>;
});
export default StoryPhotoEditor;

function Tool({label,on,onPress,disabled}:{label:string;on?:boolean;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected:!!on,disabled:!!disabled}} disabled={disabled}
  onPress={onPress} style={[styles.tool,on&&styles.toolOn]}>
  <Text style={[styles.toolText,on&&styles.toolTextOn]}>{label}</Text>
 </Pressable>;
}

const styles=StyleSheet.create({
 wrap:{position:'absolute',top:0,left:0,right:0,bottom:0},
 canvas:{position:'absolute',top:0,left:0,right:0,bottom:0,overflow:'hidden',backgroundColor:'#020A10'},
 photo:{width:'100%',height:'100%'},
 toolbar:{position:'absolute',left:8,right:8,bottom:8,flexDirection:'row',flexWrap:'wrap',gap:6,justifyContent:'center'},
 tool:{minHeight:36,paddingHorizontal:12,borderRadius:18,backgroundColor:'rgba(2,10,16,.72)',justifyContent:'center'},
 toolOn:{backgroundColor:C.mint,borderColor:C.mint},
 toolText:{color:'#FFFFFF',fontWeight:'800',fontSize:13},
 toolTextOn:{color:'#04211b'},
 colors:{position:'absolute',left:8,bottom:8,flexDirection:'row',gap:8,padding:6,borderRadius:19,backgroundColor:'rgba(0,0,0,.45)'},
 undo:{width:30,height:30,borderRadius:15,backgroundColor:'rgba(255,255,255,.18)',alignItems:'center',justifyContent:'center'},undoText:{color:'#fff',fontSize:18,fontWeight:'800'},
 swatch:{width:26,height:26,borderRadius:13,borderWidth:2,borderColor:'rgba(255,255,255,.5)'},
 swatchOn:{borderColor:C.mint,borderWidth:3},
});
