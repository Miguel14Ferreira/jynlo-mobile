import React,{Suspense,lazy} from 'react';
import {Alert,Linking,Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import Constants from 'expo-constants';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {chatLocationAccuracy,chatLocationUrl} from '../lib/chat-location.cjs';
import {JynloIcon} from './JynloIcon';

const NATIVE_MAP_READY=Platform.OS!=='android'||Constants.expoConfig?.extra?.nativeGoogleMapsConfigured===true;
const MiniMap=lazy(()=>import('./ChatLocationMiniMap'));

/** A location shared in chat: small map (when available), accuracy and "Abrir no mapa". */
export function ChatLocationCard({text}:{text:string|null|undefined}){
 const url=chatLocationUrl(text||'');
 if(!url)return null;
 const m=url.match(/\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
 const lat=Number(m?.[1]),lng=Number(m?.[2]);
 const acc=chatLocationAccuracy(text||'');
 return <View style={styles.card}>
  {NATIVE_MAP_READY&&Number.isFinite(lat)&&Number.isFinite(lng)?<Suspense fallback={<View style={styles.mapPlaceholder}/>}>
   <MiniMap latitude={lat} longitude={lng}/>
  </Suspense>:null}
  <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir localização partilhada no Google Maps')}
   onPress={()=>void Linking.openURL(url).catch(()=>Alert.alert(t('Localização'),t('Não foi possível abrir o mapa.')))}
   style={styles.foot}>
   <JynloIcon name="location" size={15} color={C.mint}/>
   <Text style={styles.label} numberOfLines={1}>{acc!=null?t('Localização partilhada · ±{n} m',{n:acc}):t('Localização partilhada')}</Text>
   <Text style={styles.open}>{t('Abrir no mapa')}</Text>
  </Pressable>
 </View>;
}

const styles=StyleSheet.create({
 card:{marginTop:6,borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:C.border,backgroundColor:C.surface2,maxWidth:280},
 mapPlaceholder:{height:120,backgroundColor:C.surface2},
 foot:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:8,minHeight:40},
 label:{flex:1,color:C.white,fontSize:12},
 open:{color:C.mint,fontSize:12,fontWeight:'800'},
});
