import React,{useCallback,useEffect,useState} from 'react';
import {Glyph} from './Glyph';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {JynloIcon} from './JynloIcon';
import {groupCallStatus,type GroupCallKind,type GroupCallStatus} from '../lib/direct-call-api';

/**
 * Call buttons for a group conversation, and "Chamada a decorrer · Entrar" while one is on.
 * Nobody is rung: members join when they like; the call ends when the last person leaves.
 */
export function GroupCallBar({kind,id,title,token}:{kind:GroupCallKind;id:string|number;title:string;token:string|null}){
 const router=useRouter();
 const [status,setStatus]=useState<GroupCallStatus|null>(null);
 const load=useCallback(()=>{
  if(!token)return;
  groupCallStatus(kind,String(id),token).then(setStatus).catch(()=>setStatus(null));
 },[kind,id,token]);
 useEffect(()=>{
  load();
  const timer=setInterval(()=>{if(AppState.currentState==='active')load();},20000);
  return()=>clearInterval(timer);
 },[load]);
 if(!token)return null;
 const open=(media:'voice'|'video')=>router.push({pathname:'/messages/call',params:{group:kind+':'+id,title,media}});
 return <View style={styles.wrap}>
  {status?.active?<Pressable accessibilityRole="button" onPress={()=>open(status.media??'voice')} style={styles.live}>
   <Text style={styles.liveText}><Glyph name={status.media==='video'?'videocam':'call'} size={13} color="#fff"/> {t('Chamada a decorrer')} · {status.participants===1?t('1 pessoa'):t('{n} pessoas',{n:status.participants})}</Text>
   <Text style={styles.join}>{t('Entrar')}</Text>
  </Pressable>:<View style={styles.buttons}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Chamada de grupo')} onPress={()=>open('voice')} style={styles.btn}><JynloIcon name="microphone" size={17} color={C.mint}/><Text style={styles.btnText}>{t('Chamada')}</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Videochamada de grupo')} onPress={()=>open('video')} style={styles.btn}><JynloIcon name="video" size={17} color={C.mint}/><Text style={styles.btnText}>{t('Vídeo')}</Text></Pressable>
  </View>}
 </View>;
}
const styles=StyleSheet.create({
 wrap:{paddingVertical:6,paddingHorizontal:12},
 buttons:{flexDirection:'row',gap:8,justifyContent:'flex-end'},
 btn:{minHeight:36,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:C.border,flexDirection:'row',alignItems:'center',gap:6},
 btnText:{color:C.white,fontWeight:'700',fontSize:13},
 live:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,padding:10,borderRadius:12,borderWidth:1,borderColor:'rgba(98,230,196,.45)',backgroundColor:'rgba(98,230,196,.1)'},
 liveText:{color:C.mint,fontWeight:'800',flex:1},
 join:{color:'#06201b',backgroundColor:C.mint,fontWeight:'800',paddingHorizontal:14,paddingVertical:6,borderRadius:999,overflow:'hidden'},
});
