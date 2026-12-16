import {tc} from '../src/lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Linking,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../src/lib/i18n';
import {Button} from '../src/components/UI';
import {useAuth} from '../src/lib/auth';
import {enableMobilePush,markPushIntroShown,pushPermissionState} from '../src/lib/mobile-push';

/** Shown once, before the system prompt: why Jynlo notifications are worth turning on. */
export default function NotificationsIntroScreen(){
 const auth=useAuth(),router=useRouter();
 const [busy,setBusy]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(auth.username)void markPushIntroShown(auth.username);},[auth.username]);
 const leave=()=>{if(router.canGoBack())router.back();else router.replace('/');};
 async function turnOn(){
  if(busy||!auth.username||!auth.token)return;
  if(blocked){void Linking.openSettings();return;}
  setBusy(true);setError('');
  try{await enableMobilePush(auth.username,auth.token);leave();}
  catch{
   const state=await pushPermissionState();
   if(state==='granted'){leave();return;}
   setBlocked(state==='blocked');
   setError(state==='blocked'?t('As notificações estão bloqueadas nas definições do telemóvel. Abre as definições para as ligares.'):t('Não foi possível ativar as notificações. Tenta de novo.'));
  }finally{setBusy(false);}
 }
 const reasons=[
  ['⚽',t('Falta um jogador ou abriu uma vaga num jogo perto de ti')],
  ['👥',t('As equipas do teu jogo estão feitas')],
  ['✉️',t('Convites para jogos e comunidades')],
  ['💬',t('Mensagens e chamadas dos teus amigos')],
 ];
 return <ScrollView contentContainerStyle={styles.page} testID="notifications-intro">
  <Text maxFontSizeMultiplier={1.3} style={styles.bell} accessibilityElementsHidden importantForAccessibility="no">🔔</Text>
  <Text maxFontSizeMultiplier={1.4} style={styles.title} accessibilityRole="header">{t('Não percas nenhum jogo')}</Text>
  <Text style={styles.lead}>{t('Com as notificações ligadas, a Jynlo avisa-te mesmo com a app fechada:')}</Text>
  <View style={styles.list}>
   {reasons.map(([icon,text])=><View key={text} style={styles.row}>
    <Text style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">{icon}</Text>
    <Text style={styles.reason}>{text}</Text>
   </View>)}
  </View>
  <Text style={styles.hint}>{t('Podes escolher o que recebes em Notificações, a qualquer momento.')}</Text>
  {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
  <View style={styles.actions}>
   <Button title={busy?t('A ativar…'):blocked?t('Abrir definições'):t('Ativar notificações')} disabled={busy} onPress={()=>{void turnOn();}}/>
   <Button secondary title={t('Agora não')} onPress={leave}/>
  </View>
 </ScrollView>;
}

const styles=StyleSheet.create({
 page:{flexGrow:1,justifyContent:'center',padding:24,gap:14,backgroundColor:tc('#07131a')},
 bell:{fontSize:56,textAlign:'center'},
 title:{color:tc('#ffffff'),fontSize:26,fontWeight:'900',textAlign:'center'},
 lead:{color:tc('#cfe3e6'),fontSize:16,lineHeight:23,textAlign:'center'},
 list:{gap:10,marginVertical:6},
 row:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:14,backgroundColor:tc('rgba(97,237,206,.08)')},
 icon:{fontSize:22},
 reason:{flex:1,color:tc('#e5f4f2'),fontSize:15,lineHeight:21,fontWeight:'700'},
 hint:{color:tc('#9fb8bb'),fontSize:13,lineHeight:19,textAlign:'center'},
 error:{color:tc('#fca5a5'),fontSize:14,lineHeight:20,textAlign:'center'},
 actions:{gap:10,marginTop:6},
});
