import {tc} from '../lib/theme-mode';
import React,{useRef,useState} from 'react';
import {ActivityIndicator,Modal,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import StoryPhotoEditor,{type StoryPhotoEditorHandle} from './StoryPhotoEditor';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';

/**
 * Edit a photo before posting it (Instagram-style): zoom and frame with two fingers, mirror, filters and drawing.
 * Uses the same editor as Stories, in the 4:5 post format. "Concluído" returns the flattened photo.
 */
export function PostPhotoEditModal({uri,onDone,onClose}:{uri:string|null;onDone:(editedUri:string)=>void;onClose:()=>void}){
 const insets=useSafeAreaInsets();
 const {width,height}=useWindowDimensions();
 const editor=useRef<StoryPhotoEditorHandle>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 // 4:5 frame that fits between the top bar and the editor tools.
 const frameWidth=Math.min(width,(height-insets.top-insets.bottom-140)*0.8);
 async function done(){
  if(busy)return;
  if(!editor.current?.edited()){onClose();return;}
  setBusy(true);setError('');
  try{
   const flattened=await editor.current.capture();
   if(!flattened)throw Error();
   onDone(flattened);
  }catch{setError(t('Não foi possível guardar a edição. Tenta outra vez.'));}
  finally{setBusy(false);}
 }
 return <Modal visible={!!uri} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
  <View style={[styles.screen,{paddingTop:insets.top+8,paddingBottom:insets.bottom+12}]}>
   <View style={styles.bar}>
    <Pressable accessibilityRole="button" onPress={onClose} disabled={busy} hitSlop={8}><Text style={styles.cancel}>{t('Cancelar')}</Text></Pressable>
    <Text style={styles.title}>{t('Editar foto')}</Text>
    <Pressable accessibilityRole="button" onPress={()=>{void done();}} disabled={busy} style={styles.done}>
     {busy?<ActivityIndicator color={C.background} size="small"/>:<Text style={styles.doneText}>{t('Concluído')}</Text>}</Pressable>
   </View>
   <Text style={styles.hint}>{t('Usa dois dedos para ampliar e arrasta para enquadrar.')}</Text>
   {uri?<View style={[styles.frame,{width:frameWidth,height:frameWidth*1.25}]}>
    <StoryPhotoEditor key={uri} ref={editor} uri={uri} disabled={busy}/>
   </View>:null}
   {error?<Text style={styles.error}>{error}</Text>:null}
  </View>
 </Modal>;
}

const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:tc('#020A10'),alignItems:'center',gap:10},
 bar:{width:'100%',flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,minHeight:48},
 title:{color:C.white,fontSize:17,fontWeight:'800'},
 cancel:{color:C.muted,fontSize:15,fontWeight:'700'},
 done:{backgroundColor:C.mint,borderRadius:12,paddingHorizontal:16,minHeight:40,justifyContent:'center'},
 doneText:{color:C.background,fontWeight:'800',fontSize:14},
 hint:{color:C.muted,fontSize:12},
 frame:{borderRadius:12,overflow:'hidden',backgroundColor:tc('#000')},
 error:{color:tc('#FCA5A5'),fontSize:13},
});
