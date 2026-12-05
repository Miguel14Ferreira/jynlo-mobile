import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNetworkStatus} from '../lib/network-status';
import {savedLabel} from '../lib/offline-core.cjs';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {JynloIcon} from './JynloIcon';

/** Floating notice at the top while there is no connection; says when saved data is shown. Can be closed. */
export function OfflineBanner(){
 const {offline,savedSince}=useNetworkStatus();
 const insets=useSafeAreaInsets();
 const [dismissed,setDismissed]=useState(false);
 // A new loss of connection shows the notice again.
 useEffect(()=>{if(!offline)setDismissed(false);},[offline]);
 if(!offline||dismissed)return null;
 return <View pointerEvents="box-none" style={[styles.bar,{top:insets.top+6}]} accessibilityRole="alert" accessibilityLiveRegion="polite">
  <Text style={styles.text}>{t('Sem ligação à internet.')}{savedSince?' '+t('A mostrar dados guardados {v}.',{v:savedLabel(savedSince)}):' '+t('Algumas ações só funcionam com rede.')}</Text>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar aviso')} hitSlop={10} onPress={()=>setDismissed(true)} style={styles.close}>
   <JynloIcon name="close" size={18} color={C.white}/>
  </Pressable>
 </View>;
}
const styles=StyleSheet.create({
 bar:{position:'absolute',left:16,right:16,zIndex:50,elevation:8,backgroundColor:tc('#61383A'),paddingLeft:14,paddingRight:6,paddingVertical:6,borderRadius:14,flexDirection:'row',alignItems:'center',gap:6},
 text:{flex:1,color:C.white,fontSize:13,fontWeight:'800',textAlign:'center'},
 close:{width:32,height:32,alignItems:'center',justifyContent:'center'},
});
