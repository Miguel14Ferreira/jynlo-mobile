import {tc} from '../lib/theme-mode';
import React,{useCallback,useRef,useState} from 'react';
import {t} from '../lib/i18n';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {File} from 'expo-file-system';
import {useFocusEffect} from 'expo-router';
import {Button} from './UI';
import {C} from '../lib/theme';
import {JynloIcon} from './JynloIcon';
import {DOCUMENT_TYPES,checkPdfAsset,sendChatPdf} from '../lib/chat-pdf-attachment';
import type {PdfChatTarget} from '../lib/chat-pdf-attachment';

type Props={target:PdfChatTarget;token:string|null;enabled:boolean;compact?:boolean;
 replyId?:number|null;onSent:(sentReplyId:number|null)=>Promise<void>;
 onPermissionError?:(reason?:'disabled'|'forbidden')=>void}
export default function ChatPdfComposer({target,token,enabled,replyId,onSent,onPermissionError,compact=false}:Props){
 const [selected,setSelected]=useState<DocumentPicker.DocumentPickerAsset|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const busyRef=useRef(false),pickerRef=useRef(false),active=useRef(false),blocked=useRef(false);
 const generation=useRef(0);
 const selectedRef=useRef<DocumentPicker.DocumentPickerAsset|null>(null);
 const uploadingRef=useRef<DocumentPicker.DocumentPickerAsset|null>(null);
 const cleanup=useCallback((asset:DocumentPicker.DocumentPickerAsset|null)=>{
  if(!asset||uploadingRef.current===asset)return;
  try{
   const file=new File(asset.uri);
   if(file.exists)file.delete();
  }catch{}
 },[]);
 const reset=useCallback(()=>{
  const current=selectedRef.current;selectedRef.current=null;
  setSelected(null);cleanup(current);
 },[cleanup]);
 useFocusEffect(useCallback(()=>{
  const version=++generation.current;
  active.current=true;blocked.current=false;
  // Busy/error flags belong to the previous chat; the old upload may still finish.
  setBusy(busyRef.current);setError('');
  return ()=>{
   if(generation.current===version)generation.current++;
   active.current=false;reset();
  };
 },[reset,target.scope,target.id,target.kind,token]));
 async function choose(){
  if(!enabled||!token||busyRef.current||pickerRef.current)return;
  const version=generation.current;
  pickerRef.current=true;
  setError('');
  try{
   const picked=await DocumentPicker.getDocumentAsync({
    type:Object.values(DOCUMENT_TYPES).map(d=>d.mime),copyToCacheDirectory:true,multiple:false
   });
   if(picked.canceled||!picked.assets?.[0])return;
   const asset=picked.assets[0];
   if(!active.current||generation.current!==version){cleanup(asset);return;}
   try{checkPdfAsset(asset);}
   catch(e){cleanup(asset);throw e;}
   reset();blocked.current=false;
   selectedRef.current=asset;
   if(active.current)setSelected(asset);
  }catch(e){
   if(active.current&&generation.current===version)
    setError(e instanceof Error?e.message:t('Não foi possível selecionar o documento.'));
  }finally{pickerRef.current=false;}
 }
 async function send(){
  const asset=selectedRef.current;
  if(!asset||!enabled||!token||busyRef.current||pickerRef.current||blocked.current)return;
  const version=generation.current;
  const sentReplyId=replyId??null;
  busyRef.current=true;uploadingRef.current=asset;setBusy(true);setError('');
  try{
   await sendChatPdf(target,token,asset,sentReplyId);
   if(!active.current||generation.current!==version)return;
   if(selectedRef.current===asset)reset();
   try{await onSent(sentReplyId);}
   catch{
    if(active.current&&generation.current===version)
     setError(t('Documento enviado. O anexo aparece quando a conversa voltar a sincronizar automaticamente.'));
   }
  }catch(e){
   // The POST may have completed even if its result was lost. Never retry this file automatically.
   if(!active.current||generation.current!==version)return;
   blocked.current=true;
   if(e instanceof Error&&/chat (?:do jogo|da sessão) está encerrado|chat da equipa está desativado|(?:sem|não tens) permissão para enviar|sessão expirada/i.test(e.message))
    onPermissionError?.(/chat da equipa está desativado/i.test(e.message)?'disabled':'forbidden');
   setError((e instanceof Error?e.message:t('Envio incerto.'))+
     ' '+t('Verifica o histórico antes de escolher novamente o documento.'));
  }finally{
   // An upload still needs its temporary bytes if navigation changes mid-request.
   uploadingRef.current=null;
   cleanup(asset);
   busyRef.current=false;
   if(active.current&&generation.current===version)setBusy(false);
  }
 }
 if(!enabled||!token)return null;
 return <View style={compact?(selected?styles.compactExpanded:styles.compactPanel):styles.panel}>
  {busyRef.current&&!selected?<Text style={styles.note}>{t('Existe um PDF em envio noutra conversa. Aguarda a confirmação antes de selecionar outro ficheiro.')}</Text>:null}
  {compact?<Pressable accessibilityRole="button" accessibilityLabel={t('Anexar documento')} disabled={busy||busyRef.current||pickerRef.current}
   style={styles.iconAction} onPress={()=>{void choose();}}><JynloIcon name="document" size={23} color={C.mint}/></Pressable>:
  <Button title={t('Selecionar documento')} secondary disabled={busy||busyRef.current||pickerRef.current} onPress={()=>{void choose();}}/>}
  {selected?<View style={styles.details}>
   <Text style={styles.name}>{selected.name}</Text>
   <Text style={styles.note}>{t('{a} KB · O ficheiro só é enviado após confirmação.',{a:Math.ceil((selected.size||0)/1024)})}</Text>
   <Button title={busy?t('A enviar…'):t('Confirmar envio do documento')}
    disabled={busy||blocked.current} onPress={()=>{void send();}}/>
   <Button title={t('Cancelar documento')} secondary disabled={busy} onPress={()=>{reset();blocked.current=false;setError('');}}/>
  </View>:null}
  {!!error?<Text style={styles.error}>{error}</Text>:null}
 </View>;
}
const styles=StyleSheet.create({
 panel:{gap:8,padding:12,borderRadius:14,backgroundColor:C.surface},
 compactPanel:{gap:6},compactExpanded:{width:'100%',gap:8,padding:10,backgroundColor:C.surface,borderRadius:12},iconAction:{width:44,height:28,justifyContent:'center',alignItems:'center'},
 details:{gap:8},name:{fontSize:14,fontWeight:'700',color:C.white},
 note:{fontSize:12,color:C.muted},error:{fontSize:12,color:tc('#FF9898')}
});
