import React,{useEffect,useRef,useState} from 'react';
import {t} from '../src/lib/i18n';
import {StyleSheet,Text,TextInput} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {Button,Message,Page} from '../src/components/UI';
import {useAuth} from '../src/lib/auth';
import {safeRedirect} from '../src/lib/routes.cjs';
import {C} from '../src/lib/theme';
/** The server answers a wrong code with its generic login message; here the only thing typed was the code. */
function mfaErrorMessage(e:unknown):string{
  const raw=e instanceof Error?e.message:'';
  if(!raw||/password|utilizador|credenc|incorret|inv[aá]lid|username/i.test(raw))
    return t('Código errado. Confirma o código de 6 dígitos na app de autenticação e tenta novamente.');
  return raw;
}
export default function MfaScreen(){
 const router=useRouter();const auth=useAuth();
 const p=useLocalSearchParams<{redirect?:string}>();
 const redirect=safeRedirect(p.redirect);
 const requestInFlight=useRef(false);
 const [code,setCode]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [resendAfter,setResendAfter]=useState(0);
 const [now,setNow]=useState(Date.now());
 const secondsUntilResend=Math.max(0,Math.ceil((resendAfter-now)/1000));
 // Same as the web: while the code is valid the screen counts down; once it expires the field locks
 // and only «Tentar novamente» (a new request) is offered.
 const parsedExpiry=auth.challengeExpiresAt?Date.parse(auth.challengeExpiresAt):NaN;
 const expiresAt=Number.isFinite(parsedExpiry)?parsedExpiry:null;
 const expired=!!auth.challengeId&&expiresAt!==null&&now>=expiresAt;
 const secondsLeft=expiresAt===null?0:Math.max(0,Math.ceil((expiresAt-now)/1000));
 const countdown=`${Math.floor(secondsLeft/60)}:${String(secondsLeft%60).padStart(2,'0')}`;
 useEffect(()=>{
   if(!resendAfter&&expiresAt===null)return;
   setNow(Date.now());
   const interval=setInterval(()=>setNow(Date.now()),1000);
   return()=>clearInterval(interval);
 },[resendAfter,expiresAt]);
 async function submit(){if(requestInFlight.current)return;requestInFlight.current=true;setBusy(true);setError('');setNotice('');
   try{await auth.completeMfa(code.trim());setCode('');router.replace(redirect as any);}
   catch(e){setError(mfaErrorMessage(e));}
   finally{requestInFlight.current=false;setBusy(false);}}
 async function requestNewCode(){
   if(requestInFlight.current||secondsUntilResend>0)return;requestInFlight.current=true;setBusy(true);setError('');setNotice('');
   try{await auth.resendMfa();setCode('');setResendAfter(Date.now()+60000);setNow(Date.now());setNotice(t('Pedido renovado. Introduz o código que aparece agora na app.'));}
   catch(e){setError(e instanceof Error?e.message:t('Não foi possível renovar o pedido. Aguarda um minuto antes de tentar novamente.'));}
   finally{requestInFlight.current=false;setBusy(false);}
 }
 return <Page>
   <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Verificação em dois passos')}</Text>
   <Text style={styles.sub}>{t('Abre o Google Authenticator (ou outra app de autenticação) e introduz o código de 6 dígitos da Jynlo.')}</Text>
   {auth.challengeId&&expiresAt!==null&&!expired?<Text style={styles.countdown}>{t('O código expira em {a}',{a:countdown})}</Text>:null}
   {expired?<Message tone="error">{t('Código expirado. Carrega em «Tentar novamente» para continuar.')}</Message>:null}
   {error&&!expired?<Message tone="error">{error}</Message>:null}
   {notice?<Message>{notice}</Message>:null}
   <TextInput style={[styles.input,expired&&styles.inputLocked]} value={code} onChangeText={v=>setCode(v.replace(/\D/g,'').slice(0,6))} maxLength={6} keyboardType="number-pad"
     editable={!expired} autoComplete="one-time-code" placeholder={t('Código de 6 dígitos')} placeholderTextColor={C.muted}/>
   <Button title={busy?t('A verificar…'):t('Confirmar código')} disabled={busy||expired||code.trim().length!==6||!auth.challengeId} onPress={()=>{void submit();}}/>
   {expired||(expiresAt===null&&auth.challengeId)?<Button title={secondsUntilResend>0?t('Tentar novamente ({a}s)',{a:secondsUntilResend}):t('Tentar novamente')} secondary disabled={busy||!auth.challengeId||secondsUntilResend>0} onPress={()=>{void requestNewCode();}}/>:null}
   {!auth.challengeId?<Message>{t('Para confirmares o código, volta ao ecrã de login.')}</Message>:null}
 </Page>;
}
const styles=StyleSheet.create({
 title:{fontSize:28,color:C.white,fontWeight:'900'},sub:{color:C.muted,lineHeight:21},
 countdown:{color:C.muted,fontWeight:'700'},inputLocked:{opacity:.45},
 input:{height:60,paddingHorizontal:18,borderRadius:15,backgroundColor:C.surface,borderWidth:1,borderColor:C.border,color:C.white,fontSize:22,letterSpacing:5,textAlign:'center'},
});
