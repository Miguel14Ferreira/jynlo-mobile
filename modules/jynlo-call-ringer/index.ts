import {Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo';

type CallRinger={
 show(caller:string,title:string,body:string,answerLabel:string,declineLabel:string):boolean;
 cancel():void;
 release():void;
 canUseFullScreen():boolean;
};
/** Android only, and only in builds that include the native module. */
const native=Platform.OS==='android'?requireOptionalNativeModule<CallRinger>('JynloCallRinger'):null;
export const callRingerAvailable=!!native;
export function ringIncomingCall(caller:string,title:string,body:string,answerLabel:string,declineLabel:string):boolean{
 try{return native?native.show(caller,title,body,answerLabel,declineLabel):false;}catch{return false;}
}
export function stopRinging():void{try{native?.cancel();}catch{/* nothing to stop */}}
export function canRingFullScreen():boolean{try{return native?native.canUseFullScreen():false;}catch{return false;}}
export function releaseLockScreen():void{try{native?.release();}catch{/* not shown over the lock screen */}}
