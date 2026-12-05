import {tc} from '../lib/theme-mode';
import React from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {CHAT_STICKERS} from '../lib/chat-stickers.cjs';

export type ChatStickerItem={id:string;emoji:string;label:string;from:string;to:string};

/** One sticker, as it appears in a chat bubble or in the picker. */
export function ChatSticker({sticker,size=118}:{sticker:ChatStickerItem;size?:number}){
 const radius=size*.24,border=size>90?4:3;
 return <View accessible accessibilityRole="image" accessibilityLabel={'Sticker: '+t(sticker.label)}
  style={[styles.sticker,{width:size,height:size,borderRadius:radius,borderWidth:border}]}>
  <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
   <Defs><LinearGradient id={'g-'+sticker.id} x1="0" y1="0" x2="1" y2="1">
    <Stop offset="0" stopColor={sticker.from}/><Stop offset="1" stopColor={sticker.to}/>
   </LinearGradient></Defs>
   <Rect x="0" y="0" width={size} height={size} fill={'url(#g-'+sticker.id+')'}/>
  </Svg>
  <Text style={{fontSize:size*.39}}>{sticker.emoji}</Text>
  <Text style={[styles.label,{fontSize:Math.max(9,size*.11)}]} numberOfLines={2}>{t(sticker.label)}</Text>
 </View>;
}

/** Sticker sheet: tapping one sends it straight away. */
export function ChatStickerPicker({visible,onClose,onPick}:{visible:boolean;onClose:()=>void;onPick:(id:string)=>void}){
 return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
  <View style={styles.overlay}>
   <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('Fechar')}/>
   <View style={styles.sheet}>
    <Text style={styles.title}>{t('Stickers')}</Text>
    <ScrollView style={{maxHeight:340}} contentContainerStyle={styles.grid}>
     {(CHAT_STICKERS as readonly ChatStickerItem[]).map(item=><Pressable key={item.id} accessibilityRole="button"
       accessibilityLabel={t(item.label)} onPress={()=>onPick(item.id)} style={styles.cell}>
      <ChatSticker sticker={item} size={78}/>
     </Pressable>)}
    </ScrollView>
   </View>
  </View>
 </Modal>;
}

const styles=StyleSheet.create({
 sticker:{overflow:'hidden',alignItems:'center',justifyContent:'center',gap:2,borderColor:tc('#fff'),transform:[{rotate:'-4deg'}]},
 label:{color:tc('#fff'),fontWeight:'900',textAlign:'center',paddingHorizontal:5,textShadowColor:tc('rgba(0,0,0,0.3)'),textShadowOffset:{width:0,height:2},textShadowRadius:0},
 overlay:{flex:1,justifyContent:'flex-end',backgroundColor:tc('rgba(0,0,0,.6)')},
 sheet:{gap:12,padding:18,paddingBottom:30,borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:C.background,borderWidth:1,borderColor:C.border},
 title:{color:C.white,fontSize:20,fontWeight:'900'},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:10,justifyContent:'center',paddingVertical:6},
 cell:{padding:4,borderRadius:16},
});
