import React,{useMemo,useRef} from 'react';
import {Animated,PanResponder,StyleSheet,View} from 'react-native';
import {t} from '../lib/i18n';
import type {GestureResponderEvent,HostInstance,ImageSourcePropType,LayoutChangeEvent,StyleProp,ViewStyle} from 'react-native';

export const MIN_SCALE=1;
export const MAX_SCALE=4;
const DOUBLE_TAP_MS=280;

type Touch={pageX:number;pageY:number};

/** Distance between the first two fingers. */
export function pinchDistance(touches:readonly Touch[]):number{
 const a=touches[0],b=touches[1];
 if(!a||!b)return 0;
 const dx=a.pageX-b.pageX,dy=a.pageY-b.pageY;
 return Math.sqrt(dx*dx+dy*dy);
}

export function clampScale(value:number):number{
 return Math.max(MIN_SCALE,Math.min(MAX_SCALE,value));
}

/** Middle point between the first two fingers (page coordinates). */
export function pinchCenter(touches:readonly Touch[]):{x:number;y:number}{
 const a=touches[0];
 if(!a)return {x:0,y:0};
 const b=touches[1]??a;
 return {x:(a.pageX+b.pageX)/2,y:(a.pageY+b.pageY)/2};
}

/**
 * Offset that keeps the part of the photo under the fingers under them while zooming,
 * so you zoom into a corner or a side instead of always the middle. `focusStart`/`focusNow`
 * are measured from the photo's centre; moving the fingers during the pinch also pans.
 */
export function focalOffset(focusStart:number,focusNow:number,startOffset:number,startScale:number,nextScale:number):number{
 return focusNow-(focusStart-startOffset)*nextScale/startScale;
}

/** How far the photo may move at this zoom before its edge leaves the screen side. */
export function clampOffset(offset:number,scale:number,size:number):number{
 const limit=Math.max(0,(size*scale-size)/2);
 return Math.max(-limit,Math.min(limit,offset));
}

type Props={source:ImageSourcePropType;style?:StyleProp<ViewStyle>;accessibilityLabel?:string;
 /** Told when the photo goes in or out of zoom, e.g. to stop an album from swiping while zoomed. */
 onZoomChange?:(zoomed:boolean)=>void};

/**
 * A photo you can pinch to zoom (up to 4×), drag while zoomed and double-tap to
 * zoom in or back out. Built on PanResponder, so it needs no native module.
 */
export function ZoomableImage({source,style,accessibilityLabel,onZoomChange}:Props){
 const zoomCallback=useRef(onZoomChange);zoomCallback.current=onZoomChange;
 const zoomed=useRef(false);
 const scale=useRef(new Animated.Value(1)).current;
 const tx=useRef(new Animated.Value(0)).current;
 const ty=useRef(new Animated.Value(0)).current;
 const state=useRef({scale:1,x:0,y:0,startScale:1,startX:0,startY:0,startDistance:0,lastTap:0,width:0,height:0,moved:false,
  pageX:0,pageY:0,focusX:0,focusY:0});
 const frame=useRef<HostInstance|null>(null);
 /** Where the photo sits on screen, to turn finger positions into points on the photo. */
 const measure=()=>frame.current?.measure?.((_x:number,_y:number,_w:number,_h:number,pageX:number,pageY:number)=>{
  if(Number.isFinite(pageX)&&Number.isFinite(pageY)){state.current.pageX=pageX;state.current.pageY=pageY;}
 });
 /** A finger position measured from the photo's centre. */
 const fromCentre=(p:{x:number;y:number})=>{
  const s=state.current;
  return {x:p.x-s.pageX-s.width/2,y:p.y-s.pageY-s.height/2};
 };

 const apply=(nextScale:number,nextX:number,nextY:number,animated=false)=>{
  const s=state.current;
  s.scale=clampScale(nextScale);
  s.x=clampOffset(nextX,s.scale,s.width);
  s.y=clampOffset(nextY,s.scale,s.height);
  const isZoomed=s.scale>1.02;
  if(isZoomed!==zoomed.current){zoomed.current=isZoomed;zoomCallback.current?.(isZoomed);}
  if(animated){
   Animated.parallel([
    Animated.spring(scale,{toValue:s.scale,useNativeDriver:true,friction:7}),
    Animated.spring(tx,{toValue:s.x,useNativeDriver:true,friction:7}),
    Animated.spring(ty,{toValue:s.y,useNativeDriver:true,friction:7}),
   ]).start();
  }else{scale.setValue(s.scale);tx.setValue(s.x);ty.setValue(s.y);}
 };

 const responder=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>true,
  // Not zoomed and one finger: leave swipes to whatever is around (an album, a sheet).
  onMoveShouldSetPanResponder:e=>e.nativeEvent.touches.length>1||state.current.scale>1,
  onPanResponderTerminationRequest:e=>state.current.scale<=1&&e.nativeEvent.touches.length<2,
  onPanResponderGrant:(e:GestureResponderEvent)=>{
   const s=state.current;
   measure();
   s.startScale=s.scale;s.startX=s.x;s.startY=s.y;s.moved=false;
   s.startDistance=pinchDistance(e.nativeEvent.touches);
   const f=fromCentre(pinchCenter(e.nativeEvent.touches));s.focusX=f.x;s.focusY=f.y;
  },
  onPanResponderMove:(e,g)=>{
   const s=state.current,touches=e.nativeEvent.touches;
   if(touches.length>=2){
    const distance=pinchDistance(touches);
    // A second finger can land mid-gesture: start the pinch from there.
    if(!s.startDistance){
     s.startDistance=distance;s.startScale=s.scale;s.startX=s.x;s.startY=s.y;
     const f=fromCentre(pinchCenter(touches));s.focusX=f.x;s.focusY=f.y;
     return;
    }
    s.moved=true;
    const next=clampScale(s.startScale*distance/s.startDistance);
    const now=fromCentre(pinchCenter(touches));
    apply(next,focalOffset(s.focusX,now.x,s.startX,s.startScale,next),focalOffset(s.focusY,now.y,s.startY,s.startScale,next));
   }else if(s.scale>1){
    if(Math.abs(g.dx)+Math.abs(g.dy)>4)s.moved=true;
    apply(s.scale,s.startX+g.dx,s.startY+g.dy);
   }
  },
  onPanResponderRelease:(e,g)=>{
   const s=state.current;
   s.startDistance=0;
   const tap=!s.moved&&Math.abs(g.dx)<6&&Math.abs(g.dy)<6;
   if(tap){
    const now=Date.now();
    if(now-s.lastTap<DOUBLE_TAP_MS){
     s.lastTap=0;
     if(s.scale>1){apply(1,0,0,true);return;}
     // Double tap zooms into the spot that was tapped, not the middle.
     const tapPoint=e.nativeEvent.changedTouches?.[0]??e.nativeEvent;
     const f=fromCentre({x:tapPoint.pageX,y:tapPoint.pageY});
     apply(2.5,focalOffset(f.x,f.x,s.x,s.scale,2.5),focalOffset(f.y,f.y,s.y,s.scale,2.5),true);
     return;
    }
    s.lastTap=now;
   }
   if(s.scale<=1.02)apply(1,0,0,true);
  },
 }),[]); // eslint-disable-line react-hooks/exhaustive-deps

 const onLayout=(event:LayoutChangeEvent)=>{
  state.current.width=event.nativeEvent.layout.width;
  state.current.height=event.nativeEvent.layout.height;
  measure();
 };

 return <View ref={frame} collapsable={false} style={[styles.frame,style]} onLayout={onLayout} {...responder.panHandlers}
  accessibilityRole="image" accessibilityLabel={accessibilityLabel}
  accessibilityHint={t('Afasta dois dedos para ampliar; toca duas vezes para ampliar ou voltar')}>
  <Animated.Image source={source} resizeMode="contain"
   style={[styles.image,{transform:[{translateX:tx},{translateY:ty},{scale}]}]}/>
 </View>;
}

const styles=StyleSheet.create({
 frame:{overflow:'hidden',alignItems:'center',justifyContent:'center'},
 image:{width:'100%',height:'100%'},
});
