import {t} from '../lib/i18n';
import React,{useEffect,useRef} from 'react';
import {Animated,StyleSheet,View,type DimensionValue,type StyleProp,type ViewStyle} from 'react-native';
import {C} from '../lib/theme';

/** Placeholder blocks that gently pulse while content loads (instead of a spinner). */
export function SkeletonBlock({width='100%',height=14,radius=8,style}:{width?:DimensionValue;height?:number;radius?:number;style?:StyleProp<ViewStyle>}){
 const pulse=useRef(new Animated.Value(0.55)).current;
 useEffect(()=>{
  const loop=Animated.loop(Animated.sequence([
   Animated.timing(pulse,{toValue:1,duration:700,useNativeDriver:true}),
   Animated.timing(pulse,{toValue:0.55,duration:700,useNativeDriver:true})]));
  loop.start();return()=>loop.stop();
 },[pulse]);
 return <Animated.View style={[{width,height,borderRadius:radius,backgroundColor:C.surface2,opacity:pulse},style]}/>;
}

/** A feed post while it loads: avatar, name, two lines and a picture. */
export function PostSkeleton(){
 return <View style={styles.post} accessibilityLabel={t('A carregar…')}>
  <View style={styles.row}><SkeletonBlock width={40} height={40} radius={20}/>
   <View style={{flex:1,gap:6}}><SkeletonBlock width="45%" height={13}/><SkeletonBlock width="28%" height={11}/></View></View>
  <SkeletonBlock width="92%" height={13}/><SkeletonBlock width="70%" height={13}/>
  <SkeletonBlock height={200} radius={16}/>
 </View>;
}

/** The next-game card while it loads. */
export function HeroSkeleton(){
 return <View style={styles.hero}>
  <SkeletonBlock width="30%" height={11}/><SkeletonBlock width="40%" height={13}/>
  <View style={[styles.row,{justifyContent:'space-between'}]}><SkeletonBlock width="48%" height={44} radius={10}/><SkeletonBlock width="18%" height={34} radius={10}/></View>
  <SkeletonBlock width="35%" height={12}/>
 </View>;
}
const styles=StyleSheet.create({
 post:{gap:10,paddingVertical:14},row:{flexDirection:'row',alignItems:'center',gap:10},
 hero:{gap:10,padding:16,borderRadius:22,backgroundColor:C.surface},
});
