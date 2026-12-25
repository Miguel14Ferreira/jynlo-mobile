import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {AppState,Linking,StyleSheet,Text,View} from 'react-native';
import {Button} from './UI';
import {StripeOnboardingTips} from './StripeOnboardingTips';
import {C} from '../lib/theme';
import {t} from '../lib/i18n';
import {onlinePaymentOnboardingTo,onlinePaymentStatus,type OnlinePaymentStatus} from '../lib/session-payments-api';

/** In-app payments status for the organiser, refreshed when they come back from Stripe's form. */
export function useOnlinePayments(token:string|null){
  const [status,setStatus]=useState<OnlinePaymentStatus|null>(null);
  useEffect(()=>{
    if(!token)return;
    let live=true;
    const load=()=>{onlinePaymentStatus(token).then(s=>{if(live)setStatus(s);}).catch(()=>{});};
    load();
    const sub=AppState.addEventListener('change',state=>{if(state==='active')load();});
    return()=>{live=false;sub.remove();};
  },[token]);
  return status;
}

/** Same as useOnlinePayments, but says when the status could not be read (no endless spinner) and can retry. */
export function useOnlinePaymentsState(token:string|null){
  const [status,setStatus]=useState<OnlinePaymentStatus|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!token)return;
    let live=true;
    const load=()=>{setFailed(false);onlinePaymentStatus(token).then(s=>{if(live)setStatus(s);}).catch(()=>{if(live)setFailed(true);});};
    load();
    const sub=AppState.addEventListener('change',state=>{if(state==='active')load();});
    return()=>{live=false;sub.remove();};
  },[token,attempt]);
  return {status,failed,retry:()=>setAttempt(n=>n+1)};
}

/** Shown under "Automático na app": what it means and, the first time, the button to connect Stripe. */
const euros=(v:number)=>(Math.round(v*100)/100).toFixed(2).replace('.',',')+' €';
/** Stripe's standard price in Portugal (cards and MB WAY): 1.5% + 0.25 € per payment. */
export function stripeFeeExample(price?:number|string|null){
  const raw=Number(String(price??'').replace(',','.'));const value=Number.isFinite(raw)&&raw>0?raw:3;
  const fee=Math.round((value*0.015+0.25)*100)/100,net=Math.max(0,value-fee);
  return {price:euros(value),fee:euros(fee),net:euros(net),ten:euros(net*10)};
}
export function OnlinePaymentNote({status,token,returnPath,price}:{status:OnlinePaymentStatus|null;token:string|null;returnPath:string;price?:number|string|null}){
  const fee=stripeFeeExample(price);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const activate=async()=>{
    if(busy||!token)return;setBusy(true);setError('');
    try{const link=await onlinePaymentOnboardingTo(returnPath,token);if(link?.url?.startsWith('https://'))await Linking.openURL(link.url);}
    catch{setError(t('Não foi possível abrir o Stripe. Tenta daqui a pouco.'));}
    finally{setBusy(false);}
  };
  return <View style={styles.box}>
    {/* No Stripe account yet: say so first, with the button, before the explanation and the fees. */}
    {status?.chargesEnabled?null:<>
      <Text style={styles.warn}>{t('Para usares pagamentos na app precisas de uma conta Stripe (gratuita), para onde vai o dinheiro. Cria-a aqui em poucos minutos; até lá, escolhe MB WAY (fora da app) ou em mão.')}</Text>
      <StripeOnboardingTips/>
      <Button title={busy?t('A abrir…'):t('Ativar pagamentos na app')+' ↗'} disabled={busy} onPress={()=>{void activate();}}/>
      <Text style={styles.text}>{t('Abre o formulário do Stripe. Só tens de o fazer uma vez; quando acabares, volta à Jynlo.')}</Text>
    </>}
    <Text style={styles.text}>{t('Os jogadores pagam na app (MB WAY ou cartão) a partir do início do jogo e ficam marcados como pagos sozinhos. O dinheiro vai direto para a tua conta Stripe; a Jynlo não fica com nada.')}</Text>
    <Text style={styles.fee}>{t('A Stripe cobra 1,5% + 0,25 € por cada pagamento. Exemplo: a {price} por jogador, a Stripe fica com {fee} e recebes {net} de cada um ({ten} com 10 jogadores). Se devolveres um pagamento, a comissão não é reembolsada. A Jynlo não cobra nada.',fee)}</Text>
    {error?<Text style={[styles.text,{color:C.danger}]}>{error}</Text>:null}
  </View>;
}
const styles=StyleSheet.create({box:{gap:8},warn:{color:tc('#ffc2c2'),fontSize:13,lineHeight:19,fontWeight:'700',padding:8,borderRadius:10,borderWidth:1,borderColor:tc('rgba(255,120,120,0.4)'),backgroundColor:tc('rgba(255,120,120,0.08)')},fee:{color:tc('#ffd88a'),fontSize:12,lineHeight:18,padding:8,borderRadius:10,borderWidth:1,borderColor:tc('rgba(255,196,77,0.35)'),backgroundColor:tc('rgba(255,196,77,0.08)')},text:{color:C.muted,fontSize:12,lineHeight:18}});
