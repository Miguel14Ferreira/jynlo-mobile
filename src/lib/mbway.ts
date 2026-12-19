import {Linking,Platform} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as IntentLauncher from 'expo-intent-launcher';

/**
 * Copies the MB WAY number and opens MB WAY: the app itself on Android, its store page
 * (with «Abrir») on iPhone or when it is not installed. MB WAY lets no other app fill in
 * the number or the amount, so the player pastes it there.
 * Returns false when nothing could be opened (the number is still copied).
 */
export async function copyNumberAndOpenMbway(phoneNumber:string):Promise<boolean>{
 try{await Clipboard.setStringAsync(phoneNumber.replace(/\D/g,''));}catch{ /* the number stays on screen */ }
 if(Platform.OS==='android'){
  try{await IntentLauncher.startActivityAsync('android.intent.action.MAIN',{packageName:'pt.sibs.android.mbway',category:'android.intent.category.LAUNCHER'});return true;}
  catch{ /* not installed: fall back to the Play Store */ }
 }
 try{await Linking.openURL(Platform.OS==='android'?'market://details?id=pt.sibs.android.mbway':'https://apps.apple.com/pt/app/mb-way/id918126133');return true;}
 catch{return false;}
}

/** 912345678 → 912 345 678. */
export function mbwayNumberLabel(raw:string|null|undefined):string{
 const digits=(raw||'').replace(/\D/g,'');
 return digits.length===9?digits.replace(/(\d{3})(\d{3})(\d{3})/,'$1 $2 $3'):(raw||'');
}
