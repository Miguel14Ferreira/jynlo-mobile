import React,{useCallback,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {useAuth} from '../lib/auth';
import {DEMO_MODE,request} from '../lib/api';
import {resendRegistrationConfirmation} from '../lib/native-registration';

/** «Confirma o teu email»: the account works straight away; creating games and receiving payments wait for it. Same as the web. */
export function EmailConfirmBanner(){
 const auth=useAuth();
 const [email,setEmail]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[sent,setSent]=useState(false);
 useFocusEffect(useCallback(()=>{
  if(DEMO_MODE||!auth.token)return;
  let alive=true;
  request<{confirmed:boolean;email:string|null}>('/api/account/email-status',{token:auth.token})
   .then(s=>{if(alive)setEmail(s&&!s.confirmed&&s.email?s.email:null);}).catch(()=>{});
  return()=>{alive=false;};
 },[auth.token]));
 if(!email)return null;
 const resend=async()=>{
  if(busy)return;setBusy(true);
  try{await resendRegistrationConfirmation(email);setSent(true);}catch{/* try again later */}
  finally{setBusy(false);}
 };
 return <View style={styles.box} accessibilityRole="summary">
  <Text style={styles.title}>✉️ {t('Confirma o teu email')}</Text>
  <Text style={styles.text}>{t('Enviámos um link para {email}. Precisas dele para criar jogos e receber pagamentos; o resto já funciona.',{email})}</Text>
  <Pressable accessibilityRole="button" disabled={busy||sent} onPress={()=>{void resend();}} style={styles.btn}>
   <Text style={styles.btnText}>{sent?t('Enviado. Vê o teu email.'):t('Reenviar email')}</Text></Pressable>
 </View>;
}

const styles=StyleSheet.create({
 box:{borderRadius:12,padding:12,marginBottom:10,gap:6,backgroundColor:'rgba(122,229,197,0.08)',borderWidth:1,borderColor:'rgba(122,229,197,0.35)'},
 title:{color:C.white,fontWeight:'800'},
 text:{color:C.muted},
 btn:{alignSelf:'flex-start',borderRadius:10,borderWidth:1,borderColor:C.border,paddingHorizontal:12,paddingVertical:7},
 btnText:{color:C.white,fontWeight:'700'},
});
