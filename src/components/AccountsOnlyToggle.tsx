import React,{useEffect,useState} from 'react';
import {StyleSheet,Switch,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {useAuth} from '../lib/auth';
import {sessionAccountsOnly,setSessionAccountsOnly} from '../lib/session-payments-api';

/** «Só jogadores com conta»: the switch and its explanation. Controlled (create) or saving itself (a game's page). */
export function AccountsOnlySwitch({value,onChange,disabled}:{value:boolean;onChange:(v:boolean)=>void;disabled?:boolean}){
 return <View style={styles.row}>
  <View style={{flex:1,gap:2}}>
   <Text style={styles.title}>🔒 {t('Só jogadores com conta')}</Text>
   <Text style={styles.note}>{t('Quem não tem conta Jynlo não pode confirmar pela ligação de convite. Útil para saber quem deve jogos e lembrar toda a gente.')}</Text>
  </View>
  <Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={t('Só jogadores com conta')}
   trackColor={{true:C.mint,false:undefined}}/>
 </View>;
}

/** Organiser, on the game's page: loads and saves the choice right away. */
export function AccountsOnlyToggle({sessionId}:{sessionId:number}){
 const auth=useAuth();
 const [value,setValue]=useState(false);
 const [saving,setSaving]=useState(false);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  let alive=true;
  sessionAccountsOnly(sessionId,auth.token).then(r=>{if(alive)setValue(!!r?.accountsOnly);}).catch(()=>{});
  return()=>{alive=false;};
 },[sessionId,auth.token]);
 const change=async(next:boolean)=>{
  const before=value;
  setValue(next);setSaving(true);setFailed(false);
  try{const r=await setSessionAccountsOnly(sessionId,next,auth.token);setValue(!!r?.accountsOnly);}
  catch{setValue(before);setFailed(true);}
  finally{setSaving(false);}
 };
 return <View style={{gap:4}}>
  <AccountsOnlySwitch value={value} onChange={v=>{void change(v);}} disabled={saving}/>
  {failed?<Text style={styles.err} accessibilityRole="alert">{t('Não foi possível guardar. Tenta de novo.')}</Text>:null}
 </View>;
}

const styles=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:6},
 title:{color:C.white,fontWeight:'800'},
 note:{color:C.muted,fontSize:13},
 err:{color:'#ff9b9b'},
});
