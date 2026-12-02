import React,{useEffect,useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {Button,Eyebrow,Message} from './UI';
import {C} from '../lib/theme';
import {t} from '../lib/i18n';
import {playerNameSettings,setMyCommunityName} from '../lib/historical-identity-api';
import {nameError} from './TableNameEditor';

/**
 * "O meu nome nesta comunidade" for a member who has no table name yet (no Excel, no history): the name
 * others see in this community's games, teams and table instead of the @username. Once set, it is managed
 * like any table name (the identity card shows it and offers "Mudar nome").
 */
export function MyCommunityNameCard({communityId,token,onSaved}:{communityId:number;token:string;onSaved?:()=>void}){
  const [needed,setNeeded]=useState(false);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState('');
  useEffect(()=>{let live=true;
    void playerNameSettings(communityId,token).then(s=>{if(live)setNeeded(s.mine.length===0);},()=>{});
    return()=>{live=false;};},[communityId,token]);
  if(saved)return <Message>{t('Pronto. Nesta comunidade apareces como {name}.',{name:saved})}</Message>;
  if(!needed)return null;
  const save=async()=>{
    const name=draft.trim();if(!name||busy)return;
    setBusy(true);setError('');
    try{const result=await setMyCommunityName(communityId,name,token);setSaved(result.name);onSaved?.();}
    catch(e){setError(nameError(e,t('Não foi possível guardar o nome.')));}
    finally{setBusy(false);}
  };
  return <View style={styles.card}>
    <Eyebrow>{t('O MEU NOME NESTA COMUNIDADE')}</Eyebrow>
    <Text style={styles.muted}>{t('É o nome que aparece aos outros nos jogos, nas equipas e na classificação desta comunidade, em vez do teu @.')}</Text>
    <TextInput value={draft} onChangeText={setDraft} maxLength={40} placeholder={t('Ex.: Miguel F')} placeholderTextColor={C.muted}
      accessibilityLabel={t('O meu nome nesta comunidade')} style={styles.input} editable={!busy} returnKeyType="done"
      onSubmitEditing={()=>{void save();}}/>
    {error?<Message tone="error">{error}</Message>:null}
    <Button title={busy?t('A guardar…'):t('Guardar')} disabled={busy||!draft.trim()} onPress={()=>{void save();}}/>
  </View>;
}
const styles=StyleSheet.create({
  card:{gap:10,padding:14,borderRadius:16,borderWidth:1,borderColor:'rgba(63,216,180,0.28)',backgroundColor:'rgba(63,216,180,0.05)'},
  muted:{color:C.muted,fontSize:13,lineHeight:19},
  input:{minHeight:48,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,borderRadius:12,color:C.white,paddingHorizontal:13,fontSize:15}
});
