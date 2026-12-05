import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {KeyboardFrame} from './KeyboardFrame';
import {ActivityIndicator,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {directConversationPeers,sendDirectChat} from '../lib/chat-api';

/** "Enviar por mensagem": sends a post to one of the user's conversations, or to a typed @username. */
export function SharePostSheet({text,token,onClose}:{text:string|null;token:string|null;onClose:(sentTo?:string)=>void}){
 const [peers,setPeers]=useState<string[]|null>(null);
 const [typed,setTyped]=useState(''),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  if(!text||!token)return;
  setPeers(null);setTyped('');setError('');
  let alive=true;
  void directConversationPeers(token).then(list=>{if(alive)setPeers(list.slice(0,30));}).catch(()=>{if(alive)setPeers([]);});
  return()=>{alive=false;};
 },[text,token]);
 const send=async(peer:string)=>{
  if(!text||!token||busy)return;
  setBusy(peer);setError('');
  try{await sendDirectChat(peer,text,token);onClose(peer);}
  catch(e){setError(e instanceof Error?e.message:t('Não foi possível enviar.'));}
  finally{setBusy(null);}
 };
 const clean=typed.trim().replace(/^@/,'');
 return <Modal visible={!!text} transparent animationType="slide" onRequestClose={()=>onClose()}>
  {/* The sheet moves up with the keyboard, so what is typed stays visible. */}
  <KeyboardFrame style={styles.backdrop}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} style={{flex:1}} onPress={()=>onClose()}/>
   <SafeAreaView edges={['bottom']} style={styles.sheet}>
    <Text style={styles.title}>{t('Enviar por mensagem')}</Text>
    {error?<Text style={styles.error}>{error}</Text>:null}
    <View style={styles.row}>
     <TextInput value={typed} onChangeText={v=>setTyped(v.replace(/\s/g,''))} maxLength={41} autoCapitalize="none" autoCorrect={false}
      placeholder={t('@utilizador')} placeholderTextColor={C.muted} style={styles.input} accessibilityLabel={t('Utilizador a quem enviar')}/>
     <Pressable accessibilityRole="button" disabled={!!busy||!/^[A-Za-z0-9_.-]{2,40}$/.test(clean)} onPress={()=>{void send(clean);}}
      style={[styles.send,(!!busy||!/^[A-Za-z0-9_.-]{2,40}$/.test(clean))&&{opacity:.5}]}><Text style={styles.sendText}>{t('Enviar')}</Text></Pressable>
    </View>
    {clean.length===1?<Text style={styles.hint}>{t('Escreve pelo menos 2 letras.')}</Text>:null}
    <Text style={styles.hint}>{t('Conversas recentes')}</Text>
    <ScrollView style={{maxHeight:300}} keyboardShouldPersistTaps="handled">
     {peers===null?<ActivityIndicator color={C.mint}/>:peers.length===0?<Text style={styles.hint}>{t('Ainda não tens conversas.')}</Text>:
      peers.filter(peer=>!clean||peer.toLowerCase().includes(clean.toLowerCase())).map(peer=><Pressable key={peer} accessibilityRole="button" disabled={!!busy} onPress={()=>{void send(peer);}} style={styles.peer}>
       <Text style={styles.peerText}>@{peer}</Text>
       {busy===peer?<ActivityIndicator color={C.mint}/>:<Text style={styles.peerAction}>{t('Enviar')}</Text>}
      </Pressable>)}
    </ScrollView>
   </SafeAreaView>
  </KeyboardFrame>
 </Modal>;
}

const styles=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:tc('rgba(0,0,0,.55)')},
 sheet:{backgroundColor:C.surface,borderTopLeftRadius:20,borderTopRightRadius:20,padding:16,gap:10},
 title:{color:C.white,fontWeight:'900',fontSize:18},
 row:{flexDirection:'row',gap:8},
 input:{flex:1,minHeight:44,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,color:C.white,backgroundColor:C.surface2},
 send:{minHeight:44,paddingHorizontal:16,borderRadius:22,backgroundColor:C.mint,justifyContent:'center'},
 sendText:{color:tc('#04211b'),fontWeight:'900'},
 hint:{color:C.muted,fontSize:13},
 error:{color:tc('#ffb4a8')},
 peer:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:C.border},
 peerText:{color:C.white,fontWeight:'800'},
 peerAction:{color:C.mint,fontWeight:'900'},
});
