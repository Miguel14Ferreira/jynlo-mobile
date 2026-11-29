import React,{useEffect,useRef,useState} from 'react';
import {PanResponder,Pressable,StyleSheet,Text,View,type LayoutChangeEvent} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';

/** Instagram-style Story stickers. Positions are percentages of the Story frame (same as the web). */
export type StorySticker={
 type:'TEXT'|'COUNTDOWN'|'GAME'|'MENTION'|'POLL'|'QUESTION';x:number;y:number;rotation?:number;scale?:number;
 color?:string;style?:string;text?:string;endsAt?:string;sessionId?:number;username?:string;options?:string[];
};
export const STICKER_COLORS:Record<string,string>={white:'#FFFFFF',black:'#111111',mint:'#3DCDA5',yellow:'#F5C542',red:'#F2564B',blue:'#4C8DF6'};

export function parseStickers(raw:unknown):StorySticker[]{
 if(typeof raw!=='string'||!raw)return [];
 try{
  const list:unknown=JSON.parse(raw);
  if(!Array.isArray(list))return [];
  return list.filter((s):s is StorySticker=>!!s&&typeof s==='object'&&['TEXT','COUNTDOWN','GAME','MENTION','POLL','QUESTION'].includes((s as StorySticker).type))
   .map(s=>({...s,x:Number.isFinite(s.x)?Math.min(100,Math.max(0,s.x)):50,y:Number.isFinite(s.y)?Math.min(100,Math.max(0,s.y)):50}));
 }catch{return [];}
}

export type StickerInteraction={
 polls?:Array<{index:number;counts:number[];myVote:number|null}>;answered?:number[];
 isAuthor?:boolean;answerCount?:(index:number)=>number;
 onVote?:(index:number,option:number)=>void;onAnswer?:(index:number)=>void;onShowAnswers?:(index:number)=>void;
};

export function countdownLabel(endsAt:string|undefined,now=Date.now()):string{
 const end=Date.parse(endsAt||'');
 if(!Number.isFinite(end))return '';
 let left=Math.max(0,Math.floor((end-now)/1000));
 if(left===0)return t('Terminou');
 const d=Math.floor(left/86400);left-=d*86400;const h=Math.floor(left/3600);left-=h*3600;const m=Math.floor(left/60);
 return d>0?`${d}d ${h}h`:h>0?`${h}h ${m}m`:`${m}m`;
}

function PollBody({s,index,editable,ui}:{s:StorySticker;index:number;editable:boolean;ui:StickerInteraction}){
 const result=ui.polls?.find(p=>p.index===index);
 const total=result?(result.counts[0]||0)+(result.counts[1]||0):0;
 const voted=result?.myVote!=null||!!ui.isAuthor;
 return <View style={[styles.card,{backgroundColor:'rgba(255,255,255,.96)',minWidth:200}]}>
  <Text style={[styles.cardBody,{color:'#111'}]}>{s.text}</Text>
  {(s.options||[]).slice(0,2).map((option,i)=>{
   const pct=total?Math.round((result?.counts[i]||0)*100/total):0;
   return <Pressable key={i} accessibilityRole="button" disabled={editable||!ui.onVote}
    accessibilityLabel={voted?t('{option}: {pct}%',{option,pct}):t('Votar em {option}',{option})}
    onPress={()=>ui.onVote?.(index,i)} style={[styles.option,result?.myVote===i&&styles.optionMine]}>
    {voted?<View style={[styles.optionFill,{width:`${pct}%`}]}/>:null}
    <Text style={styles.optionText}>{option}{voted?`  ${pct}%`:''}</Text>
   </Pressable>;})}
  {voted&&total?<Text style={styles.cardFoot}>{t('{n} votos',{n:total})}</Text>:null}
 </View>;
}

function QuestionBody({s,index,editable,ui}:{s:StorySticker;index:number;editable:boolean;ui:StickerInteraction}){
 const answered=ui.answered?.includes(index);
 return <View style={[styles.card,{backgroundColor:'rgba(255,255,255,.96)',minWidth:200}]}>
  <Text style={[styles.cardBody,{color:'#111'}]}>{s.text}</Text>
  {ui.isAuthor?<Pressable accessibilityRole="button" disabled={editable} onPress={()=>ui.onShowAnswers?.(index)} style={styles.option}>
    <Text style={styles.optionText}>{t('Ver respostas ({n})',{n:ui.answerCount?.(index)??0})}</Text></Pressable>
   :<Pressable accessibilityRole="button" disabled={editable||!ui.onAnswer} onPress={()=>ui.onAnswer?.(index)} style={styles.option}>
    <Text style={[styles.optionText,{color:'#777'}]}>{answered?t('Respondido · responder outra vez'):t('Escreve a tua resposta')}</Text></Pressable>}
 </View>;
}

function StickerBody({s,now}:{s:StorySticker;now:number}){
 const fg=STICKER_COLORS[s.color||'white']||'#FFFFFF';
 const dark=s.color==='white'||s.color==='yellow'||s.color==='mint';
 if(s.type==='COUNTDOWN')return <View style={[styles.card,{backgroundColor:'rgba(255,255,255,.94)'}]}>
  <Text style={styles.cardTitle} numberOfLines={1}>{s.text}</Text>
  <Text maxFontSizeMultiplier={1.3} style={[styles.cardBig,{color:'#111'}]}>{countdownLabel(s.endsAt,now)}</Text>
 </View>;
 if(s.type==='GAME')return <View style={[styles.card,{backgroundColor:C.mint}]}>
  <Text style={[styles.cardTitle,{color:'#04211b'}]}>⚽ {t('Jogo na Jynlo')}</Text>
  {s.text?<Text style={[styles.cardBody,{color:'#04211b'}]} numberOfLines={2}>{s.text}</Text>:null}
  <Text style={[styles.cardAction,{color:'#04211b'}]}>{t('Ver jogo')} ›</Text>
 </View>;
 if(s.type==='MENTION')return <View style={[styles.pill,{backgroundColor:'rgba(255,255,255,.94)'}]}>
  <Text style={[styles.mention]}>@{s.username}</Text>
 </View>;
 return <View style={[styles.pill,s.style==='plain'?null:{backgroundColor:dark?'rgba(2,10,16,.7)':'rgba(255,255,255,.9)'}]}>
  <Text style={[styles.text,{color:fg}]}>{s.text}</Text>
 </View>;
}

/**
 * Draws stickers over a Story. Viewers can open a game or a profile; in the editor each sticker can be
 * dragged, and a tap asks to remove it.
 */
export function StoryStickersLayer({stickers,editable,onChange,onOpenGame,onOpenProfile,onRemove,interaction}:{
 stickers:StorySticker[];editable?:boolean;onChange?:(next:StorySticker[])=>void;
 onOpenGame?:(sessionId:number)=>void;onOpenProfile?:(username:string)=>void;onRemove?:(index:number)=>void;
 interaction?:StickerInteraction;
}){
 const [size,setSize]=useState({w:0,h:0});
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{
  if(!stickers.some(s=>s.type==='COUNTDOWN'))return;
  const id=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(id);
 },[stickers]);
 const onLayout=(e:LayoutChangeEvent)=>setSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height});
 if(!stickers.length)return null;
 return <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={onLayout}>
  {size.w>0?stickers.map((s,i)=><Draggable key={i} s={s} index={i} size={size} editable={!!editable}
    onMove={next=>onChange?.(stickers.map((it,j)=>j===i?{...it,...next}:it))}
    onPress={()=>{
     if(editable){onRemove?.(i);return;}
     if(s.type==='GAME'&&s.sessionId)onOpenGame?.(s.sessionId);
     else if(s.type==='MENTION'&&s.username)onOpenProfile?.(s.username);
    }}>
    {s.type==='POLL'?<PollBody s={s} index={i} editable={!!editable} ui={interaction||{}}/>
     :s.type==='QUESTION'?<QuestionBody s={s} index={i} editable={!!editable} ui={interaction||{}}/>
     :<StickerBody s={s} now={now}/>}
   </Draggable>):null}
 </View>;
}

function Draggable({s,index,size,editable,onMove,onPress,children}:{s:StorySticker;index:number;size:{w:number;h:number};
 editable:boolean;onMove:(next:Partial<StorySticker>)=>void;onPress:()=>void;children:React.ReactNode}){
 const [live,setLive]=useState({dx:0,dy:0,scale:1,rotation:0});
 const latest=useRef({s,size,onMove,onPress});latest.current={s,size,onMove,onPress};
 const pinch=useRef<{dist:number;angle:number}|null>(null);
 const twoFingers=(e:{nativeEvent:{touches:ReadonlyArray<{pageX:number;pageY:number}>}})=>{
  const [a,b]=e.nativeEvent.touches;if(!a||!b)return null;
  return {dist:Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY),angle:Math.atan2(b.pageY-a.pageY,b.pageX-a.pageX)*180/Math.PI};
 };
 const responder=useRef(PanResponder.create({
  onStartShouldSetPanResponder:()=>editable||!(latest.current.s.type==='POLL'||latest.current.s.type==='QUESTION'),
  onPanResponderGrant:()=>{pinch.current=null;},
  onPanResponderMove:(e,g)=>{
   if(!editable)return;
   const two=twoFingers(e);
   if(two){
    if(!pinch.current)pinch.current=two;
    // Two fingers: resize and rotate, like Instagram.
    setLive({dx:0,dy:0,scale:two.dist/Math.max(1,pinch.current.dist),rotation:two.angle-pinch.current.angle});
    return;
   }
   if(!pinch.current)setLive(v=>({...v,dx:g.dx,dy:g.dy}));
  },
  onPanResponderRelease:(_,g)=>{
   const {s:cur,size:sz,onMove:move,onPress:press}=latest.current;
   setLive(current=>{
    if(editable&&pinch.current){
     const scale=Math.min(3,Math.max(.5,(cur.scale||1)*current.scale));
     const rotation=Math.max(-180,Math.min(180,((cur.rotation||0)+current.rotation+540)%360-180));
     move({scale,rotation});
    }else if(editable&&(Math.abs(g.dx)>6||Math.abs(g.dy)>6)){
     move({x:Math.min(100,Math.max(0,cur.x+g.dx/sz.w*100)),y:Math.min(100,Math.max(0,cur.y+g.dy/sz.h*100))});
    }else press();
    return {dx:0,dy:0,scale:1,rotation:0};
   });
   pinch.current=null;
  },
  onPanResponderTerminationRequest:()=>false
 })).current;
 const left=s.x/100*size.w+live.dx,top=s.y/100*size.h+live.dy;
 const label=s.type==='GAME'?t('Ver jogo'):s.type==='MENTION'?'@'+(s.username||''):s.text||'';
 return <View accessible accessibilityRole={editable?'button':s.type==='GAME'||s.type==='MENTION'?'link':'text'}
  accessibilityLabel={editable?t('Autocolante {n}: arrasta para mover, dois dedos para rodar e mudar o tamanho, toca para remover',{n:index+1}):label}
  {...responder.panHandlers}
  style={[styles.anchor,{left,top,transform:[{translateX:-60},{translateY:-22},{rotate:((s.rotation||0)+live.rotation)+'deg'},{scale:(s.scale||1)*live.scale}]}]}>
  {children}
 </View>;
}

const styles=StyleSheet.create({
 anchor:{position:'absolute',minWidth:120,alignItems:'center'},
 pill:{paddingHorizontal:12,paddingVertical:7,borderRadius:12,maxWidth:260},
 text:{fontSize:20,fontWeight:'900',textAlign:'center'},
 mention:{fontSize:18,fontWeight:'900',color:'#7B2FF7'},
 card:{paddingHorizontal:14,paddingVertical:10,borderRadius:16,minWidth:150,maxWidth:240,alignItems:'center',gap:2},
 cardTitle:{fontSize:13,fontWeight:'900',color:'#333',textTransform:'uppercase',letterSpacing:.5},
 cardBig:{fontSize:26,fontWeight:'900'},
 cardBody:{fontSize:15,fontWeight:'800',textAlign:'center'},
 cardAction:{fontSize:13,fontWeight:'900',marginTop:2},
 cardFoot:{fontSize:12,color:'#555',fontWeight:'700'},
 option:{alignSelf:'stretch',minHeight:40,borderRadius:12,backgroundColor:'#EEF1F2',justifyContent:'center',paddingHorizontal:12,overflow:'hidden',marginTop:6},
 optionMine:{borderWidth:2,borderColor:'#3DCDA5'},
 optionFill:{position:'absolute',left:0,top:0,bottom:0,backgroundColor:'rgba(61,205,165,.35)'},
 optionText:{color:'#111',fontWeight:'900',fontSize:15,textAlign:'center'},
});
