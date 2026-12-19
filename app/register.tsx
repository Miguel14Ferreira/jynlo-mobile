import {currentLanguage} from '../src/lib/i18n-core.cjs';
import React,{useRef,useState} from 'react';
import {t} from '../src/lib/i18n';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {Brand,Button,DemoBanner,Message,Page} from '../src/components/UI';
import BirthDatePicker from '../src/components/BirthDatePicker';
import {C} from '../src/lib/theme';
import {useAuth} from '../src/lib/auth';
import {registerNative,validateNativeRegistration} from '../src/lib/native-registration';

/** Sign-up: Google/Apple first; otherwise 5 fields and in straight away (the email is confirmed later). */
export default function RegisterScreen(){
 const router=useRouter();
 const auth=useAuth();
 const params=useLocalSearchParams<{redirect?:string}>();
 const back=typeof params.redirect==='string'&&params.redirect.startsWith('/')&&!params.redirect.startsWith('//')?params.redirect:null;
 const [nickname,setNickname]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [showPassword,setShowPassword]=useState(false);
 const [dateOfBirth,setDateOfBirth]=useState('');
 const [country,setCountry]=useState('Portugal');
 const [more,setMore]=useState(false);
 const [username,setUsername]=useState('');
 const [gender,setGender]=useState<string|null>(null);
 const [acceptedLegalTerms,setAcceptedLegalTerms]=useState(false);
 const submitInFlight=useRef(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [registered,setRegistered]=useState(false);

 async function submit(){
  if(submitInFlight.current||registered)return;
  const reason=validateNativeRegistration({username,password,email,dateOfBirth,country,acceptedLegalTerms});
  if(reason){setError(t(reason));return;}
  submitInFlight.current=true;setBusy(true);setError('');
  try{
   await registerNative({
    username:username.trim(),email:email.trim(),password,nickname:nickname.trim()||null,
    dateOfBirth:dateOfBirth.trim(),country:country.trim()||'Portugal',
    indicativePhone:null,phone:null,gender,acceptedLegalTerms:true,
    returnSessionId:null,returnCommunityId:null,language:currentLanguage()
   });
   // In straight away with what was just typed; the email is confirmed later.
   try{
    const outcome=await auth.login(email.trim(),password);
    if(outcome==='AUTHENTICATED'){setPassword('');router.replace((back??'/(tabs)') as never);return;}
   }catch{/* falls back to the «check your email» screen */}
   setPassword('');setRegistered(true);
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível criar a conta.'));}
  finally{submitInFlight.current=false;setBusy(false);}
 }
 if(registered)return <Page>
  <Brand subtitle={t('CONTA CRIADA')}/>
  <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Conta criada.')}</Text>
  <Message>{t('Já podes iniciar sessão. Enviámos-te um email para confirmares o endereço: vais precisar dele para criar jogos e receber pagamentos.')}</Message>
  <Button title={t('Iniciar sessão')} onPress={()=>router.replace('/login')}/>
 </Page>;
 return <Page>
  <Brand subtitle={t('JUNTA-TE À JYNLO')}/>
  <DemoBanner/>
  <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Encontra as tuas pessoas.')}</Text>
  <Pressable accessibilityRole="button" onPress={()=>router.replace({pathname:'/login',params:{intent:'signup',...(back?{redirect:back}:{})}})} style={styles.social}>
   <Text style={styles.socialTitle}>{t('Continuar com Google ou Apple')}</Text>
   <Text style={styles.hint}>{t('Um toque, sem palavra-passe nem email para confirmar.')}</Text>
  </Pressable>
  <Text style={styles.or}>{t('ou com o teu email')}</Text>
  {error?<Message tone="error">{error}</Message>:null}
  <View style={styles.form}>
   <Text style={styles.label}>{t('O teu nome')}</Text>
   <TextInput style={styles.input} value={nickname} onChangeText={setNickname} maxLength={80} autoComplete="name" placeholder={t('Como te tratam no jogo')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Email *')}</Text>
   <TextInput style={styles.input} value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} placeholder={t('o.teu@email.com')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Palavra-passe *')}</Text>
   <View style={styles.passwordRow}>
    <TextInput style={[styles.input,{flex:1}]} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} maxLength={72} autoComplete="new-password" placeholder={t('Mínimo de 8 caracteres')} placeholderTextColor={C.muted}/>
    <Pressable accessibilityRole="button" onPress={()=>setShowPassword(v=>!v)} style={styles.show}>
     <Text style={styles.showText}>{showPassword?t('Esconder'):t('Mostrar')}</Text></Pressable>
   </View>
   <Text style={styles.label}>{t('Data de nascimento *')}</Text>
   <BirthDatePicker onChange={setDateOfBirth} disabled={busy}/>
   <Text style={styles.hint}>{t('Escolhe dia, mês e ano. Tens de ter pelo menos 18 anos.')}</Text>
   <Text style={styles.label}>{t('País *')}</Text>
   <TextInput style={styles.input} value={country} onChangeText={setCountry} maxLength={100} placeholderTextColor={C.muted}/>
   <Pressable accessibilityRole="button" accessibilityState={{expanded:more}} onPress={()=>setMore(v=>!v)}>
    <Text style={styles.more}>{more?'▾ ':'▸ '}{t('Mais detalhes (opcional): nome de utilizador e género')}</Text>
   </Pressable>
   {more?<>
    <Text style={styles.label}>{t('Nome de utilizador')}</Text>
    <TextInput style={styles.input} value={username} onChangeText={setUsername} maxLength={50} autoCapitalize="none" autoComplete="username" autoCorrect={false} placeholder={t('Se deixares vazio, criamos um a partir do teu nome.')} placeholderTextColor={C.muted}/>
    <Text style={styles.label}>{t('Género (opcional)')}</Text>
    <View style={styles.gender}>
     {([{value:null,label:t('Não indicar')},{value:'masculino',label:t('Masculino')},{value:'feminino',label:t('Feminino')},{value:'outro',label:t('Outro')}] as const).map(option=>
       <Text key={option.label} onPress={()=>setGender(option.value)}
        style={[styles.choice,gender===option.value&&styles.choiceActive]}>{option.label}</Text>)}
    </View>
   </>:null}
   <Text onPress={()=>setAcceptedLegalTerms(value=>!value)} accessibilityRole="checkbox"
    accessibilityState={{checked:acceptedLegalTerms}} style={styles.legal}>{t('{a} Li e aceito os Termos de Utilização e a Política de Privacidade da Jynlo.',{a:acceptedLegalTerms?'☑':'☐'})}</Text>
   <View style={styles.legalLinks}>
    <Text style={styles.link} onPress={()=>router.push({pathname:'/legal',params:{document:'terms'}})}>{t('Ler Termos de Utilização')}</Text>
    <Text style={styles.link} onPress={()=>router.push({pathname:'/legal',params:{document:'privacy'}})}>{t('Ler Política de Privacidade')}</Text>
   </View>
   <Button title={busy?t('A criar conta…'):t('Criar conta')} disabled={busy} onPress={()=>{void submit();}}/>
   <Button title={t('Já tenho conta')} secondary onPress={()=>router.replace('/login')}/>
  </View>
 </Page>;
}
const styles=StyleSheet.create({
 title:{color:C.white,fontSize:29,fontWeight:'900'},
 hint:{fontSize:12,lineHeight:19,color:C.muted},
 label:{color:C.white,fontSize:13,fontWeight:'700'},
 input:{height:52,borderRadius:13,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,paddingHorizontal:15,color:C.white,fontSize:15},
 form:{gap:10},
 social:{borderRadius:14,borderWidth:2,borderColor:C.mint,padding:16,gap:4,backgroundColor:C.surface},
 socialTitle:{color:C.mint,fontSize:16,fontWeight:'900'},
 or:{color:C.muted,textAlign:'center',marginVertical:4},
 passwordRow:{flexDirection:'row',gap:8,alignItems:'center'},
 show:{height:52,paddingHorizontal:14,borderRadius:13,borderWidth:1,borderColor:C.border,justifyContent:'center',backgroundColor:C.surface},
 showText:{color:C.white,fontWeight:'700'},
 more:{color:C.mint,fontWeight:'700',paddingVertical:6},
 legal:{color:C.white,fontSize:13,lineHeight:23,backgroundColor:C.surface,padding:16,borderRadius:12},
 legalLinks:{flexDirection:'row',flexWrap:'wrap',gap:16},
 link:{color:C.mint,fontWeight:'700',fontSize:13},
 gender:{flexDirection:'row',flexWrap:'wrap',gap:8},
 choice:{color:C.white,padding:9,borderWidth:1,borderColor:C.border,borderRadius:10,backgroundColor:C.surface},
 choiceActive:{borderColor:C.mint,color:C.mint}
});
