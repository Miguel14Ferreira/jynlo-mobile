import React from 'react';
import {Platform,StyleSheet} from 'react-native';
import MapView,{Marker,PROVIDER_GOOGLE} from 'react-native-maps';

/** Non-interactive mini map for a shared chat location (lite mode on Android). */
export default function ChatLocationMiniMap({latitude,longitude}:{latitude:number;longitude:number}){
 return <MapView style={styles.map} pointerEvents="none" liteMode
  provider={Platform.OS==='android'?PROVIDER_GOOGLE:undefined}
  initialRegion={{latitude,longitude,latitudeDelta:0.004,longitudeDelta:0.004}}
  scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
  <Marker coordinate={{latitude,longitude}}/>
 </MapView>;
}
const styles=StyleSheet.create({map:{height:120,width:'100%'}});
