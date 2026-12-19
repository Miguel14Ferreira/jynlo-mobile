import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {currentLocale,t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {claimPayment,duePayments,startOnlinePayment,type DuePayment} from '../lib/session-payments-api';
import {copyNumberAndOpenMbway,mbwayNumberLabel} from '../lib/mbway';

const euros=(n:number)=>{try{return new Intl.NumberFormat(currentLocale(),{style:'currency',currency:'EUR'}).format(Number(n)||0);}catch{return (Number(n)||0).toFixed(2)+' €';}};
const when=(iso:string)=>{try{return new Intl.DateTimeFormat(currentLocale(),{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};

/**
 * «Tens jogos por pagar»: top of the feed once payment opens. MB WAY is paid right here
 * (copy the number, open MB WAY, «Já pagaste?» on the way back); in-app payments open
 * Stripe; a transfer opens the game at its payments. Same as the web.
 */
export function DuePaymentsCard(){
 const auth=useAuth();
 const router=useRouter();
 const [due,setDue]=useState<DuePayment[]>([]);
 const [asking,setAsking]=useState<number|null>(null);
 const [busy,setBusy]=useState<number|null>(null);
 const [failed,setFailed]=useState<number|null>(null);
 const awaiting=useRef<number|null>(null);
 const load=useCallback(()=>{
  let alive=true;
  duePayments(auth.token).then(list=>{if(alive)setDue(list??[]);}).catch(()=>{});
  return()=>{alive=false;};
 },[auth.token]);
 useFocusEffect(load);
 // Back from MB WAY: ask whether it was paid.
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state!=='active'||awaiting.current==null)return;
   setAsking(awaiting.current);awaiting.current=null;
  });
  return()=>sub.remove();
 },[]);
 if(!due.length)return null;
 const openGame=(d:DuePayment)=>router.push({pathname:'/sessions/[id]',params:{id:String(d.sessionId),pagamento:'1'}});
 const claim=async(d:DuePayment)=>{
  if(busy)return;
  setBusy(d.sessionId);setFailed(null);
  try{await claimPayment(d.sessionId,true,auth.token);setAsking(null);setDue(list=>list.filter(x=>x.sessionId!==d.sessionId));}
  catch{setFailed(d.sessionId);}
  finally{setBusy(null);}
 };
 const payOnline=async(d:DuePayment)=>{
  if(busy)return;
  setBusy(d.sessionId);setFailed(null);
  try{const link=await startOnlinePayment(d.sessionId,auth.token);if(link?.url?.startsWith('https://'))await Linking.openURL(link.url);}
  catch{setFailed(d.sessionId);}
  finally{setBusy(null);}
 };
 return <View style={styles.card} accessibilityLabel={t('Jogos por pagar')}>
  <Text style={styles.title}>💳 {due.length===1?t('Tens 1 jogo por pagar'):t('Tens {n} jogos por pagar',{n:due.length})}</Text>
  {due.map(d=>{
   const amount=euros(d.amount);
   return <View key={d.sessionId} style={styles.item}>
    <View style={styles.row}>
     <Text style={styles.text}>{t(d.sport||'Jogo')} · {when(d.gameDate)} · <Text style={{fontWeight:'800'}}>{amount}</Text></Text>
     <Pressable accessibilityRole="link" onPress={()=>openGame(d)} hitSlop={8}><Text style={styles.link}>{t('Ver jogo')}</Text></Pressable>
    </View>
    {d.method==='MBWAY'&&d.mbwayPhone?(asking===d.sessionId
     ?<View style={styles.block} accessibilityRole="none">
      <Text style={styles.ask}>{t('Já pagaste {a} no MB WAY?',{a:amount})}</Text>
      <View style={styles.actions}>
       <Pressable accessibilityRole="button" disabled={busy===d.sessionId} onPress={()=>void claim(d)} style={styles.button}><Text style={styles.buttonText}>{t('Sim, já paguei')}</Text></Pressable>
       <Pressable accessibilityRole="button" onPress={()=>setAsking(null)} style={styles.secondary}><Text style={styles.secondaryText}>{t('Ainda não')}</Text></Pressable>
      </View>
     </View>
     :<View style={styles.block}>
      <Text style={styles.muted}>{t('Paga {a} por MB WAY para este número:',{a:amount})}</Text>
      <Text style={styles.phone} selectable>{mbwayNumberLabel(d.mbwayPhone)}</Text>
      <View style={styles.actions}>
       <Pressable accessibilityRole="button" onPress={()=>{awaiting.current=d.sessionId;void copyNumberAndOpenMbway(d.mbwayPhone!).then(ok=>{if(!ok){awaiting.current=null;setAsking(d.sessionId);}});}} style={styles.button}>
        <Text style={styles.buttonText}>{t('Copiar número e abrir o MB WAY')}</Text></Pressable>
       <Pressable accessibilityRole="button" disabled={busy===d.sessionId} onPress={()=>void claim(d)} style={styles.secondary}><Text style={styles.secondaryText}>{t('Já paguei')}</Text></Pressable>
      </View>
      <Text style={styles.muted}>{t('No MB WAY: Enviar dinheiro, colar o número e pôr {a}.',{a:amount})}</Text>
     </View>)
    :d.method==='ONLINE'
     ?<View style={styles.actions}><Pressable accessibilityRole="button" disabled={busy===d.sessionId} onPress={()=>void payOnline(d)} style={styles.button}>
      <Text style={styles.buttonText}>{t('Pagar {a} na app',{a:amount})+' ↗'}</Text></Pressable></View>
     :<View style={styles.actions}><Pressable accessibilityRole="button" onPress={()=>openGame(d)} style={styles.button}><Text style={styles.buttonText}>{t('Pagar')}</Text></Pressable></View>}
    {failed===d.sessionId?<Text style={styles.error} accessibilityRole="alert">{t('Não foi possível guardar. Tenta outra vez.')}</Text>:null}
   </View>;
  })}
 </View>;
}

const styles=StyleSheet.create({
 card:{marginHorizontal:16,marginTop:10,padding:14,borderRadius:16,borderWidth:1,borderColor:'rgba(252,211,77,0.45)',backgroundColor:'rgba(60,45,5,0.25)',gap:10},
 title:{color:'#fde68a',fontWeight:'800',fontSize:15},
 item:{gap:8},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 text:{color:'#eafffb',flexShrink:1},
 link:{color:'#5ee6d4',fontWeight:'800'},
 block:{gap:6},
 ask:{color:'#fff',fontWeight:'800',fontSize:15},
 phone:{color:'#fff',fontWeight:'800',fontSize:20,letterSpacing:1},
 muted:{color:'#b9d8da',fontSize:13},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
 button:{backgroundColor:'#22c55e',paddingHorizontal:14,paddingVertical:9,borderRadius:999},
 buttonText:{color:'#04130d',fontWeight:'800'},
 secondary:{borderWidth:1,borderColor:'rgba(255,255,255,0.35)',paddingHorizontal:14,paddingVertical:9,borderRadius:999},
 secondaryText:{color:'#eafffb',fontWeight:'700'},
 error:{color:'#fca5a5',fontSize:13},
});
