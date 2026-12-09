import React,{useState} from 'react';
import {Modal,Pressable,StyleSheet,Text,View} from 'react-native';
import {reloadAppAsync} from 'expo';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {IS_LIGHT,THEME_CHOICE,saveThemeChoice,tc,type ThemeChoice} from '../lib/theme-mode';
import {Glyph} from './Glyph';

const OPTIONS:readonly (readonly [ThemeChoice,string,React.ComponentProps<typeof Glyph>['name']])[]=[
 ['system','Automático','phone-portrait-outline'],['light','Claro','sunny-outline'],
 ['dark','Normal','contrast-outline'],['black','Escuro','moon-outline']];

/** Theme switch on the home screen (the website has it in its side menu). The theme applies at start, so picking restarts the app. */
export function ThemeQuickSwitch({color,style}:{color:string;style?:object}){
 const [open,setOpen]=useState(false);
 const [note,setNote]=useState('');
 const icon=THEME_CHOICE==='system'?(IS_LIGHT?'sunny-outline':'moon-outline'):OPTIONS.find(o=>o[0]===THEME_CHOICE)![2];
 async function pick(choice:ThemeChoice){
  if(choice===THEME_CHOICE){setOpen(false);return;}
  await saveThemeChoice(choice);
  try{await reloadAppAsync('theme');}catch{setNote(t('Tema guardado. Fecha e volta a abrir a app para o ver.'));}
 }
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Mudar o tema')} onPress={()=>{setNote('');setOpen(true);}} style={style}>
   <Glyph name={icon} size={21} color={color}/>
  </Pressable>
  <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
   <Pressable style={styles.scrim} onPress={()=>setOpen(false)} accessibilityLabel={t('Fechar')}>
    <Pressable style={styles.sheet} onPress={()=>{}}>
     <Text style={styles.title}>{t('Tema')}</Text>
     {OPTIONS.map(([value,label,glyph])=><Pressable key={value} accessibilityRole="radio" accessibilityState={{selected:THEME_CHOICE===value}}
      onPress={()=>{void pick(value);}} style={({pressed})=>[styles.option,THEME_CHOICE===value&&styles.optionOn,pressed&&{opacity:.7}]}>
      <Glyph name={glyph} size={20} color={THEME_CHOICE===value?tc('#063a35'):C.white}/>
      <Text style={[styles.optionText,THEME_CHOICE===value&&styles.optionTextOn]}>{t(label)}</Text>
     </Pressable>)}
     <Text style={styles.hint}>{note||t('A app vai reiniciar para aplicar o tema.')}</Text>
    </Pressable>
   </Pressable>
  </Modal>
 </>;
}

const styles=StyleSheet.create({
 scrim:{flex:1,backgroundColor:'rgba(0,0,0,.5)',justifyContent:'center',padding:24},
 sheet:{gap:8,padding:18,borderRadius:18,backgroundColor:C.surface,borderWidth:1,borderColor:C.border},
 title:{color:C.white,fontSize:18,fontWeight:'900',marginBottom:4},
 option:{flexDirection:'row',alignItems:'center',gap:12,minHeight:48,paddingHorizontal:14,borderRadius:12,borderWidth:1,borderColor:C.border},
 optionOn:{backgroundColor:tc('#62e6c4'),borderColor:tc('#62e6c4')},
 optionText:{color:C.white,fontSize:16,fontWeight:'800'},optionTextOn:{color:tc('#063a35')},
 hint:{color:C.muted,fontSize:13,marginTop:4}
});
