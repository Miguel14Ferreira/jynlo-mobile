import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';

type Method='ONLINE'|'MBWAY'|'TRANSFER'|'IN_PERSON';

const OPTIONS:{method:Method;name:string;marks:string;cost:string;needs:string;work:string}[]=[
 {method:'ONLINE',name:'Na app (Stripe)',marks:'Automático',cost:'1,5% + 0,25 € por pagamento (Stripe)',needs:'Conta Stripe (5 minutos, uma vez)',work:'Nenhum'},
 {method:'MBWAY',name:'MB WAY fora da app',marks:'O jogador diz que pagou, tu confirmas',cost:'Grátis',needs:'O teu número MB WAY',work:'Verificar no MB WAY'},
 {method:'TRANSFER',name:'Transferência',marks:'O jogador diz que pagou, tu confirmas',cost:'Grátis',needs:'O teu IBAN',work:'Verificar no banco'},
 {method:'IN_PERSON',name:'Em mão, no dia',marks:'Tu',cost:'Grátis',needs:'Nada',work:'Receber no dia'},
];

const STEPS=[
 'Crias a tua conta Stripe uma vez, aqui na Jynlo: identificação e IBAN, uns 5 minutos.',
 'Os jogadores pagam com MB WAY ou cartão a partir do início do jogo e ficam marcados como pagos sozinhos.',
 'O dinheiro vai direto para a tua conta Stripe e depois para o teu banco: a primeira vez demora cerca de 7 dias úteis, depois normalmente 3 dias úteis.',
 'A Stripe cobra 1,5% + 0,25 € por pagamento (cerca de 27 cêntimos em 1 €, 33 cêntimos em 5 €). A Jynlo não fica com nada.',
 'Se alguém não jogar, devolves o pagamento com um toque.',
];

/**
 * Helps the organiser choose how players pay: what each option means for them and how
 * paying in the app works. Next to «Como se paga?» when creating, editing and in the
 * payments panel. Same as the web.
 */
export function PaymentMethodGuide({method}:{method:string|null}){
 const [open,setOpen]=useState(false);
 return <View style={styles.box}>
  {method==='MBWAY'||method==='TRANSFER'
   ?<Text style={styles.honest}>{t('Tens de confirmar tu quem pagou. Se não quiseres fazer isso, usa o pagamento na app.')}</Text>:null}
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)} hitSlop={6}>
   <Text style={styles.toggle}>{t('Comparar as opções e como funciona o pagamento na app')} {open?'▴':'▾'}</Text>
  </Pressable>
  {open?<View style={styles.body}>
   {OPTIONS.map(o=><View key={o.method} style={[styles.card,o.method===method&&styles.cardOn]} accessibilityLabel={t(o.name)}>
    <Text style={styles.name}>{t(o.name)}</Text>
    <Row label={t('Quem marca como pago')} value={t(o.marks)}/>
    <Row label={t('Custo')} value={t(o.cost)}/>
    <Row label={t('O que precisas')} value={t(o.needs)}/>
    <Row label={t('Trabalho para ti')} value={t(o.work)}/>
   </View>)}
   <Text style={styles.heading}>{t('Como funciona o pagamento na app?')}</Text>
   {STEPS.map((step,i)=><Text key={i} style={styles.step}>{(i+1)+'. '+t(step)}</Text>)}
  </View>:null}
 </View>;
}

function Row({label,value}:{label:string;value:string}){
 return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>;
}

const styles=StyleSheet.create({
 box:{gap:6},
 honest:{color:tc('#fde68a'),fontSize:13,lineHeight:18},
 toggle:{color:C.mint,fontWeight:'700',fontSize:13},
 body:{gap:8,marginTop:4},
 card:{borderWidth:1,borderColor:tc('rgba(255,255,255,0.12)'),borderRadius:10,padding:10,gap:3},
 cardOn:{borderColor:C.mint,backgroundColor:tc('rgba(45,212,191,0.08)')},
 name:{color:C.white,fontWeight:'800',marginBottom:2},
 row:{gap:1},
 label:{color:C.muted,fontSize:11},
 value:{color:C.white,fontSize:13},
 heading:{color:C.white,fontWeight:'800',marginTop:4},
 step:{color:C.white,fontSize:13,lineHeight:19},
});
