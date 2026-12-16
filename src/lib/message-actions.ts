import {Alert,Platform} from 'react-native';
import {t} from './i18n';

export type MessageAction={text:string;style?:'cancel'|'destructive';onPress?:()=>void};

/**
 * Menu of a chat message (hold): «Copiar texto» first, then the given actions.
 * Tapping outside or Back closes it. Android shows at most 3 buttons, so there the
 * explicit «Cancelar» is dropped (closing outside replaces it); iPhone keeps it.
 */
export function showMessageActions(title:string,subtitle:string,actions:MessageAction[],copyText?:string|null){
 const items:MessageAction[]=[];
 const text=(copyText??'').trim();
 if(text)items.push({text:t('Copiar texto'),onPress:()=>{void import('expo-clipboard').then(c=>c.setStringAsync(text)).catch(()=>{});}});
 for(const a of actions)if(a.style!=='cancel')items.push(a);
 if(Platform.OS==='ios')items.push({text:t('Cancelar'),style:'cancel'});
 Alert.alert(title,subtitle,Platform.OS==='android'?items.slice(0,3):items,{cancelable:true});
}
