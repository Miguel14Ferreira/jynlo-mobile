import React,{useState} from 'react';
import {Appearance,Pressable,Text} from 'react-native';
import {reloadAppAsync} from 'expo';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {IS_LIGHT,saveThemeChoice,type ThemeChoice} from '../lib/theme-mode';
import {Glyph} from './Glyph';

/** The choice a tap makes: the opposite of what shows now; back to the device's own mode stores «Automático». */
export function nextThemeChoice(showingLight:boolean,deviceLight:boolean):ThemeChoice{
 const wantLight=!showingLight;
 return wantLight===deviceLight?'system':(wantLight?'light':'dark');
}

/**
 * One button on the home screen (same as the website): the app follows the phone's mode and a tap switches
 * to the opposite one. The full choice (including «Escuro») stays in «Editar perfil». The theme applies at
 * start, so switching restarts the app.
 */
export function ThemeQuickSwitch({color,style}:{color:string;style?:object}){
 const [note,setNote]=useState('');
 async function toggle(){
  await saveThemeChoice(nextThemeChoice(IS_LIGHT,Appearance.getColorScheme()==='light'));
  try{await reloadAppAsync('theme');}catch{setNote(t('Tema guardado. Fecha e volta a abrir a app para o ver.'));}
 }
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={IS_LIGHT?t('Mudar para o modo escuro'):t('Mudar para o modo claro')}
   onPress={()=>{void toggle();}} style={style}>
   <Glyph name={IS_LIGHT?'moon-outline':'sunny-outline'} size={21} color={color}/>
  </Pressable>
  {note?<Text style={{color:C.muted,fontSize:12}}>{note}</Text>:null}
 </>;
}
