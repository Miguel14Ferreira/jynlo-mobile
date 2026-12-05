import {tc} from '../lib/theme-mode';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {RecordingPresets,requestRecordingPermissionsAsync,setAudioModeAsync,useAudioRecorder,useAudioRecorderState,type RecordingOptions} from 'expo-audio';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {Glyph} from './Glyph';
import {sendChatVoice,VOICE_MAX_MS,type VoiceChatTarget} from '../lib/chat-voice-attachment';
import {tapFeedback} from '../lib/haptics';

// Mono AAC at 64 kbps: clear speech, about 1 MB for two minutes.
const VOICE_OPTIONS:RecordingOptions={...RecordingPresets.HIGH_QUALITY,numberOfChannels:1,bitRate:64000};
const clock=(ms:number)=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

type Props={target:VoiceChatTarget;token:string|null;enabled:boolean;replyId?:number|null;
 onSent:(replyId?:number|null)=>void|Promise<void>;onError?:(message:string)=>void};

/**
 * Voice notes, like WhatsApp: the microphone sits where «send» is while the box is empty.
 * Tap to record; the bar covers the composer with the time, ✕ to discard and ↑ to send. Stops at 2 minutes.
 */
export default function ChatVoiceComposer({target,token,enabled,replyId,onSent,onError}:Props){
 const recorder=useAudioRecorder(VOICE_OPTIONS);
 const state=useAudioRecorderState(recorder,250);
 const [recording,setRecording]=useState(false),[busy,setBusy]=useState(false);
 const startingRef=useRef(false);
 const stopMode=()=>{void setAudioModeAsync({allowsRecording:false,playsInSilentMode:true}).catch(()=>{});};
 async function start(){
  if(!enabled||!token||busy||recording||startingRef.current)return;
  startingRef.current=true;
  try{
   const permission=await requestRecordingPermissionsAsync();
   if(!permission.granted){
    Alert.alert(t('Microfone sem autorização'),t('Autoriza o microfone nas definições do telemóvel para enviares mensagens de voz.'),[
     {text:t('Cancelar'),style:'cancel'},{text:t('Abrir definições'),onPress:()=>{void Linking.openSettings().catch(()=>{});}}]);
    return;
   }
   await setAudioModeAsync({allowsRecording:true,playsInSilentMode:true});
   await recorder.prepareToRecordAsync();
   recorder.record();
   setRecording(true);tapFeedback('light');
  }catch{onError?.(t('Não foi possível começar a gravar. Tenta novamente.'));stopMode();}
  finally{startingRef.current=false;}
 }
 async function finish(send:boolean){
  if(!recording||busy)return;
  setBusy(true);
  try{
   await recorder.stop();
   setRecording(false);stopMode();
   const uri=recorder.uri;
   if(!send)return;
   if(!uri||!token)throw Error(t('A gravação já não está disponível.'));
   if((state.durationMillis||0)<700)throw Error(t('Mantém a gravação pelo menos um segundo.'));
   const sentReply=replyId??null;
   await sendChatVoice(target,token,uri,sentReply);
   tapFeedback('success');
   await onSent(sentReply);
  }catch(e){onError?.(e instanceof Error?e.message:t('Não foi possível enviar a mensagem de voz.'));}
  finally{setBusy(false);}
 }
 // Two minutes at most: stop and send automatically.
 useEffect(()=>{if(recording&&!busy&&(state.durationMillis||0)>=VOICE_MAX_MS)void finish(true);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[state.durationMillis,recording,busy]);
 // Leaving the chat discards an unfinished recording.
 useEffect(()=>()=>{try{if(recorder.isRecording)void recorder.stop();}catch{}stopMode();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Gravar mensagem de voz')} disabled={!enabled||busy||recording}
   onPress={()=>{void start();}} style={[styles.mic,(!enabled)&&{opacity:.5}]}>
   <Glyph name="mic" size={23} color={C.background}/></Pressable>
  {recording||busy?<View style={styles.bar} accessibilityLiveRegion="polite">
   <Pressable accessibilityRole="button" accessibilityLabel={t('Descartar gravação')} disabled={busy} onPress={()=>{void finish(false);}} style={styles.round}>
    <Glyph name="trash-outline" size={21} color={tc('#FF8A80')}/></Pressable>
   <View style={styles.middle}>
    <View style={styles.dot}/>
    <Text style={styles.time}>{clock(state.durationMillis||0)}</Text>
    <Text style={styles.hint} numberOfLines={1}>{busy?t('A enviar…'):t('A gravar · máx. 2 min')}</Text>
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Enviar mensagem de voz')} disabled={busy} onPress={()=>{void finish(true);}} style={styles.mic}>
    {busy?<ActivityIndicator color={C.background}/>:<Glyph name="arrow-up" size={23} color={C.background}/>}</Pressable>
  </View>:null}
 </>;
}
const styles=StyleSheet.create({
 mic:{width:48,height:48,borderRadius:24,backgroundColor:tc('#22D3C5'),alignItems:'center',justifyContent:'center'},
 bar:{position:'absolute',left:0,right:0,top:0,bottom:0,zIndex:5,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.background},
 round:{width:48,height:48,borderRadius:24,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center'},
 middle:{flex:1,minHeight:48,borderRadius:24,backgroundColor:C.surface2,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:16},
 dot:{width:10,height:10,borderRadius:5,backgroundColor:tc('#FF5A5F')},
 time:{color:C.white,fontSize:16,fontWeight:'800',fontVariant:['tabular-nums']},
 hint:{color:C.muted,fontSize:13,flex:1},
});
