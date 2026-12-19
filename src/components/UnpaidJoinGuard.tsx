import React,{useEffect,useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {currentLocale,t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {C} from '../lib/theme';
import {startOnlinePayment,unpaidCheck,unpaidCheckToCreate,type UnpaidCheck} from '../lib/session-payments-api';

const euros=(n:number)=>{try{return new Intl.NumberFormat(currentLocale(),{style:'currency',currency:'EUR'}).format(Number(n)||0);}catch{return (Number(n)||0).toFixed(2)+' €';}};

/**
 * Before signing up: a game paid in the app that is still owed. Owed to this organiser or
 * community → pay first (the server refuses the sign-up too); owed elsewhere → a reminder.
 * Pay right here. Same as the web.
 */
export function UnpaidJoinGuard({sessionId,active,creating=false}:{sessionId?:number;active:boolean;creating?:boolean}){
 const auth=useAuth();
 const [check,setCheck]=useState<UnpaidCheck|null>(null);
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!active||(!creating&&!sessionId))return;
  let alive=true;
  (creating?unpaidCheckToCreate(auth.token):unpaidCheck(sessionId!,auth.token)).then(c=>{if(alive)setCheck(c);}).catch(()=>{});
  return()=>{alive=false;};
 },[active,creating,sessionId,auth.token]);
 const blocked=!!check?.blocking?.length;
 const d=check?.blocking?.[0]??check?.others?.[0];
 if(!active||!d)return null;
 const pay=async()=>{
  if(busy)return;
  setBusy(true);setFailed(false);
  try{const link=await startOnlinePayment(d.sessionId,auth.token);if(link?.url?.startsWith('https://'))await Linking.openURL(link.url);}
  catch{setFailed(true);}
  finally{setBusy(false);}
 };
 return <View style={[styles.box,blocked&&styles.block]} accessibilityRole="summary">
  <Text style={styles.title}>💳 {t('Tens 1 jogo por pagar ({sport}, {amount})',{sport:d.sport||t('jogo'),amount:euros(d.amount)})}</Text>
  <Text style={styles.text}>{creating
   ?t('Paga-o primeiro para criares jogos. O resto da app funciona normalmente.')
   :t('Paga-o primeiro para te inscreveres noutros jogos. Depois de pagar voltas aqui.')}</Text>
  <Pressable accessibilityRole="button" disabled={busy} onPress={pay} style={styles.btn}>
   <Text style={styles.btnText}>{busy?t('A processar…'):t('Pagar {amount}',{amount:euros(d.amount)})}</Text>
  </Pressable>
  {failed?<Text style={styles.err} accessibilityRole="alert">{t('Não foi possível abrir o pagamento. Tenta de novo.')}</Text>:null}
 </View>;
}

const styles=StyleSheet.create({
 box:{borderRadius:12,padding:12,marginBottom:10,gap:6,backgroundColor:'rgba(255,196,0,0.08)',borderWidth:1,borderColor:'rgba(255,196,0,0.35)'},
 block:{backgroundColor:'rgba(255,90,90,0.08)',borderColor:'rgba(255,90,90,0.45)'},
 title:{color:C.white,fontWeight:'800'},
 text:{color:C.muted},
 btn:{alignSelf:'flex-start',backgroundColor:C.mint,borderRadius:10,paddingHorizontal:14,paddingVertical:8},
 btnText:{color:'#06251a',fontWeight:'800'},
 err:{color:'#ff9b9b'},
});
