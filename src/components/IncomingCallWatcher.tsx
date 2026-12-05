import {tc} from '../lib/theme-mode';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Linking,Modal,Pressable,StyleSheet,Text,Vibration,View} from 'react-native';
import {usePathname,useRouter} from 'expo-router';
import type * as NotificationTypes from 'expo-notifications';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {declineDirectCall,pendingDirectCall,type DirectCallInvitation} from '../lib/direct-call-api';
import {getNativeNotifications} from '../lib/optional-notifications.cjs';
import {JynloIcon} from './JynloIcon';
import {nativeCallRinging,nativeCallScreen,onCallRingerChange,releaseLockScreen,stopRinging,takeCallActions} from '../../modules/jynlo-call-ringer';

/**
 * Whatever screen is open, a call ringing for this account takes the whole screen
 * with Atender / Recusar, like a phone call. It checks every few seconds while the
 * app is open, and right away when a call notification arrives.
 */
export function IncomingCallWatcher(){
 const auth=useAuth(),router=useRouter(),pathname=usePathname(),insets=useSafeAreaInsets();
 const [call,setCall]=useState<DirectCallInvitation|null>(null);
 const [busy,setBusy]=useState(false);
 const dismissed=useRef(new Set<string>());
 const onCallScreen=pathname==='/messages/call';
 // "Recusar" on the ringing notification opens the app with ?decline=1: decline that caller's call.
 const declineCaller=useRef<string|null>(null);
 useEffect(()=>{
  const read=(url:string|null|undefined)=>{
   if(!url)return;
   const match=/[?&]incomingCall=([^&]+)/.exec(url);
   if(match){stopRinging();if(/[?&]decline=1/.test(url))declineCaller.current=decodeURIComponent(match[1]??"").toLowerCase();}
  };
  void Linking.getInitialURL().then(read).catch(()=>{});
  const sub=Linking.addEventListener('url',event=>read(event.url));
  return()=>sub.remove();
 },[]);
 // iPhone: what was tapped on the native call screen (answer / decline / hang up).
 const onCallScreenRef=useRef(onCallScreen);onCallScreenRef.current=onCallScreen;
 useEffect(()=>{
  if(!nativeCallScreen)return;
  const drain=()=>{
   for(const action of takeCallActions()){
    if(!/^[A-Za-z0-9._@-]{1,128}$/.test(action.caller))continue;
    if(action.type==='answer'){
     setCall(null);router.push({pathname:'/messages/call',params:{peer:action.caller,answer:'voice'}});
    }else if(action.type==='decline'){
     declineCaller.current=action.caller.toLowerCase();void check();
    }else if(action.type==='hangup'&&onCallScreenRef.current){
     // Closing the call screen ends the call.
     router.back();
    }
   }
  };
  drain();
  const stop=onCallRingerChange(drain);
  const resume=AppState.addEventListener('change',state=>{if(state==='active')drain();});
  return()=>{stop();resume.remove();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[auth.token]);
 // Leaving the call screen ends the "over the lock screen" mode.
 const wasOnCall=useRef(false);
 useEffect(()=>{
  if(onCallScreen){wasOnCall.current=true;stopRinging();}
  else if(wasOnCall.current){wasOnCall.current=false;releaseLockScreen();}
 },[onCallScreen]);
 const check=useCallback(async()=>{
  if(!auth.token||AppState.currentState!=='active')return;
  try{
   const invitation=await pendingDirectCall(auth.token);
   const live=invitation&&Date.parse(invitation.expiresAt)>Date.now()&&!dismissed.current.has(invitation.callId)?invitation:null;
   if(live&&declineCaller.current&&live.caller.toLowerCase()===declineCaller.current){
    declineCaller.current=null;dismissed.current.add(live.callId);
    try{await declineDirectCall(live.callId,auth.token);}catch{/* It expires on its own. */}
    releaseLockScreen();setCall(null);return;
   }
   if(!live)stopRinging();
   setCall(current=>current?.callId===live?.callId?current:live);
  }catch{/* A failed check never shows or hides a call by itself. */}
 },[auth.token]);
 useEffect(()=>{
  if(!auth.token){setCall(null);return;}
  void check();
  const timer=setInterval(()=>void check(),4000);
  const resume=AppState.addEventListener('change',state=>{if(state==='active')void check();});
  let received:{remove:()=>void}|null=null;
  try{
   const Notifications=getNativeNotifications() as typeof NotificationTypes|null;
   if(Notifications)received=Notifications.addNotificationReceivedListener(()=>void check());
  }catch{/* Polling still finds the call without native push. */}
  return()=>{clearInterval(timer);resume.remove();received?.remove();};
 },[auth.token,check]);
 // On iPhone the native call screen may already be ringing: don't show a second one.
 const visible=!!call&&!onCallScreen&&!(nativeCallScreen&&nativeCallRinging());
 // Ring with a vibration pattern while it is on screen.
 useEffect(()=>{
  if(!visible)return;
  stopRinging();
  Vibration.vibrate([0,700,900],true);
  return()=>Vibration.cancel();
 },[visible,call?.callId]);
 // Stop showing it when the call expires.
 useEffect(()=>{
  if(!call)return;
  const left=Date.parse(call.expiresAt)-Date.now();
  const timer=setTimeout(()=>setCall(null),Math.max(0,left));
  return()=>clearTimeout(timer);
 },[call]);
 if(!visible||!call)return null;
 const video=call.media==='video';
 const open=(answer:'video'|'voice')=>{
  dismissed.current.add(call.callId);setCall(null);
  router.push({pathname:'/messages/call',params:{peer:call.caller,answer}});
 };
 const decline=async()=>{
  if(busy||!auth.token)return;
  setBusy(true);dismissed.current.add(call.callId);
  try{await declineDirectCall(call.callId,auth.token);}catch{/* It expires on its own. */}
  finally{setBusy(false);setCall(null);releaseLockScreen();}
 };
 return <Modal visible transparent={false} animationType="fade" onRequestClose={()=>void decline()}>
  <View style={[styles.screen,{paddingTop:insets.top+40,paddingBottom:insets.bottom+40}]}>
   <View style={styles.who}>
    <View style={styles.avatar}><Text maxFontSizeMultiplier={1.3} style={styles.initial}>{call.caller.charAt(0).toUpperCase()}</Text></View>
    <Text maxFontSizeMultiplier={1.3} style={styles.name}>@{call.caller}</Text>
    <Text style={styles.kind}>{t('Chamada a entrar…')}</Text>
   </View>
   <View style={styles.actions}>
    <View style={styles.action}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Recusar chamada')} disabled={busy}
      onPress={()=>void decline()} style={[styles.round,styles.decline]}><JynloIcon name="hangup" size={30} color={tc('#fff')}/></Pressable>
     <Text style={styles.label}>{t('Recusar')}</Text>
    </View>
    {video?<View style={styles.action}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Atender com câmara')} disabled={busy}
      onPress={()=>open('video')} style={[styles.round,styles.neutral]}><JynloIcon name="video" size={28} color={tc('#fff')}/></Pressable>
     <Text style={styles.label}>{t('Com câmara')}</Text>
    </View>:null}
    <View style={styles.action}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Atender chamada de {v}',{v:call.caller})} disabled={busy}
      onPress={()=>open('voice')} style={[styles.round,styles.accept]}><JynloIcon name="microphone" size={30} color={tc('#fff')}/></Pressable>
     <Text style={styles.label}>{t('Atender')}</Text>
    </View>
   </View>
  </View>
 </Modal>;
}

const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:tc('#06222B'),justifyContent:'space-between',alignItems:'center'},
 who:{alignItems:'center',gap:10,marginTop:40},
 avatar:{width:128,height:128,borderRadius:64,backgroundColor:tc('#E0457B'),alignItems:'center',justifyContent:'center',borderWidth:4,borderColor:tc('rgba(255,255,255,0.18)')},
 initial:{color:tc('#fff'),fontSize:56,fontWeight:'800'},
 name:{color:tc('#fff'),fontSize:26,fontWeight:'900'},
 kind:{color:tc('#BFE3E6'),fontSize:15},
 actions:{flexDirection:'row',gap:44,alignItems:'flex-start'},
 action:{alignItems:'center',gap:8},
 round:{width:72,height:72,borderRadius:36,alignItems:'center',justifyContent:'center'},
 decline:{backgroundColor:tc('#E24B4A')},accept:{backgroundColor:tc('#23B26D')},neutral:{backgroundColor:tc('rgba(255,255,255,0.18)')},
 label:{color:tc('#fff'),fontSize:13,fontWeight:'700'},
});
