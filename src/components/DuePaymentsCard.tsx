import React,{useCallback,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {currentLocale,t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {duePayments,type DuePayment} from '../lib/session-payments-api';

const euros=(n:number)=>{try{return new Intl.NumberFormat(currentLocale(),{style:'currency',currency:'EUR'}).format(Number(n)||0);}catch{return (Number(n)||0).toFixed(2)+' €';}};
const when=(iso:string)=>{try{return new Intl.DateTimeFormat(currentLocale(),{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};

/** «Tens jogos por pagar»: top of the feed once payment opens (1h after the start). Same as the web. */
export function DuePaymentsCard(){
 const auth=useAuth();
 const router=useRouter();
 const [due,setDue]=useState<DuePayment[]>([]);
 useFocusEffect(useCallback(()=>{
  let alive=true;
  duePayments(auth.token).then(list=>{if(alive)setDue(list??[]);}).catch(()=>{});
  return()=>{alive=false;};
 },[auth.token]));
 if(!due.length)return null;
 return <View style={styles.card} accessibilityLabel={t('Jogos por pagar')}>
  <Text style={styles.title}>💳 {due.length===1?t('Tens 1 jogo por pagar'):t('Tens {n} jogos por pagar',{n:due.length})}</Text>
  {due.map(d=><View key={d.sessionId} style={styles.row}>
   <Text style={styles.text}>{t(d.sport||'Jogo')} · {when(d.gameDate)} · <Text style={{fontWeight:'800'}}>{euros(d.amount)}</Text></Text>
   <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(d.sessionId)}})} style={styles.button}><Text style={styles.buttonText}>{t('Pagar')}</Text></Pressable>
  </View>)}
 </View>;
}

const styles=StyleSheet.create({
 card:{marginHorizontal:16,marginTop:10,padding:14,borderRadius:16,borderWidth:1,borderColor:'rgba(252,211,77,0.45)',backgroundColor:'rgba(60,45,5,0.25)',gap:8},
 title:{color:'#fde68a',fontWeight:'800',fontSize:15},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 text:{color:'#eafffb',flexShrink:1},
 button:{backgroundColor:'#22c55e',paddingHorizontal:14,paddingVertical:8,borderRadius:999},
 buttonText:{color:'#04130d',fontWeight:'800'},
});
