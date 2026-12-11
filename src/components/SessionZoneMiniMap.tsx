import {tc} from '../lib/theme-mode';
import React from 'react';
import {Platform,StyleSheet,Text,View} from 'react-native';
import MapView,{PROVIDER_GOOGLE} from 'react-native-maps';
import {t} from '../lib/i18n';

/** A small, non-interactive map of a game's zone for visitors: the area only, never the exact place (same as the web). */
export default function SessionZoneMiniMap({latitude,longitude}:{latitude:number;longitude:number}){
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return null;
 return <View style={styles.box} testID="session-zone-map">
  <MapView style={styles.map} pointerEvents="none" liteMode provider={Platform.OS==='android'?PROVIDER_GOOGLE:undefined}
   initialRegion={{latitude,longitude,latitudeDelta:0.05,longitudeDelta:0.075}}
   scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}/>
  <Text style={styles.note}>{t('Zona aproximada. A morada exata aparece depois de entrares no jogo.')}</Text>
 </View>;
}
const styles=StyleSheet.create({
 box:{gap:6},
 map:{height:160,width:'100%',borderRadius:14,overflow:'hidden'},
 note:{color:tc('#9fb3bf'),fontSize:12},
});
