import React,{useEffect,useRef,useState} from 'react';
import {KeyboardFrame} from './KeyboardFrame';
import {t} from '../lib/i18n';
import {Alert,Image,Keyboard,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Glyph} from './Glyph';
import {resolveJynloMedia} from '../lib/social-feed-api';
import type {ScrollViewInstance} from 'react-native';
import type {FeedItem,MobileMedia} from '../lib/types';
import {editPost,replacePostMedia} from '../lib/social-feed-api';
import {pickerMediaMime} from '../lib/picker-media-format.cjs';
import {albumError} from '../lib/post-album.cjs';
import {postMediaItems} from '../lib/post-album.cjs';
import {MobileTheme} from '../lib/theme';
import {CloseIconButton} from './CloseIconButton';

const C=MobileTheme.colors;
type Props={
 post:FeedItem|null;
 token:string|null;
 username:string|null;
 onClose:()=>void;
 onSaved:(updated:FeedItem,mediaReplaced:boolean)=>void;
};
/** Update the post's text/location without re-uploading or replacing existing media. */
export default function PostEditSheet({post,token,username,onClose,onSaved}:Props){
 const [text,setText]=useState('');
 const [location,setLocation]=useState('');
 const [replacementMedia,setReplacementMedia]=useState<MobileMedia[]>([]);
 const [picking,setPicking]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const lock=useRef(false);
 const editorScrollRef=useRef<ScrollViewInstance|null>(null);
 const generation=useRef(0);
 const currentIdentity=post&&token&&username&&post.authorUsername.toLowerCase()===username.toLowerCase()?
   String(post.postId)+'|'+username.toLowerCase()+'|'+token:null;
 useEffect(()=>{
   generation.current++;
   lock.current=false;setBusy(false);setError('');
   setText(post?.content||'');setLocation(post?.location||'');setReplacementMedia([]);setPicking(false);
   return ()=>{generation.current++;};
 },[post?.postId,token,username]);
 const visible=Boolean(currentIdentity&&post?.type==='POST'&&Number.isSafeInteger(post?.postId)&&(post?.postId??0)>0);
 const replacing=replacementMedia.length>0;
 const changed=Boolean(post&&(text.trim()!==(post.content||'').trim()||location.trim()!==(post.location||'').trim()||replacing));
 useEffect(()=>{
   if(!visible)return;
   const showEvent=Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow';
   const subscription=Keyboard.addListener(showEvent,()=>{
     const focused=TextInput.State.currentlyFocusedInput?.();
     if(focused)editorScrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(focused,28,true);
   });
   return()=>subscription.remove();
 },[visible]);
 function close(){
   if(lock.current)return;
   if(changed){
     Alert.alert(t('Descartar alterações?'),t('As alterações à publicação e aos ficheiros selecionados serão perdidas.'),[
       {text:t('Continuar a editar'),style:'cancel'},
       {text:t('Descartar'),style:'destructive',onPress:onClose}
     ]);
   }else onClose();
 }
 async function pickReplacement(){
   if(!visible||busy||picking||!token)return;
   const version=generation.current,identity=currentIdentity;
   setPicking(true);setError('');
   try{
     const picker=await import('expo-image-picker');
     const selected=await picker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:.86,
       allowsMultipleSelection:true,selectionLimit:6});
     if(version!==generation.current||identity!==currentIdentity||selected.canceled)return;
     const files:MobileMedia[]=[];
     for(const asset of selected.assets){
       const mime=pickerMediaMime(asset);
       if(!mime)throw Error(t('Formato não suportado. Escolhe JPG, PNG, WebP, MP4 ou WebM.'));
       const kind=asset.type==='video'?'video':'image';
       let size=asset.fileSize||0;
       if(size===0){try{const {File}=await import('expo-file-system');const source=new File(asset.uri);if(source.exists)size=source.size;}catch{}}
       files.push({uri:asset.uri,type:kind,mimeType:mime,
        fileName:asset.fileName||'media.'+(kind==='video'?'mp4':'jpg'),fileSize:size});
     }
     const validation=albumError(files,true);
     if(validation)throw Error(validation);
     if(version===generation.current&&identity===currentIdentity)setReplacementMedia(files);
   }catch(e){if(version===generation.current&&identity===currentIdentity)
     setError(e instanceof Error?e.message:t('Não foi possível escolher fotografias ou vídeos.'));}
   finally{if(version===generation.current)setPicking(false);}
 }
 async function save(){
   if(replacing){
     Alert.alert(t('Substituir multimédia?'),t('As fotografias e vídeos atuais serão substituídos pelos novos. Os gostos e comentários mantêm-se.'),[
       {text:t('Manter os ficheiros atuais'),style:'cancel'},
       {text:t('Substituir'),style:'destructive',onPress:()=>{void persist();}}
     ]);
     return;
   }
   await persist();
 }
 async function persist(){
   if(!visible||!post||!token||!username||lock.current||!changed)return;
   const initialIdentity=currentIdentity,version=generation.current;
   if(!text.trim()&&!replacing&&postMediaItems(post).length===0){
     setError(t('Uma publicação sem fotografias ou vídeos precisa de uma descrição.'));return;
   }
   lock.current=true;setBusy(true);setError('');
   try{
     const result=replacing
      ?await replacePostMedia(post.postId!,replacementMedia,text,location,token,username)
      :await editPost(post.postId!,text,location,token,username);
     if(version===generation.current&&currentIdentity===initialIdentity)onSaved(result,replacing);
   }catch(e){
     if(version===generation.current&&currentIdentity===initialIdentity){
       setError(e instanceof Error?e.message:t('Não foi possível guardar. Confirma a publicação antes de repetir.'));
     }
   }finally{
     lock.current=false;
     if(version===generation.current)setBusy(false);
   }
 }
 const current=post?postMediaItems(post):[];
 const shown:{uri:string;type:'image'|'video'}[]=replacing?replacementMedia.map(m=>({uri:m.uri,type:m.type})):
  current.map(m=>({uri:resolveJynloMedia(m.url)||m.url,type:m.type}));
 const canSave=changed&&!busy&&!picking;
 // Instagram-style: ✕ · title · Guardar on top, the photos first, then the caption and the place.
 return <Modal visible={visible} animationType="slide" onRequestClose={close}>
  <SafeAreaView style={styles.screen} edges={['top','bottom','left','right']}>
  <KeyboardFrame style={styles.keyboardFrame}>
   <View style={styles.header}>
    <CloseIconButton onPress={close} label={t('Fechar edição da publicação')} disabled={busy} color={C.text}/>
    <Text style={styles.heading} numberOfLines={1}>{t('Editar publicação')}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Guardar alterações da publicação')} onPress={()=>void save()}
     disabled={!canSave} hitSlop={10} style={[styles.save,!canSave&&styles.disabled]}>
     <Text style={styles.saveText}>{busy?t('A guardar…'):t('Guardar')}</Text>
    </Pressable>
   </View>
   <ScrollView ref={editorScrollRef} style={{flex:1}} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
    {shown.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mediaPreviewRow}>
     {shown.map((file,index)=><View key={file.uri+'-'+index} style={[styles.mediaPreview,shown.length===1&&styles.mediaSingle]}>
      {file.type==='image'?<Image source={{uri:file.uri}} style={styles.mediaImage} resizeMode="cover"
        accessibilityLabel={t('Fotografia {v}',{v:(index+1)})}/>:<View style={[styles.mediaImage,styles.mediaVideo]}>
        <Glyph name="play-circle" size={40} color={C.accent}/></View>}
     </View>)}
    </ScrollView>:null}
    <View style={styles.mediaActions}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Escolher novas fotografias ou vídeos')} disabled={busy||picking}
       onPress={()=>void pickReplacement()} style={styles.mediaButton}>
       <Glyph name="images-outline" size={17} color={C.accent}/>
       <Text style={styles.mediaButtonText}>{picking?t('A abrir galeria…'):current.length||replacing?t('Trocar fotografias'):t('Adicionar fotografias')}</Text>
     </Pressable>
     {replacing?<Pressable accessibilityRole="button" accessibilityLabel={t('Manter fotografias e vídeos atuais')} disabled={busy}
       onPress={()=>setReplacementMedia([])} style={styles.mediaButton}>
       <Glyph name="arrow-undo-outline" size={17} color={C.muted}/>
       <Text style={[styles.mediaButtonText,{color:C.muted}]}>{t('Manter as atuais')}</Text>
     </Pressable>:null}
    </View>
    <TextInput onFocus={event=>editorScrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(event.target!,28,true)} accessibilityLabel={t('Editar descrição da publicação')} multiline maxLength={1000}
     value={text} onChangeText={setText} editable={!busy} placeholder={t('Escreve uma legenda…')}
     placeholderTextColor={C.muted} style={styles.caption}/>
    {text.length>800?<Text style={styles.counter}>{text.length}/1000</Text>:null}
    <View style={styles.row}>
     <Glyph name="location-outline" size={20} color={C.accent}/>
     <TextInput onFocus={event=>editorScrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(event.target!,28,true)} accessibilityLabel={t('Editar localização da publicação')} maxLength={160} editable={!busy}
      value={location} onChangeText={setLocation} placeholder={t('Adicionar localização')}
      placeholderTextColor={C.muted} style={styles.rowInput}/>
     {location?<Pressable accessibilityRole="button" accessibilityLabel={t('Remover localização')} onPress={()=>setLocation('')} hitSlop={8}>
      <Glyph name="close-circle" size={18} color={C.muted}/></Pressable>:null}
    </View>
    {replacing?<Text style={styles.hint}>{t('As fotografias atuais são substituídas pelas novas quando guardares. Os gostos e comentários mantêm-se.')}</Text>:null}
    {error?<Text style={styles.error}>{error}</Text>:null}
   </ScrollView>
  </KeyboardFrame>
  </SafeAreaView>
 </Modal>;
}
const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:C.background},keyboardFrame:{flex:1},
 header:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:6,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:C.border},
 heading:{flex:1,color:C.text,fontSize:18,fontWeight:'900',textAlign:'center'},
 save:{minHeight:44,paddingHorizontal:14,alignItems:'center',justifyContent:'center'},
 saveText:{color:C.accent,fontWeight:'900',fontSize:16},disabled:{opacity:.4},
 body:{gap:14,padding:16,paddingBottom:40},
 hint:{color:C.muted,fontSize:12,lineHeight:18},
 caption:{color:C.text,fontSize:16,lineHeight:23,minHeight:110,textAlignVertical:'top',paddingVertical:6},
 counter:{color:C.muted,fontSize:11,textAlign:'right'},
 row:{flexDirection:'row',alignItems:'center',gap:10,minHeight:52,borderTopWidth:StyleSheet.hairlineWidth,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:C.border},
 rowInput:{flex:1,color:C.text,fontSize:15,paddingVertical:12},
 error:{color:C.danger,fontSize:13,lineHeight:19},
 mediaPreviewRow:{gap:8},
 mediaPreview:{width:150},mediaSingle:{width:220},
 mediaImage:{width:'100%',aspectRatio:4/5,borderRadius:14,backgroundColor:C.surface},
 mediaVideo:{alignItems:'center',justifyContent:'center'},
 mediaActions:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 mediaButton:{flexDirection:'row',alignItems:'center',gap:7,minHeight:40,borderRadius:20,backgroundColor:C.surface,paddingHorizontal:14},
 mediaButtonText:{color:C.accent,fontSize:13,fontWeight:'800'},
});
