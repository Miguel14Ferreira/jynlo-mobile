import React,{useState} from 'react';
import {Alert,Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {ComponentProps} from 'react';
import {reloadAppAsync} from 'expo';
import {THEME_CHOICE,saveThemeChoice,tc,type ThemeChoice} from '../lib/theme-mode';
import {MobileTheme} from '../lib/theme';
import {t} from '../lib/i18n';

const colors=MobileTheme.colors;
const OPTIONS:readonly [ThemeChoice,string,ComponentProps<typeof Ionicons>['name']][]=[
 ['system','Automático','phone-portrait-outline'],['light','Claro','sunny-outline'],['dark','Normal','contrast-outline'],['black','Escuro','moon']];

/** Quick theme picker (same choices as «Editar perfil»): the theme is applied at start-up, so it warns and restarts the app. */
export function ThemePicker(){
 const [choice,setChoice]=useState<ThemeChoice>(THEME_CHOICE);
 function pick(next:ThemeChoice){
  if(next===choice)return;
  Alert.alert(t('Mudar o tema'),t('A app vai reiniciar para aplicar o tema.'),[
   {text:t('Cancelar'),style:'cancel'},
   {text:t('Reiniciar'),onPress:()=>{void (async()=>{
    setChoice(next);
    await saveThemeChoice(next);
    try{await reloadAppAsync('theme');}catch{Alert.alert(t('Mudar o tema'),t('Tema guardado. Fecha e volta a abrir a app para o ver.'));}
   })();}}]);
 }
 return <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('Tema')}>
  {OPTIONS.map(([value,label,icon])=>{const on=choice===value;
   return <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:on}} accessibilityLabel={t(label)} onPress={()=>pick(value)}
    style={({pressed})=>[styles.option,on&&styles.optionOn,pressed&&{opacity:0.7}]}>
    <Ionicons name={icon} size={19} color={on?colors.accent:colors.muted}/>
    <Text style={[styles.label,on&&styles.labelOn]} numberOfLines={1}>{t(label)}</Text>
   </Pressable>;})}
 </View>;
}

const styles=StyleSheet.create({
 row:{flexDirection:'row',gap:6,padding:8},
 option:{flex:1,alignItems:'center',gap:4,paddingVertical:10,borderRadius:12,borderWidth:1,borderColor:'transparent'},
 optionOn:{borderColor:colors.accent,backgroundColor:tc('rgba(46,230,208,0.08)')},
 label:{color:colors.muted,fontSize:12,fontWeight:'700'},
 labelOn:{color:colors.text},
});
