import React,{useEffect,useState} from 'react';
import {Alert,StyleSheet,Text,TextInput,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';
import {Button} from './UI';
import {bookingError} from './VenueJynloBooking';
import {addVenueTeamMember,decideVenueTeamClaim,removeVenueTeamMember,venueTeam,type VenueTeam} from '../lib/venue-jynlo-api';

/** Same as the website's «Equipa do recinto»: everyone on the team manages the venue and its team. */
export function VenueTeamPanel({venueId,token}:{venueId:number;token:string}){
 const [team,setTeam]=useState<VenueTeam|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [done,setDone]=useState('');
 const [handle,setHandle]=useState('');
 useEffect(()=>{
  let alive=true;
  venueTeam(venueId,token).then(v=>{if(alive)setTeam(v);})
   .catch(e=>{if(alive)setError(bookingError(e,t('Não foi possível carregar a equipa.')));});
  return()=>{alive=false;};
 },[venueId,token]);
 async function run(call:()=>Promise<VenueTeam>,message:string){
  if(busy)return;
  setBusy(true);setError('');setDone('');
  try{setTeam(await call());setDone(message);}
  catch(e){setError(bookingError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 function add(){
  const u=handle.trim().replace(/^@/,'');
  if(!u)return;
  setHandle('');
  void run(()=>addVenueTeamMember(venueId,u,token),t('@{u} foi adicionado à equipa.',{u}));
 }
 function remove(u:string){
  Alert.alert(t('Retirar da equipa?'),'@'+u,[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Sim, retirar'),style:'destructive',onPress:()=>{void run(()=>removeVenueTeamMember(venueId,u,token),t('@{u} saiu da equipa.',{u}));}}
  ]);
 }
 return <View style={styles.card}>
  <Text style={styles.h2}>{t('Equipa do recinto')}</Text>
  <Text style={styles.muted}>{t('Todas as pessoas da equipa gerem o recinto: reservas, campos, horários e a própria equipa. Quem pedir para gerir este recinto aparece aqui para aprovares.')}</Text>
  {team?.pendingClaims.map(c=><View key={c.id} style={styles.claim}>
   <Text style={styles.strong}>@{c.username} <Text style={styles.muted}>{t('pediu para fazer parte da equipa')}</Text></Text>
   <Text style={styles.muted}>«{c.roleDescription}»</Text>
   <View style={styles.actions}>
    <Button compact title={t('Aprovar')} disabled={busy} onPress={()=>{void run(()=>decideVenueTeamClaim(venueId,c.id,true,token),t('Pedido aprovado: já faz parte da equipa.'));}}/>
    <Button compact secondary title={t('Recusar')} disabled={busy} onPress={()=>{void run(()=>decideVenueTeamClaim(venueId,c.id,false,token),t('Pedido recusado.'));}}/>
   </View>
  </View>)}
  {team?.members.map(m=><View key={m.username} style={styles.row}>
   <Text style={[styles.strong,{flex:1}]}>@{m.username}</Text>
   {team.members.length>1?<Button compact secondary title={t('Retirar')} disabled={busy} onPress={()=>remove(m.username)}/>:null}
  </View>)}
  {team?<View style={styles.add}>
   <Text style={styles.muted}>{t('Adicionar pessoa pelo @utilizador da Jynlo')}</Text>
   <View style={styles.actions}>
    <TextInput value={handle} onChangeText={setHandle} autoCapitalize="none" autoCorrect={false} maxLength={60}
     placeholder={t('@utilizador')} placeholderTextColor={C.muted} style={styles.input} onSubmitEditing={add}/>
    <Button compact title={t('Adicionar')} disabled={busy||!handle.trim()} onPress={add}/>
   </View>
  </View>:!error?<Text style={styles.muted}>{t('A carregar…')}</Text>:null}
  {error?<Text style={styles.error}>{error}</Text>:null}
  {done?<Text style={styles.ok}>{done}</Text>:null}
 </View>;
}

const styles=StyleSheet.create({
 card:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface,marginBottom:14},
 h2:{color:C.white,fontSize:18,fontWeight:'900'},
 muted:{color:C.muted,fontSize:14,lineHeight:20,fontWeight:'400'},
 strong:{color:C.white,fontWeight:'900',fontSize:15},
 claim:{gap:6,padding:12,borderRadius:12,borderWidth:1,borderColor:tc('rgba(94,230,208,.35)'),backgroundColor:tc('rgba(94,230,208,.06)')},
 row:{flexDirection:'row',alignItems:'center',gap:8,paddingTop:10,borderTopWidth:1,borderTopColor:C.border},
 actions:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},
 add:{gap:6,paddingTop:10,borderTopWidth:1,borderTopColor:C.border},
 input:{flex:1,minWidth:140,minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.background,color:C.white,fontSize:15},
 error:{color:tc('#ffb4b4'),fontSize:14},
 ok:{color:tc('#7ae5c5'),fontWeight:'800'}
});
