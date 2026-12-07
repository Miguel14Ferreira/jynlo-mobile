import {AppState} from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import {ringIncomingCall,stopRinging} from '../../modules/jynlo-call-ringer';
import {t} from '../lib/i18n';
import {dismissConversationAlerts} from './chat-read';

/**
 * A call ringing while the app is closed or the phone is locked arrives as a
 * data-only push. This task runs in the background and rings like a phone call.
 * With the app open, the in-app incoming call screen is used instead.
 */
export const CALL_PUSH_TASK='jynlo-call-push';

type CallPush={kind?:string;caller?:string;title?:string;body?:string;conv?:string};

export function readCallPush(raw:unknown):CallPush|null{
 const candidates:unknown[]=[];
 const value=raw as {data?:unknown;notification?:{data?:unknown;request?:{content?:{data?:unknown}}}}|null;
 if(value&&typeof value==='object'){
  const data=value.data as {dataString?:unknown;body?:unknown}|undefined;
  if(data&&typeof data==='object'){
   if(typeof data.dataString==='string')candidates.push(data.dataString);
   if(typeof data.body==='string')candidates.push(data.body);
   candidates.push(data);
  }
  candidates.push(value.notification?.request?.content?.data,value.notification?.data);
 }
 for(const item of candidates){
  let parsed:unknown=item;
  if(typeof item==='string'){try{parsed=JSON.parse(item);}catch{continue;}}
  if(parsed&&typeof parsed==='object'&&typeof (parsed as CallPush).kind==='string'){
   const push=parsed as CallPush;
   if(push.kind==='call'||push.kind==='call-ended'||push.kind==='chat-read')return push;
  }
 }
 return null;
}

TaskManager.defineTask(CALL_PUSH_TASK,async({data,error})=>{
 if(error)return;
 const push=readCallPush(data);
 if(!push)return;
 // Read on the website or another phone: clear that conversation's alerts here too (like WhatsApp).
 if(push.kind==='chat-read'){await dismissConversationAlerts(push.conv);return;}
 if(push.kind==='call-ended'){stopRinging();return;}
 const caller=typeof push.caller==='string'?push.caller:'';
 if(!/^[A-Za-z0-9._@-]{1,128}$/.test(caller))return;
 // The app is open: the incoming call screen inside the app already rings.
 if(AppState.currentState==='active')return;
 ringIncomingCall(caller,push.title||t('Chamada a entrar'),push.body||t('{v} está a ligar-te',{v:caller}),t('Atender'),t('Recusar'));
});

export function registerCallPushTask(){
 void Notifications.registerTaskAsync(CALL_PUSH_TASK).catch(()=>{/* Older builds keep the normal call notification. */});
}
registerCallPushTask();
// With the app open the background task is not called: the same silent push arrives here.
try{
 Notifications.addNotificationReceivedListener(notification=>{
  const push=readCallPush({notification});
  if(push?.kind==='chat-read')void dismissConversationAlerts(push.conv);
 });
}catch{/* Notifications unavailable (web export). */}
