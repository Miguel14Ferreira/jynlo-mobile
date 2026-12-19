import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {Button,Message} from './UI';
import {myPayout,saveMyPayout,type MyPayout} from '../lib/session-payments-api';
import {groupIban} from '../lib/iban';
import {money} from '../lib/format.cjs';

/** Organiser: where Jynlo transfers the free games it paid for players. Same as the web. */
export function FreeGamePayout({token}:{token:string|null}){
 const [data,setData]=useState<MyPayout|null>(null);
 const [editing,setEditing]=useState(false);
 const [method,setMethod]=useState<'MBWAY'|'TRANSFER'>('MBWAY');
 const [phone,setPhone]=useState(''),[iban,setIban]=useState(''),[holder,setHolder]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 function apply(p:MyPayout){
  setData(p);
  if(p.details){setMethod(p.details.method);setPhone(p.details.mbwayPhone??'');setIban(p.details.iban??'');setHolder(p.details.ibanHolder??'');}
 }
 useEffect(()=>{if(token)myPayout(token).then(apply).catch(()=>{});},[token]);
 if(!data)return null;
 async function save(){
  if(busy)return;setBusy(true);setError('');
  try{apply(await saveMyPayout(method==='MBWAY'?{method,mbwayPhone:phone}:{method,iban,ibanHolder:holder},token));setEditing(false);}
  catch(e){setError(e instanceof Error&&e.message?e.message:t('Não foi possível guardar. Tenta de novo.'));}
  finally{setBusy(false);}
 }
 const d=data.details;
 return <View style={styles.box}>
  <Text maxFontSizeMultiplier={1.3} style={styles.title}>🎁 {t('Jogos por conta da Jynlo')}</Text>
  <Text style={styles.muted}>{t('A cada 10 jogos pagos na app, um jogador joga um jogo de graça: a Jynlo paga-te esse lugar no fim do mês.')}</Text>
  {data.owedCents>0?<Text style={styles.strong}>{t('A Jynlo vai transferir-te {amount} no fim do mês.',{amount:money(data.owedCents/100)})}</Text>:null}
  {d&&!editing?<>
   <Text style={styles.text}>{t('Recebes em')}: {d.method==='MBWAY'?'MB WAY '+d.mbwayPhone:groupIban(d.iban??'')+' ('+d.ibanHolder+')'}</Text>
   <Button secondary title={t('Alterar')} onPress={()=>setEditing(true)}/>
  </>:<>
   <Text style={styles.text}>{t('Onde queres receber?')}</Text>
   <View style={styles.row}>
    {(['MBWAY','TRANSFER'] as const).map(m=><Pressable key={m} accessibilityRole="radio" accessibilityState={{selected:method===m}} onPress={()=>setMethod(m)} style={[styles.chip,method===m&&styles.chipOn]}>
     <Text style={styles.chipText}>{m==='MBWAY'?'MB WAY':t('Transferência (IBAN)')}</Text></Pressable>)}
   </View>
   {method==='MBWAY'?<TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="912 345 678" placeholderTextColor={C.muted} accessibilityLabel={t('Número MB WAY')}/>
   :<>
    <TextInput style={styles.input} value={iban} onChangeText={setIban} autoCapitalize="characters" autoCorrect={false} placeholder="PT50 0000 0000 0000 0000 0000 0" placeholderTextColor={C.muted} accessibilityLabel="IBAN"/>
    <TextInput style={styles.input} value={holder} onChangeText={setHolder} placeholder={t('Titular da conta')} placeholderTextColor={C.muted} accessibilityLabel={t('Titular da conta')}/>
   </>}
   <Button title={t('Guardar')} disabled={busy} onPress={()=>{void save();}}/>
   <Text style={styles.muted}>{t('Só a equipa da Jynlo vê estes dados, para te fazer a transferência.')}</Text>
  </>}
  {error?<Message tone="error">{error}</Message>:null}
 </View>;
}

const styles=StyleSheet.create({
 box:{gap:8,marginTop:16,paddingTop:14,borderTopWidth:1,borderTopColor:C.border},
 title:{color:C.white,fontWeight:'800',fontSize:16},
 text:{color:C.white},
 strong:{color:C.white,fontWeight:'800'},
 muted:{color:C.muted,fontSize:13,lineHeight:19},
 row:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 chip:{paddingHorizontal:12,paddingVertical:7,borderRadius:999,borderWidth:1,borderColor:C.border},
 chipOn:{borderColor:C.mint,backgroundColor:'rgba(122,229,197,0.12)'},
 chipText:{color:C.white,fontWeight:'700'},
 input:{borderWidth:1,borderColor:C.border,borderRadius:10,paddingHorizontal:12,paddingVertical:10,color:C.white},
});
