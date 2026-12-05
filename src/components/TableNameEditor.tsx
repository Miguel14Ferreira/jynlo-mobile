import {tc} from '../lib/theme-mode';
import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {C} from '../lib/theme';
import {t} from '../lib/i18n';
import {ApiError} from '../lib/api';
import {renameTablePlayer} from '../lib/historical-identity-api';

export function nameError(e:unknown,fallback:string){
  if(e instanceof ApiError&&e.status===409)return t('Já existe um jogador com esse nome nesta tabela.');
  if(e instanceof ApiError&&(e.status===403||e.status===400)&&e.message)return t(e.message);
  return fallback;
}

/** "Mudar nome": inline field for one table name. Points and history stay on the same player. */
export function TableNameEditor({communityId,token,playerId,name,onSaved,onError}:{communityId:number;token:string;
  playerId:number;name:string;onSaved:(name:string)=>void;onError:(message:string)=>void}){
  const [editing,setEditing]=useState(false);
  const [draft,setDraft]=useState(name);
  const [busy,setBusy]=useState(false);
  if(!editing)return <Pressable accessibilityRole="button" onPress={()=>{setDraft(name);setEditing(true);}} style={styles.pill}>
    <Text style={styles.pillText}>{t('Mudar nome')}</Text></Pressable>;
  const save=async()=>{
    const value=draft.trim();if(!value||busy)return;
    setBusy(true);
    try{const saved=await renameTablePlayer(communityId,playerId,value,token);setEditing(false);onSaved(saved.name);}
    catch(e){onError(nameError(e,t('Não foi possível mudar o nome.')));}
    finally{setBusy(false);}
  };
  return <View style={styles.edit}>
    <TextInput value={draft} onChangeText={setDraft} maxLength={40} autoFocus editable={!busy}
      accessibilityLabel={t('Novo nome na tabela')} style={styles.input} placeholderTextColor={C.muted} onSubmitEditing={()=>{void save();}}/>
    <Pressable accessibilityRole="button" disabled={busy||!draft.trim()} onPress={()=>{void save();}} style={[styles.pill,styles.primary]}>
      <Text style={[styles.pillText,styles.primaryText]}>{t('Guardar')}</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>setEditing(false)} style={styles.pill}>
      <Text style={styles.pillText}>{t('Cancelar')}</Text></Pressable>
  </View>;
}

const styles=StyleSheet.create({
  pill:{minHeight:40,paddingHorizontal:14,borderRadius:20,borderWidth:1,borderColor:C.border,justifyContent:'center'},
  pillText:{color:C.white,fontWeight:'700'},
  primary:{backgroundColor:C.mint,borderColor:C.mint},
  primaryText:{color:tc('#04211b')},
  edit:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,width:'100%'},
  input:{flexGrow:1,minWidth:150,minHeight:44,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,color:C.white,backgroundColor:C.surface2},
});
