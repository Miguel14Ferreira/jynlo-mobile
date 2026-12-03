import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {groupIban,normaliseIban} from '../lib/iban';

/** Where to send a bank transfer: IBAN (copy), account holder and a suggested description. */
export default function IbanDetails({iban,holder,amount,reference}:{iban:string;holder?:string|null;amount?:string|null;reference?:string|null}){
 const [copied,setCopied]=useState<'iban'|'ref'|null>(null);
 const copy=async(text:string,what:'iban'|'ref')=>{
  try{await Clipboard.setStringAsync(text);setCopied(what);setTimeout(()=>setCopied(null),2000);}catch{ /* stays on screen */ }
 };
 return <View style={styles.box}>
  {amount?<Text style={styles.text}>🏦 {t('Paga {amount} por transferência para:',{amount})}</Text>:null}
  <Text selectable style={styles.iban}>{groupIban(iban)}</Text>
  {holder?<Text style={styles.muted}>{t('Titular: {name}',{name:holder})}</Text>:null}
  <View style={styles.row}>
   <Pressable accessibilityRole="button" style={styles.small} onPress={()=>void copy(normaliseIban(iban),'iban')}>
    <Text style={styles.smallText}>{copied==='iban'?t('Copiado'):t('Copiar IBAN')}</Text></Pressable>
   {reference?<Pressable accessibilityRole="button" style={styles.small} onPress={()=>void copy(reference,'ref')}>
    <Text style={styles.smallText}>{copied==='ref'?t('Copiado'):t('Copiar descrição')}</Text></Pressable>:null}
  </View>
  {reference?<Text style={styles.muted}>{t('Descrição sugerida: {text}',{text:reference})}</Text>:null}
  <Text style={styles.muted}>{t('As transferências normais podem demorar 1 a 2 dias úteis; o organizador confirma quando o dinheiro chegar.')}</Text>
 </View>;
}
const styles=StyleSheet.create({
 box:{gap:6},
 text:{color:C.white,fontSize:15},
 iban:{color:C.white,fontSize:18,fontWeight:'900',letterSpacing:0.5},
 muted:{color:C.muted,fontSize:12,lineHeight:17},
 row:{flexDirection:'row',flexWrap:'wrap',gap:8},
 small:{minHeight:44,paddingHorizontal:14,borderRadius:22,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 smallText:{color:C.white,fontSize:13,fontWeight:'800'},
});
