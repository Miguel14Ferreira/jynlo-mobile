import React,{useEffect,useState} from 'react';
import {AppState,Linking,StyleSheet,Text,View} from 'react-native';
import {Button} from './UI';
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

/** Shown under "Automático na app": what it means and, the first time, the button to connect Stripe. */
export function OnlinePaymentNote({status,token,returnPath}:{status:OnlinePaymentStatus|null;token:string|null;returnPath:string}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const activate=async()=>{
    if(busy||!token)return;setBusy(true);setError('');
    try{const link=await onlinePaymentOnboardingTo(returnPath,token);if(link?.url?.startsWith('https://'))await Linking.openURL(link.url);}
    catch{setError(t('Não foi possível abrir o Stripe. Tenta daqui a pouco.'));}
    finally{setBusy(false);}
  };
  return <View style={styles.box}>
    <Text style={styles.text}>{t('Os jogadores pagam na app (MB WAY ou cartão) e ficam marcados como pagos sozinhos. O dinheiro vai direto para a tua conta Stripe; a Jynlo não fica com nada.')}</Text>
    {status?.chargesEnabled?null:<>
      <Button title={busy?t('A abrir…'):t('Ativar pagamentos na app')+' ↗'} disabled={busy} onPress={()=>{void activate();}}/>
      <Text style={styles.text}>{t('Abre o formulário do Stripe. Só tens de o fazer uma vez; quando acabares, volta à Jynlo.')}</Text>
    </>}
    {error?<Text style={[styles.text,{color:C.danger}]}>{error}</Text>:null}
  </View>;
}
const styles=StyleSheet.create({box:{gap:8},text:{color:C.muted,fontSize:12,lineHeight:18}});
