import {tc} from '../lib/theme-mode';
import React,{useCallback,useState} from 'react';
import {AppState,Linking,Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {callRingerAvailable,canRingFullScreen,openFullScreenSettings} from '../../modules/jynlo-call-ringer';

const DISMISSED_KEY='jynlo.mobile.callRing.bannerDismissed';
const HIDE_MS=14*24*60*60*1000;

/**
 * Android 14+ only lets an app ring over the lock screen after the person allows it.
 * Without it a Jynlo call shows as a plain notification and the locked phone doesn't "ring".
 */
export function CallRingBanner(){
 const auth=useAuth();
 const [show,setShow]=useState(false);
 const check=useCallback(async()=>{
  if(Platform.OS!=='android'||!callRingerAvailable||!auth.token){setShow(false);return;}
  try{
   const dismissed=Number(await SecureStore.getItemAsync(DISMISSED_KEY)||0);
   setShow(Date.now()-dismissed>=HIDE_MS&&!canRingFullScreen());
  }catch{setShow(false);}
 },[auth.token]);
 useFocusEffect(useCallback(()=>{
  void check();
  // Coming back from the settings page: hide the banner as soon as it is allowed.
  const sub=AppState.addEventListener('change',s=>{if(s==='active')void check();});
  return()=>sub.remove();
 },[check]));
 if(!show)return null;
 return <View style={styles.box} accessibilityRole="alert">
  <Text style={styles.title}>{t('As chamadas não tocam com o ecrã bloqueado')}</Text>
  <Text style={styles.text}>{t('Para atenderes chamadas da Jynlo como uma chamada normal, autoriza as notificações em ecrã inteiro.')}</Text>
  <View style={styles.row}>
   <Pressable accessibilityRole="button" onPress={()=>{if(!openFullScreenSettings())void Linking.openSettings();}} style={styles.primary}>
    <Text style={styles.primaryText}>{t('Autorizar')}</Text>
   </Pressable>
   <Pressable accessibilityRole="button" onPress={()=>{setShow(false);void SecureStore.setItemAsync(DISMISSED_KEY,String(Date.now())).catch(()=>{});}} style={styles.secondary}>
    <Text style={styles.secondaryText}>{t('Agora não')}</Text>
   </Pressable>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 box:{gap:8,padding:14,borderRadius:16,backgroundColor:tc('rgba(252,211,77,.1)'),marginHorizontal:16,marginVertical:8},
 title:{color:tc('#fde68a'),fontWeight:'900',fontSize:15},
 text:{color:tc('#e5e7eb'),fontSize:14,lineHeight:20},
 row:{flexDirection:'row',gap:10,flexWrap:'wrap'},
 primary:{minHeight:44,paddingHorizontal:16,borderRadius:12,backgroundColor:tc('#62e6c4'),justifyContent:'center'},
 primaryText:{color:tc('#06231c'),fontWeight:'900'},
 secondary:{minHeight:44,paddingHorizontal:12,justifyContent:'center'},
 secondaryText:{color:tc('#b9d4d6'),fontWeight:'700'},
});
