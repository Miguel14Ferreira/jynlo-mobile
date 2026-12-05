import {tc} from '../lib/theme-mode';
import React,{useCallback,useEffect,useState} from 'react';
import {AppState,Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import IbanDetails from './IbanDetails';
import {t} from '../lib/i18n';
import {request} from '../lib/api';
import {C} from '../lib/theme';
import {payNotYet} from '../lib/session-payments-api';

type GuestPayment={priceAmount:number;method:'MBWAY'|'IN_PERSON'|'ONLINE'|'TRANSFER'|null;mbwayPhone:string|null;paid:boolean;payOpensAt?:string|null;iban?:string|null;ibanHolder?:string|null};
const amount=(v:number)=>(Number(v)||0).toFixed(2).replace('.',',').replace(',00','')+' €';
const phoneLabel=(p:string)=>{const d=(p||'').replace(/\D/g,'').replace(/^351/,'');return d.length===9?d.slice(0,3)+' '+d.slice(3,6)+' '+d.slice(6):p;};

/** How a confirmed guest (no account) pays: in the app (Stripe, marked paid on its own), MB WAY or in person. */
export function GuestPaymentBox({sessionId,receipt}:{sessionId:number;receipt:string}){
  const [pay,setPay]=useState<GuestPayment|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[waiting,setWaiting]=useState(false);
  const load=useCallback(async()=>{
    try{const p=await request<GuestPayment>('/api/sessions/'+sessionId+'/guest-requests/payment',{method:'POST',body:{receipt}});
      setPay(p);if(p.paid)setWaiting(false);}catch{/* nothing to show */}
  },[sessionId,receipt]);
  useEffect(()=>{void load();},[load]);
  // Back from Stripe: the confirmation arrives a moment later.
  useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s==='active'&&waiting){void load();setTimeout(()=>void load(),3000);}});return()=>sub.remove();},[waiting,load]);
  if(!pay||!(Number(pay.priceAmount)>0))return null;
  const payOnline=async()=>{
    if(busy)return;setBusy(true);setError('');
    try{const link=await request<{url:string}>('/api/sessions/'+sessionId+'/guest-requests/checkout',{method:'POST',body:{receipt,returnPath:'/sessions/'+sessionId}});
      if(link?.url?.startsWith('https://')){setWaiting(true);await Linking.openURL(link.url);}}
    catch(e){setError(e instanceof Error&&e.message?e.message:t('Não foi possível abrir o pagamento. Tenta outra vez.'));}
    finally{setBusy(false);}
  };
  return <View style={styles.box}>
    <Text style={styles.title}>{t('Pagamento')}</Text>
    {pay.paid?<Text style={styles.ok}>✅ {pay.method==='ONLINE'?t('Pagamento recebido. Obrigado!'):t('O organizador já marcou o teu pagamento.')}</Text>
    :pay.method==='ONLINE'&&payNotYet(pay.payOpensAt)?<Text style={styles.text}>{t('Pagas {amount} aqui na app depois do jogo (MB WAY ou cartão). O botão para pagar aparece no fim do jogo.',{amount:amount(pay.priceAmount)})}</Text>
    :pay.method==='ONLINE'?<>
      <Text style={styles.text}>{waiting?t('A confirmar o pagamento…'):t('Paga {amount} aqui, por MB WAY ou cartão. Ficas marcado como pago automaticamente.',{amount:amount(pay.priceAmount)})}</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{void payOnline();}} style={styles.button}>
        <Text style={styles.buttonText}>{busy?t('A abrir…'):t('Pagar {amount}',{amount:amount(pay.priceAmount)})}</Text></Pressable>
      {error?<Text style={styles.error}>{error}</Text>:null}
    </>
    :pay.method==='MBWAY'&&payNotYet(pay.payOpensAt)?<Text style={styles.text}>{t('Pagas {amount} por MB WAY depois do jogo. O número para pagar aparece no fim do jogo.',{amount:amount(pay.priceAmount)})}</Text>
    :pay.method==='MBWAY'&&pay.mbwayPhone?<>
      <Text style={styles.text}>{t('Paga {amount} por MB WAY para:',{amount:amount(pay.priceAmount)})}</Text>
      <Pressable accessibilityRole="button" onPress={()=>{void Clipboard.setStringAsync(pay.mbwayPhone!).catch(()=>{});}}>
        <Text style={styles.phone}>{phoneLabel(pay.mbwayPhone)}  ⧉</Text></Pressable>
    </>
    :pay.method==='TRANSFER'&&payNotYet(pay.payOpensAt)?<Text style={styles.text}>{t('Pagas {amount} por transferência depois do jogo. O IBAN aparece no fim do jogo.',{amount:amount(pay.priceAmount)})}</Text>
    :pay.method==='TRANSFER'&&pay.iban?<IbanDetails iban={pay.iban} holder={pay.ibanHolder} amount={amount(pay.priceAmount)}/>
    :pay.method==='IN_PERSON'?<Text style={styles.text}>{t('Paga {amount} em mão, no dia do jogo.',{amount:amount(pay.priceAmount)})}</Text>
    :<Text style={styles.text}>{t('Custa {amount}. O organizador ainda não indicou como se paga.',{amount:amount(pay.priceAmount)})}</Text>}
  </View>;
}
const styles=StyleSheet.create({
  box:{gap:8,padding:12,borderRadius:12,backgroundColor:C.surface},
  title:{color:C.white,fontWeight:'900',fontSize:15},text:{color:C.muted,fontSize:13,lineHeight:19},
  ok:{color:tc('#7cf6df'),fontWeight:'800'},phone:{color:C.white,fontSize:20,fontWeight:'900'},
  button:{minHeight:46,borderRadius:12,backgroundColor:tc('#2ee6c5'),alignItems:'center',justifyContent:'center'},
  buttonText:{color:C.background,fontWeight:'900'},error:{color:C.danger,fontSize:12}
});
