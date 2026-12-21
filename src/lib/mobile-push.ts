import {Platform} from 'react-native';
// Load expo-notifications only when the user enables push or logs out.
// expo-crypto is only needed if push opt-in creates a new installation ID.
import {callRingerAvailable} from '../../modules/jynlo-call-ringer';
import {currentLanguage} from './i18n-core.cjs';
import {t} from './i18n';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import {DEMO_MODE} from './api';
import {registerPushDevice,unregisterPushDevice,getPushDeviceStatus} from './push-device-api';

const INSTALL_ID_KEY='jynlo.mobile.push.installId';
const REGISTERED_ACCOUNT_KEY='jynlo.mobile.push.account';
// Logout invalidates native permission and registration tasks still in flight.
let pushOperationEpoch=0;
let pushOptInPending=false;
/** Immediately invalidate pending opt-in; no SecureStore or native bridge needed. */
export function invalidatePendingPushRegistration():void{pushOperationEpoch++;}

function projectId():string{
 const configured=Constants.easConfig?.projectId||Constants.expoConfig?.extra?.eas?.projectId||
  process.env.EXPO_PUBLIC_JYNLO_EAS_PROJECT_ID;
 if(typeof configured!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(configured))
  throw Error('O projeto Expo EAS ainda não está configurado para notificações push.');
 return configured;
}
async function installId():Promise<string>{
 const saved=await SecureStore.getItemAsync(INSTALL_ID_KEY);
 if(saved)return saved;
 const Crypto=await import('expo-crypto');
 const id=Crypto.randomUUID();
 await SecureStore.setItemAsync(INSTALL_ID_KEY,id);
 return id;
}
export async function pushRegistrationStatus(username:string,token:string):Promise<boolean>{
 if(!username||!token||DEMO_MODE)return false;
 // A stale status query cannot remove a registration created by a newer opt-in.
 const revision=pushOperationEpoch;
 if(pushOptInPending)return false;
 const registered=await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY);
 if(registered!==username.toLowerCase()||pushOperationEpoch!==revision||pushOptInPending)return false;
 const id=await SecureStore.getItemAsync(INSTALL_ID_KEY);
 if(!id||pushOperationEpoch!==revision||pushOptInPending)return false;
 // Local ownership alone is insufficient: the backend must confirm it.
 const actual=await getPushDeviceStatus(token,id);
 if(pushOperationEpoch!==revision||pushOptInPending)return false;
 if(!actual){
  const latest=await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY);
  if(pushOperationEpoch===revision&&!pushOptInPending&&latest===registered)
   await SecureStore.deleteItemAsync(REGISTERED_ACCOUNT_KEY);
 }
 return actual;
}
/** A standalone APK must contain Firebase client configuration before requesting an FCM token. */
export function androidPushConfigured():boolean{
 return Platform.OS!=='android'||Constants.expoConfig?.extra?.nativePushConfigured===true;
}
/** Explicit opt-in only. No permission prompt occurs at launch or login. */
export async function enableMobilePush(username:string,token:string):Promise<void>{
 if(DEMO_MODE||!username||!token)throw Error('Inicia sessão para ativar notificações.');
 if(Platform.OS!=='android'&&Platform.OS!=='ios')throw Error('Notificações só disponíveis em Android e iOS.');
 if(!androidPushConfigured())throw Error('As notificações Android ainda precisam da configuração Firebase. A lista de notificações da Jynlo continua disponível nesta página.');
 if(pushOptInPending)throw Error('Já existe uma ativação de notificações em curso neste dispositivo.');
 pushOptInPending=true;
 try{
 const operation=++pushOperationEpoch;
 const ensureActive=()=>{if(operation!==pushOperationEpoch)throw Error('Ativação cancelada após mudança de sessão.');};
 const prior=await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY);
 if(prior&&prior!==username.toLowerCase())
  throw Error('Este dispositivo ainda tem o registo push de outra conta. Entra nessa conta e desativa as notificações antes de ativá-las nesta. Por segurança não é possível transferir o registo automaticamente.');
 const easProjectId=projectId();
 const Notifications=await import('expo-notifications');
 ensureActive();
 if(Platform.OS==='android'){
  await ensureNotificationChannels();
 }
 const current=await Notifications.getPermissionsAsync();
 const permission=current.granted?current:await Notifications.requestPermissionsAsync();
 if(!permission.granted)throw Error('Não concedeste permissão para notificações. Podes alterar nas definições do telemóvel.');
 ensureActive();
 let expoPushToken:string;
 try{expoPushToken=(await Notifications.getExpoPushTokenAsync({projectId:easProjectId})).data;}
 catch(e){
  const reason=e instanceof Error?e.message:'';
  if(/FirebaseApp|Firebase|FCM|SERVICE_NOT_AVAILABLE/i.test(reason))
   throw Error('O Firebase/FCM não está operacional nesta APK. Confirma o ficheiro google-services.json e as credenciais da build Preview.');
  throw Error('Não foi possível obter o token push neste dispositivo. Verifica os Google Play Services e a ligação à Internet.');
 }
 ensureActive();
 const deviceId=await installId();
 ensureActive();
 await registerPushDevice(token,{
  deviceId,expoPushToken,
  platform:Platform.OS as 'android'|'ios',
  language:currentLanguage(),
  callRinger:callRingerAvailable,
  channels:Platform.OS==='android',
  // No VoIP background mode on iOS for now: calls ring through the normal push.
  voipToken:null
 });
 // Logout might happen while the server is processing the authenticated PUT.
 if(operation!==pushOperationEpoch){
  try{await unregisterPushDevice(token,deviceId);}
  catch{throw Error('A sessão mudou durante o registo. Não foi possível confirmar a revogação do dispositivo.');}
  throw Error('Ativação cancelada após mudança de sessão.');
 }
 try{
  await SecureStore.setItemAsync(REGISTERED_ACCOUNT_KEY,username.toLowerCase());
 }catch{
  // The server registered this device but local ownership could not be saved.
  // Compensate by revoking the just-created record while this token is valid.
  try{await unregisterPushDevice(token,deviceId);}
  catch{throw Error('O dispositivo foi registado, mas a confirmação local falhou e não foi possível revogar o registo. Volta a esta conta para tentar desativar as notificações.');}
  throw Error('Não foi possível guardar a ativação das notificações no telemóvel. Tenta novamente.');
 }
 // A local SecureStore write can finish after logout. Revoke and remove only
 // this account's marker; never let stale work re-enable notifications.
 if(operation!==pushOperationEpoch){
  try{await unregisterPushDevice(token,deviceId);}
  catch{throw Error('A sessão mudou durante a ativação. Não foi possível confirmar a revogação do dispositivo.');}
  if((await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY))===username.toLowerCase())
   await SecureStore.deleteItemAsync(REGISTERED_ACCOUNT_KEY);
  throw Error('Ativação cancelada após mudança de sessão.');
 }
 }finally{
  pushOptInPending=false;
 }
}
/** Server revocation is attempted before logout; local state remains if it fails. */
/**
 * After the app language changes, tell the server so lock-screen notifications
 * follow it. Only for a device already registered for this account; never asks
 * for permission and never registers a new device.
 */
export async function refreshPushLanguage(username:string,token:string):Promise<void>{
 if(DEMO_MODE||!username||!token||(Platform.OS!=='android'&&Platform.OS!=='ios'))return;
 if(!androidPushConfigured()||pushOptInPending)return;
 try{
  if((await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY))!==username.toLowerCase())return;
  const Notifications=await import('expo-notifications');
  if(!(await Notifications.getPermissionsAsync()).granted)return;
  const expoPushToken=(await Notifications.getExpoPushTokenAsync({projectId:projectId()})).data;
  const deviceId=await installId();
  if((await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY))!==username.toLowerCase())return;
  await registerPushDevice(token,{deviceId,expoPushToken,platform:Platform.OS as 'android'|'ios',
   language:currentLanguage()});
 }catch{
  // Best effort: the next manual activation sends the language again.
 }
}

const AUTO_ASKED_KEY='jynlo.mobile.push.autoAsked.';

/**
 * Notifications are on by default: the first time an account opens the app on
 * this device, ask for the system permission once and register the device.
 * Never asks again (the person can still turn them on in Notificações), never
 * takes over a device registered to another account, and never throws.
 */
export async function autoEnablePushOnce(username:string,token:string):Promise<void>{
 if(DEMO_MODE||!username||!token||(Platform.OS!=='android'&&Platform.OS!=='ios'))return;
 if(!androidPushConfigured()||pushOptInPending)return;
 const key=AUTO_ASKED_KEY+username.toLowerCase().replace(/[^a-z0-9._-]/g,'_');
 try{
  if(await SecureStore.getItemAsync(key))return;
  const other=await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY);
  if(other&&other!==username.toLowerCase())return;
  if(other===username.toLowerCase()){await SecureStore.setItemAsync(key,'1');return;}
  const Notifications=await import('expo-notifications');
  const current=await Notifications.getPermissionsAsync();
  // A person who already refused in the system settings is not asked again.
  if(!current.granted&&current.canAskAgain===false){await SecureStore.setItemAsync(key,'1');return;}
  await SecureStore.setItemAsync(key,'1');
  await enableMobilePush(username,token);
 }catch{
  // Refused or unavailable: the Notificações screen still offers it.
 }
}

const LAST_SYNC_KEY='jynlo.mobile.push.lastSync.';
const RESYNC_MS=12*60*60*1000;

/**
 * Keeps this phone able to receive notifications with the app closed. Runs on every start and when the
 * app comes back: with the permission already given it registers the device again (the push token can
 * change, or the server may have dropped it); without it, asks again at most once a week while the
 * system still allows asking. Never takes over a device registered to another account; never throws.
 */
export async function keepPushRegistered(username:string,token:string):Promise<'registered'|'blocked'|'skipped'>{
 if(DEMO_MODE||!username||!token||(Platform.OS!=='android'&&Platform.OS!=='ios'))return 'skipped';
 if(!androidPushConfigured()||pushOptInPending)return 'skipped';
 const account=username.toLowerCase().replace(/[^a-z0-9._-]/g,'_');
 try{
  const other=await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY);
  if(other&&other!==username.toLowerCase())return 'skipped';
  const Notifications=await import('expo-notifications');
  const current=await Notifications.getPermissionsAsync();
  const now=Date.now();
  if(current.granted){
   const last=Number(await SecureStore.getItemAsync(LAST_SYNC_KEY+account)||0);
   if(other===username.toLowerCase()&&now-last<RESYNC_MS)return 'registered';
   await enableMobilePush(username,token);
   await SecureStore.setItemAsync(LAST_SYNC_KEY+account,String(now));
   return 'registered';
  }
  if(current.canAskAgain===false)return 'blocked';
  // Never a cold system prompt: the intro screen (first time) or a game moment asks with an explanation.
  return 'skipped';
 }catch{
  return 'skipped';
 }
}

/** For the home banner: are phone notifications off for this app? */
export async function pushPermissionState():Promise<'granted'|'ask'|'blocked'|'unknown'>{
 if(DEMO_MODE||(Platform.OS!=='android'&&Platform.OS!=='ios')||!androidPushConfigured())return 'unknown';
 try{
  const Notifications=await import('expo-notifications');
  const current=await Notifications.getPermissionsAsync();
  return current.granted?'granted':current.canAskAgain===false?'blocked':'ask';
 }catch{return 'unknown';}
}

export async function disableMobilePush(username:string,token:string):Promise<void>{
 // Invalidate an opt-in still waiting for native permission, Firebase or HTTP.
 invalidatePendingPushRegistration();
 if(!username||!token||DEMO_MODE)return;
 const registered=await SecureStore.getItemAsync(REGISTERED_ACCOUNT_KEY);
 if(registered!==username.toLowerCase())return;
 const id=await SecureStore.getItemAsync(INSTALL_ID_KEY);
 if(id)await unregisterPushDevice(token,id);
 await SecureStore.deleteItemAsync(REGISTERED_ACCOUNT_KEY);
}

/** Clear notification presentation without making logout depend on a broken native bridge. */
export async function clearNativePushPresentation():Promise<void>{
 let Notifications:typeof import('expo-notifications');
 try{Notifications=await import('expo-notifications');}
 catch{return;}
 try{await Notifications.clearLastNotificationResponse();}catch{}
 try{await Notifications.dismissAllNotificationsAsync();}catch{}
}

/**
 * With the app open, show the alert and play the message sound, like Instagram.
 * The server already stays silent for the chat the person has open.
 */
/** One Android channel per kind, so people choose sound and pop-ups per kind in the phone settings (like Instagram). */
export const NOTIFICATION_CHANNELS:ReadonlyArray<{id:string;name:string;high:boolean}>=[
 {id:'jynlo-games',name:'Jogos e convites',high:true},
 {id:'jynlo-messages',name:'Mensagens e menções',high:true},
 {id:'jynlo-calls',name:'Chamadas',high:true},
 {id:'jynlo-payments',name:'Pagamentos',high:true},
 {id:'jynlo-community',name:'Comunidades, equipas e torneios',high:true},
 {id:'jynlo-social',name:'Gostos, comentários e seguidores',high:false},
 {id:'jynlo-other',name:'Outros avisos',high:false},
];

/** Creates the channels as soon as the app opens, so they all show in the phone settings. */
export async function ensureNotificationChannels():Promise<void>{
 if(DEMO_MODE||Platform.OS!=='android')return;
 try{
  const Notifications=await import('expo-notifications');
  for(const c of NOTIFICATION_CHANNELS){
   await Notifications.setNotificationChannelAsync(c.id,{
    name:t(c.name),
    importance:c.high?Notifications.AndroidImportance.HIGH:Notifications.AndroidImportance.DEFAULT,
    sound:'default',
    showBadge:true,
    lockscreenVisibility:Notifications.AndroidNotificationVisibility.PRIVATE,
    vibrationPattern:c.id==='jynlo-calls'?[0,800,400,800]:[0,250],
   });
  }
 }catch{/* push is optional on this build */}
}

/** Opens this app's notification page in the phone settings (sound, pop-up, lock screen). */
export async function openPhoneNotificationSettings():Promise<void>{
 try{
  if(Platform.OS==='android'){
   const IntentLauncher=await import('expo-intent-launcher');
   await IntentLauncher.startActivityAsync('android.settings.APP_NOTIFICATION_SETTINGS',{
    extra:{'android.provider.extra.APP_PACKAGE':'com.jynlo.app'}});
   return;
  }
 }catch{/* fall back to the app settings below */}
 const {Linking}=await import('react-native');
 await Linking.openSettings().catch(()=>{});
}

export async function configureForegroundNotifications():Promise<void>{
 if(DEMO_MODE)return;
 void ensureNotificationChannels();
 try{
  const Notifications=await import('expo-notifications');
  Notifications.setNotificationHandler({handleNotification:async()=>({
   shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false
  })});
 }catch{/* push is optional on this build */}
}

const INTRO_KEY='jynlo.mobile.push.introShown.';
const CONTEXT_ASK_KEY='jynlo.mobile.push.contextAsk.';
/** Game-moment questions ("queres saber quando as equipas estiverem feitas?") at most every 3 days. */
const CONTEXT_ASK_MS=3*24*60*60*1000;
const accountKey=(username:string)=>username.toLowerCase().replace(/[^a-z0-9._-]/g,'_');

/** First time on a main screen with notifications off (and still askable): show the intro screen. */
export async function pushIntroNeeded(username:string):Promise<boolean>{
 if(!username||await pushPermissionState()!=='ask')return false;
 try{return !(await SecureStore.getItemAsync(INTRO_KEY+accountKey(username)));}catch{return false;}
}
export async function markPushIntroShown(username:string):Promise<void>{
 try{await SecureStore.setItemAsync(INTRO_KEY+accountKey(username),String(Date.now()));}catch{ /* shows again next time */ }
}
/** Turned off in the phone settings: remind at most once a week (the system can no longer ask). */
const BLOCKED_ASK_MS=7*24*60*60*1000;
/**
 * After joining or creating a game, accepting an invite or opening a chat: may we ask now?
 * 'ask' = the system prompt can still be shown; 'settings' = only the phone settings can turn them on.
 * Records the ask when it returns one of them.
 */
export async function claimPushContextAsk(username:string):Promise<'ask'|'settings'|null>{
 if(!username)return null;
 const state=await pushPermissionState();
 if(state!=='ask'&&state!=='blocked')return null;
 try{
  const key=CONTEXT_ASK_KEY+accountKey(username);
  const last=Number(await SecureStore.getItemAsync(key)||0);
  if(Date.now()-last<(state==='blocked'?BLOCKED_ASK_MS:CONTEXT_ASK_MS))return null;
  await SecureStore.setItemAsync(key,String(Date.now()));
  return state==='blocked'?'settings':'ask';
 }catch{return null;}
}
