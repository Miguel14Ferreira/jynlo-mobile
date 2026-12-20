import {Alert,Linking} from 'react-native';
import {t} from './i18n';

/** Google Maps search link for a place name (opens the Maps app when installed, the browser otherwise). */
export function placeMapsUrl(label:string):string{
 return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(label.trim());
}

/** Tapping a place on a Story or post: show it and offer the map, like Instagram's place link. */
export function openPlace(label:string,onDone?:()=>void){
 const place=label.trim();
 if(!place){onDone?.();return;}
 Alert.alert(place,t('Ver este local no mapa?'),[
  {text:t('Fechar'),style:'cancel',onPress:onDone},
  {text:t('Abrir no mapa'),onPress:()=>{void Linking.openURL(placeMapsUrl(place)).catch(()=>undefined).finally(()=>onDone?.());}}
 ],{cancelable:true,onDismiss:onDone});
}
