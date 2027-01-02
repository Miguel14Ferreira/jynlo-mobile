import {tc} from '../lib/theme-mode';
import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';

/** The activity text Stripe Support suggested (Dec 2026): paid places in scheduled amateur games. */
export const STRIPE_ACTIVITY_TEXT='Organizo jogos amadores de desporto marcados com antecedência. Os jogadores pagam uma inscrição para um lugar num jogo concreto, que ajuda a pagar o aluguer do campo.';

/** Short guidance before opening Stripe onboarding: what to have at hand, account type, real details, activity text (copy), what not to write. */
export function StripeOnboardingTips(){
 const [open,setOpen]=useState(false),[copied,setCopied]=useState(false);
 const copy=async()=>{try{await Clipboard.setStringAsync(t(STRIPE_ACTIVITY_TEXT));setCopied(true);setTimeout(()=>setCopied(false),2500);}catch{/* the text stays on screen */}};
 return <View style={styles.box}>
  <Text style={styles.need}>{t('O que vais precisar (5 a 10 minutos): telemóvel, Cartão de Cidadão, IBAN e NIF.')}</Text>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)} hitSlop={6}>
   <Text style={styles.head}>{(open?'▾ ':'▸ ')+t('Antes de abrires a Stripe: como preencher')}</Text>
  </Pressable>
  {open?<View style={styles.list}>
   <Text style={styles.item}>• {t('Tipo de conta: escolhe «Individual» (particular) se organizas a título pessoal. Se tens atividade aberta nas Finanças, escolhe empresário em nome individual; se for uma empresa, «Empresa».')}</Text>
   <Text style={styles.item}>• {t('Usa os teus dados verdadeiros: nome, morada e NIF.')}</Text>
   <Text style={styles.item}>• {t('Na descrição da atividade podes usar este texto:')}</Text>
   <Text style={styles.quote} selectable>{t(STRIPE_ACTIVITY_TEXT)}</Text>
   <Pressable accessibilityRole="button" onPress={()=>{void copy();}} style={styles.copy}><Text style={styles.copyText}>{copied?t('Copiado ✓'):t('Copiar texto')}</Text></Pressable>
   <Text style={styles.item}>• {t('Se a Stripe pedir um site e não tiveres, procura a opção para descrever a atividade em vez do site e usa o texto acima.')}</Text>
   <Text style={styles.item}>• {t('Não descrevas a atividade como transferências de dinheiro, angariação de fundos ou apostas.')}</Text>
  </View>:null}
 </View>;
}
const styles=StyleSheet.create({
 box:{padding:10,borderRadius:12,borderWidth:1,borderColor:tc('rgba(46,230,200,0.3)'),backgroundColor:tc('rgba(46,230,200,0.07)'),gap:6},
 need:{color:C.white,fontSize:12,lineHeight:18,fontWeight:'700'},
 head:{color:C.white,fontSize:13,fontWeight:'800'},
 list:{gap:6},
 item:{color:C.muted,fontSize:12,lineHeight:18},
 quote:{color:C.white,fontSize:12,lineHeight:18,fontStyle:'italic',padding:8,borderLeftWidth:3,borderLeftColor:tc('#2ee6c8'),backgroundColor:tc('rgba(0,0,0,0.15)'),borderRadius:6},
 copy:{alignSelf:'flex-start',borderWidth:1,borderColor:tc('#2ee6c8'),borderRadius:999,paddingHorizontal:12,paddingVertical:4},
 copyText:{color:tc('#2ee6c8'),fontSize:12,fontWeight:'800'},
});
