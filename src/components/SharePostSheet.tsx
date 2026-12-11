import {tc} from '../lib/theme-mode';
import React,{useEffect,useRef,useState} from 'react';
import {KeyboardFrame} from './KeyboardFrame';
import {ActivityIndicator,Image,Linking,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {shareLinkOf,shareSend,shareTargets,type ShareTarget} from '../lib/share-api';

const MAX=15;
const keyOf=(x:Pick<ShareTarget,'kind'|'id'>)=>x.kind+':'+x.id;

/**
 * «Partilhar»: choose several people, groups or communities, add a note and send once;
 * or copy the link / open WhatsApp. Same as the website's share sheet.
 */
export function SharePostSheet({text,token,onClose}:{text:string|null;token:string|null;onClose:(summary?:string)=>void}){
 const [query,setQuery]=useState('');
 const [targets,setTargets]=useState<ShareTarget[]|null>(null);
 const [selected,setSelected]=useState<ShareTarget[]>([]);
 const [note,setNote]=useState(''),[sending,setSending]=useState(false),[error,setError]=useState('');
 const [copied,setCopied]=useState(false);
 const version=useRef(0);
 const link=shareLinkOf(text);
 useEffect(()=>{if(text){setQuery('');setSelected([]);setNote('');setError('');setCopied(false);}},[text]);
 useEffect(()=>{
  if(!text)return;
  const v=++version.current;
  setTargets(null);
  const timer=setTimeout(()=>{
   void shareTargets(query,token).then(list=>{if(v===version.current)setTargets(list);}).catch(()=>{if(v===version.current)setTargets([]);});
  },250);
  return()=>clearTimeout(timer);
 },[text,query,token]);
 const isOn=(x:ShareTarget)=>selected.some(s=>keyOf(s)===keyOf(x));
 function toggle(x:ShareTarget){
  setError('');
  if(isOn(x)){setSelected(list=>list.filter(s=>keyOf(s)!==keyOf(x)));return;}
  if(selected.length>=MAX){setError(t('Podes enviar a até 15 conversas de cada vez.'));return;}
  setSelected(list=>[...list,x]);
 }
 async function send(){
  if(!text||!token||!selected.length||sending)return;
  setSending(true);setError('');
  const body=(note.trim()?note.trim()+'\n\n':'')+text;
  try{
   const results=await shareSend(body,selected,token);
   const ok=results.filter(r=>r.sent).length;
   if(!ok){setError(t('Não foi possível enviar.'));return;}
   const failed=results.filter(r=>!r.sent).map(r=>selected.find(s=>s.kind===r.kind&&s.id===r.id)?.title||r.id);
   onClose((ok===1?t('Enviado ✓'):t('Enviado para {n} conversas ✓',{n:ok}))+(failed.length?'\n'+t('Não foi possível enviar para: {names}',{names:failed.join(', ')}):''));
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível enviar.'));}
  finally{setSending(false);}
 }
 async function copy(){
  if(!link)return;
  try{await Clipboard.setStringAsync(link);setCopied(true);setTimeout(()=>setCopied(false),2500);}catch{/* no clipboard */}
 }
 return <Modal visible={!!text} transparent animationType="slide" onRequestClose={()=>onClose()}>
  <KeyboardFrame style={styles.backdrop}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} style={{flex:1}} onPress={()=>onClose()}/>
   <SafeAreaView edges={['bottom']} style={styles.sheet}>
    <View style={styles.head}>
     <Text style={styles.title}>{t('Partilhar')}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={()=>onClose()} style={styles.close}><Text style={styles.closeText}>✕</Text></Pressable>
    </View>
    <TextInput value={query} onChangeText={setQuery} maxLength={60} autoCapitalize="none" autoCorrect={false}
     placeholder={t('Procurar pessoas, grupos ou comunidades')} placeholderTextColor={C.muted} style={styles.input} accessibilityLabel={t('Procurar')}/>
    {selected.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>
     {selected.map(s=><Pressable key={keyOf(s)} accessibilityRole="button" accessibilityLabel={t('Tirar {name}',{name:s.title})} onPress={()=>toggle(s)} style={styles.chip}>
      <Text style={styles.chipText}>{s.title} ✕</Text></Pressable>)}
    </ScrollView>:null}
    <ScrollView style={{maxHeight:300}} keyboardShouldPersistTaps="handled">
     {targets===null?<ActivityIndicator color={C.mint} style={{marginVertical:12}}/>:!targets.length?<Text style={styles.hint}>{t(query?'Sem resultados. Só podes partilhar com quem já conversas, nos teus grupos e comunidades.':'Ainda não tens conversas.')}</Text>:
      targets.map(x=>{const on=isOn(x);const photo=resolveJynloMedia(x.photoUrl);return <Pressable key={keyOf(x)} accessibilityRole="checkbox" accessibilityState={{checked:on}} onPress={()=>toggle(x)} style={[styles.item,on&&styles.itemOn]}>
       <View style={[styles.avatar,x.kind!=='direct'&&{borderRadius:12}]}>
        {photo?<Image source={{uri:photo}} style={styles.avatarImg}/>:<Text style={styles.avatarText}>{(x.title||'?').trim().charAt(0).toUpperCase()}</Text>}
       </View>
       <View style={{flex:1,minWidth:0}}>
        <Text numberOfLines={1} style={styles.name}>{x.title}</Text>
        <Text numberOfLines={1} style={styles.hint}>{x.kind==='direct'?x.subtitle:x.kind==='community'?t('Comunidade'):(x.subtitle||t('Grupo'))}</Text>
       </View>
       <View style={[styles.check,on&&styles.checkOn]}>{on?<Text style={styles.checkText}>✓</Text>:null}</View>
      </Pressable>;})}
    </ScrollView>
    <TextInput value={note} onChangeText={setNote} maxLength={300} multiline placeholder={t('Escreve uma mensagem (opcional)')}
     placeholderTextColor={C.muted} style={[styles.input,{minHeight:52}]} accessibilityLabel={t('Mensagem')}/>
    {error?<Text style={styles.error}>{error}</Text>:null}
    <Pressable accessibilityRole="button" disabled={!selected.length||sending} onPress={()=>{void send();}} style={[styles.send,(!selected.length||sending)&&{opacity:.45}]}>
     <Text style={styles.sendText}>{sending?t('A enviar…'):selected.length>1?t('Enviar a {n}',{n:selected.length}):t('Enviar')}</Text>
    </Pressable>
    {link?<View style={styles.outRow}>
     <Pressable accessibilityRole="button" onPress={()=>{void copy();}} style={styles.out}><Text style={styles.outText}>🔗 {copied?t('Link copiado ✓'):t('Copiar link')}</Text></Pressable>
     <Pressable accessibilityRole="button" onPress={()=>{void Linking.openURL('https://wa.me/?text='+encodeURIComponent(link)).catch(()=>{});}} style={styles.out}><Text style={styles.outText}>💬 WhatsApp</Text></Pressable>
    </View>:null}
   </SafeAreaView>
  </KeyboardFrame>
 </Modal>;
}

const styles=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:tc('rgba(0,0,0,.55)')},
 sheet:{backgroundColor:C.surface,borderTopLeftRadius:20,borderTopRightRadius:20,padding:16,gap:10},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 title:{color:C.white,fontWeight:'900',fontSize:18},
 close:{width:40,height:40,alignItems:'center',justifyContent:'center',borderRadius:20},
 closeText:{color:C.white,fontSize:16},
 input:{minHeight:44,paddingHorizontal:12,paddingVertical:8,borderRadius:12,borderWidth:1,borderColor:C.border,color:C.white,backgroundColor:C.surface2},
 chip:{paddingHorizontal:10,paddingVertical:5,borderRadius:999,backgroundColor:tc('rgba(122,229,197,.18)')},
 chipText:{color:C.mint,fontWeight:'800',fontSize:13},
 item:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8,paddingHorizontal:6,borderRadius:12},
 itemOn:{backgroundColor:tc('rgba(122,229,197,.12)')},
 avatar:{width:42,height:42,borderRadius:21,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:tc('#163F4D')},
 avatarImg:{width:'100%',height:'100%'},
 avatarText:{color:tc('#BFF7E9'),fontWeight:'800'},
 name:{color:C.white,fontWeight:'800'},
 hint:{color:C.muted,fontSize:13},
 check:{width:24,height:24,borderRadius:12,borderWidth:2,borderColor:tc('rgba(122,229,197,.5)'),alignItems:'center',justifyContent:'center'},
 checkOn:{backgroundColor:C.mint,borderColor:C.mint},
 checkText:{color:tc('#04211b'),fontWeight:'900'},
 error:{color:tc('#ffb4a8')},
 send:{minHeight:46,borderRadius:23,backgroundColor:C.mint,alignItems:'center',justifyContent:'center'},
 sendText:{color:tc('#04211b'),fontWeight:'900',fontSize:16},
 outRow:{flexDirection:'row',gap:8},
 out:{flex:1,minHeight:42,borderRadius:12,borderWidth:1,borderColor:C.border,alignItems:'center',justifyContent:'center'},
 outText:{color:C.white,fontWeight:'700'},
});
