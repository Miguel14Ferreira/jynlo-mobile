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

const CARD_KEY='jynlo_instagram_card';
const CARD_PAUSE_MS=30*24*60*60*1000;

/** Hidden for good after "Seguir"; after ✕ it comes back a month later. */
export function instagramCardVisible(stored:string|null,now:number):boolean{
 if(stored==='followed')return false;
 const closedAt=Number(stored);
 return !(Number.isFinite(closedAt)&&closedAt>0&&now-closedAt<CARD_PAUSE_MS);
}

/** Card between feed posts, like the site's fixed Instagram card. */
export function InstagramFeedCard(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{let alive=true;
  SecureStore.getItemAsync(CARD_KEY).then(v=>{if(alive)setVisible(instagramCardVisible(v,Date.now()));}).catch(()=>{if(alive)setVisible(true);});
  return()=>{alive=false;};},[]);
 if(!visible)return null;
 const remember=(value:string)=>{setVisible(false);void SecureStore.setItemAsync(CARD_KEY,value).catch(()=>{});};
 return <View style={styles.card}>
  <Text style={styles.cardIcon}>📸</Text>
  <View style={{flex:1,gap:3}}>
   <Text style={styles.cardTitle}>{t('A Jynlo está no Instagram')}</Text>
   <Text style={styles.cardText}>{t('Novidades, dicas e os melhores jogos da comunidade.')}</Text>
  </View>
  <View style={{alignItems:'flex-end',gap:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={()=>remember(String(Date.now()))} hitSlop={10}>
    <Text style={styles.closeText}>✕</Text></Pressable>
   <Pressable accessibilityRole="link" onPress={()=>{remember('followed');void openJynloInstagram();}} style={styles.cardBtn}>
    <Text style={styles.cardBtnText}>{t('Seguir @jynlosports')}</Text></Pressable>
  </View>
 </View>;
}

const styles=StyleSheet.create({
 card:{flexDirection:'row',alignItems:'center',gap:12,borderRadius:16,padding:14,marginVertical:8,backgroundColor:'rgba(122,229,197,0.08)',borderWidth:1,borderColor:'rgba(122,229,197,0.35)'},
 cardIcon:{fontSize:24},
 cardTitle:{color:C.white,fontWeight:'900',fontSize:15},
 cardText:{color:C.muted,fontSize:12,lineHeight:17},
 cardBtn:{borderRadius:999,backgroundColor:'#2ce0c6',paddingHorizontal:12,paddingVertical:7},
 cardBtnText:{color:'#062933',fontWeight:'900',fontSize:12},
 box:{flexDirection:'row',alignItems:'center',gap:10,borderRadius:12,paddingVertical:10,paddingLeft:12,paddingRight:8,marginBottom:10,backgroundColor:'rgba(122,229,197,0.08)',borderWidth:1,borderColor:'rgba(122,229,197,0.35)'},
 text:{flex:1,color:C.white,fontWeight:'700'},
 btn:{borderRadius:10,borderWidth:1,borderColor:C.border,paddingHorizontal:12,paddingVertical:7},
 btnText:{color:C.white,fontWeight:'700'},
 close:{paddingHorizontal:6,paddingVertical:4},
 closeText:{color:C.muted,fontSize:16},
});
