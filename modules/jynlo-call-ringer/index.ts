import {Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo';

export type CallRingerAction={type:'answer'|'decline'|'hangup';caller:string;id:string};
type CallRinger={
 show(caller:string,title:string,body:string,answerLabel:string,declineLabel:string):boolean;
 cancel():void;
 release():void;
 canUseFullScreen():boolean;
 openFullScreenSettings?():boolean;
 // iPhone only (CallKit + PushKit)
 voipToken?():string|null;
 takePendingActions?():CallRingerAction[];
 isRinging?():boolean;
 addListener?(event:'onCallRingerChange',listener:()=>void):{remove():void};
};
/** Android: full-screen ringing notification. iPhone: native call screen. Only in builds with the module. */
const native=Platform.OS==='android'||Platform.OS==='ios'?requireOptionalNativeModule<CallRinger>('JynloCallRinger'):null;
export const callRingerAvailable=!!native;
export const nativeCallScreen=Platform.OS==='ios'&&!!native;
export function ringIncomingCall(caller:string,title:string,body:string,answerLabel:string,declineLabel:string):boolean{
 try{return native?native.show(caller,title,body,answerLabel,declineLabel):false;}catch{return false;}
}
/** Stop a call that is still ringing (notification on Android, native call screen on iPhone). */
export function stopRinging():void{try{native?.cancel();}catch{/* nothing to stop */}}
/** Android: leave the over-the-lock-screen mode. iPhone: end the call shown on the native call screen. */
export function releaseLockScreen():void{try{native?.release();}catch{/* nothing shown */}}
export function canRingFullScreen():boolean{try{return native?native.canUseFullScreen():false;}catch{return false;}}
/** Android 14+: settings page to let calls ring over the lock screen. */
export function openFullScreenSettings():boolean{try{return !!native?.openFullScreenSettings?.();}catch{return false;}}
export function voipToken():string|null{try{return native?.voipToken?.()??null;}catch{return null;}}
export function nativeCallRinging():boolean{try{return !!native?.isRinging?.();}catch{return false;}}
export function takeCallActions():CallRingerAction[]{try{return native?.takePendingActions?.()??[];}catch{return [];}}
export function onCallRingerChange(listener:()=>void):()=>void{
 try{const sub=native?.addListener?.('onCallRingerChange',listener);return()=>sub?.remove();}catch{return()=>{};}
}
/** Wait briefly for the iPhone VoIP token, which arrives just after launch. */
export async function waitForVoipToken(ms=4000):Promise<string|null>{
 if(!nativeCallScreen)return null;
 const start=Date.now();
 while(Date.now()-start<ms){const token=voipToken();if(token)return token;await new Promise(r=>setTimeout(r,250));}
 return voipToken();
}
