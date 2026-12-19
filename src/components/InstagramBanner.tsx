import React,{useEffect,useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';

export const JYNLO_INSTAGRAM_URL='https://www.instagram.com/jynlosports/';
const DISMISSED_KEY='jynlo_instagram_banner_dismissed';

/** Opens @jynlosports: the system hands instagram.com links to the Instagram app when it is installed. */
export async function openJynloInstagram(){
 await Linking.openURL(JYNLO_INSTAGRAM_URL).catch(()=>{});
}

/** «A Jynlo já está no Instagram»: shown once until closed or followed. Same as the web. */
export function InstagramBanner(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{let alive=true;
  SecureStore.getItemAsync(DISMISSED_KEY).then(v=>{if(alive)setVisible(v!=='1');}).catch(()=>{});
  return()=>{alive=false;};},[]);
 if(!visible)return null;
 const dismiss=()=>{setVisible(false);void SecureStore.setItemAsync(DISMISSED_KEY,'1').catch(()=>{});};
 return <View style={styles.box}>
  <Text style={styles.text}>📸 {t('A Jynlo já está no Instagram')}</Text>
  <Pressable accessibilityRole="link" onPress={()=>{dismiss();void openJynloInstagram();}} style={styles.btn}>
   <Text style={styles.btnText}>{t('Seguir')}</Text></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={dismiss} hitSlop={10} style={styles.close}>
   <Text style={styles.closeText}>✕</Text></Pressable>
 </View>;
}

const styles=StyleSheet.create({
 box:{flexDirection:'row',alignItems:'center',gap:10,borderRadius:12,paddingVertical:10,paddingLeft:12,paddingRight:8,marginBottom:10,backgroundColor:'rgba(122,229,197,0.08)',borderWidth:1,borderColor:'rgba(122,229,197,0.35)'},
 text:{flex:1,color:C.white,fontWeight:'700'},
 btn:{borderRadius:10,borderWidth:1,borderColor:C.border,paddingHorizontal:12,paddingVertical:7},
 btnText:{color:C.white,fontWeight:'700'},
 close:{paddingHorizontal:6,paddingVertical:4},
 closeText:{color:C.muted,fontSize:16},
});
