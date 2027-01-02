import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {Button} from './UI';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
const {STRIPE_NUDGE_KEY,STRIPE_NUDGE_SNOOZE_MS,showStripeNudge}=require('../lib/stripe-nudge.cjs');

/** Organiser still chasing payments by hand: suggests in-app payments once, at the moment it helps. */
export function StripeNudge({organiser,available,chargesEnabled,method,pending,payOpen}:{organiser:boolean;available:boolean;chargesEnabled:boolean;method:string|null;pending:number;payOpen:boolean}){
 const router=useRouter();
 const [snoozedUntil,setSnoozedUntil]=useState<string|null|undefined>(undefined);
 useEffect(()=>{let live=true;SecureStore.getItemAsync(STRIPE_NUDGE_KEY).then(v=>{if(live)setSnoozedUntil(v);}).catch(()=>{if(live)setSnoozedUntil(null);});return()=>{live=false;};},[]);
 if(snoozedUntil===undefined||!showStripeNudge({organiser,available,chargesEnabled,method,pending,payOpen,snoozedUntil}))return null;
 const snooze=()=>{const until=String(Date.now()+STRIPE_NUDGE_SNOOZE_MS);setSnoozedUntil(until);void SecureStore.setItemAsync(STRIPE_NUDGE_KEY,until).catch(()=>{});};
 return <View style={styles.box}>
  <Text style={styles.title}>{t('Poupa trabalho a cobrar')}</Text>
  <Text style={styles.text}>{t('Ainda faltam {n} pagamentos. Com os pagamentos na app, cada jogador paga na Jynlo (MB WAY ou cartão) e fica marcado como pago sozinho.',{n:pending})}</Text>
  <View style={styles.row}>
   <Button title={t('Ver como ativar')} onPress={()=>router.push('/online-payments')}/>
   <Button secondary title={t('Agora não')} onPress={snooze}/>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 box:{gap:6,padding:12,borderRadius:12,borderWidth:1,borderColor:tc('rgba(46,230,200,0.3)'),backgroundColor:tc('rgba(46,230,200,0.07)')},
 title:{color:C.white,fontSize:14,fontWeight:'900'},
 text:{color:C.muted,fontSize:13,lineHeight:19},
 row:{flexDirection:'row',flexWrap:'wrap',gap:8},
});
