import React,{useEffect,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import {request} from '../lib/api';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {Button,Message} from './UI';

/**
 * Guests without an account pay by coming back to the invitation link. On a phone that does not know them,
 * after the game, they pick their name among the guests who still have to pay; the payment page (MB WAY number,
 * IBAN or «Pagar») opens in the browser, the same as on the website.
 */
export default function GuestPayPick({sessionId,inviteToken}:{sessionId:number;inviteToken:string}){
 const [guests,setGuests]=useState<{id:number;displayName:string}[]>([]);
 const [error,setError]=useState('');
 useEffect(()=>{let live=true;
  request<{id:number;displayName:string}[]>('/api/sessions/'+sessionId+'/guest-requests/unpaid',{method:'POST',body:{token:inviteToken}})
   .then(list=>{if(live)setGuests(Array.isArray(list)?list:[]);}).catch(()=>undefined);
  return()=>{live=false;};},[sessionId,inviteToken]);
 if(!guests.length)return null;
 async function payAs(id:number){
  setError('');
  try{const r=await request<{payToken:string}>('/api/sessions/'+sessionId+'/guest-requests/pay-by-invite',{method:'POST',body:{token:inviteToken,guestId:id}});
   if(r?.payToken)await WebBrowser.openBrowserAsync('https://jynlosports.com/menu/events/'+sessionId+'?pagar='+encodeURIComponent(r.payToken));}
  catch{setError(t('Não foi possível abrir o pagamento. Tenta outra vez.'));}
 }
 return <View style={styles.box}>
  <Text style={styles.title}>💶 {t('Pagar o meu lugar')}</Text>
  <Text style={styles.muted}>{t('Confirmaste sem conta? Escolhe o teu nome para pagar.')}</Text>
  <View style={styles.names}>{guests.map(g=><Button key={g.id} secondary title={g.displayName} onPress={()=>{void payAs(g.id);}}/>)}</View>
  {error?<Message tone="error">{error}</Message>:null}
 </View>;
}

const styles=StyleSheet.create({
 box:{gap:10,padding:14,borderRadius:16,backgroundColor:C.surface,borderWidth:1,borderColor:C.border},
 title:{color:C.white,fontSize:16,fontWeight:'800'},
 muted:{color:C.muted},
 names:{gap:8},
});
