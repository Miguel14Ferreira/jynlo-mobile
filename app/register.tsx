import {currentLanguage} from '../src/lib/i18n-core.cjs';
import React,{useRef,useState} from 'react';
import {t} from '../src/lib/i18n';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {useRouter} from 'expo-router';
import {Brand,Button,DemoBanner,Message,Page} from '../src/components/UI';
import BirthDatePicker from '../src/components/BirthDatePicker';
import {C} from '../src/lib/theme';
import {registerNative,validateNativeRegistration} from '../src/lib/native-registration';

export default function RegisterScreen(){
 const router=useRouter();
 const [username,setUsername]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [nickname,setNickname]=useState('');
 const [dateOfBirth,setDateOfBirth]=useState('');
 const [country,setCountry]=useState('Portugal');
 const [gender,setGender]=useState<string|null>(null);
 const [acceptedLegalTerms,setAcceptedLegalTerms]=useState(false);
 const submitInFlight=useRef(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [registered,setRegistered]=useState(false);

 async function submit(){
  if(submitInFlight.current||registered)return;
  const reason=validateNativeRegistration({username,password,confirmPassword,email,dateOfBirth,country,acceptedLegalTerms});
  if(reason){setError(reason);return;}
  submitInFlight.current=true;setBusy(true);setError('');
  try{
   await registerNative({
    username:username.trim(),email:email.trim(),password,nickname:nickname.trim()||null,
    dateOfBirth:dateOfBirth.trim(),country:country.trim(),
    indicativePhone:null,phone:null,gender,acceptedLegalTerms:true,
    returnSessionId:null,returnCommunityId:null,language:currentLanguage()
   });
   setPassword('');setConfirmPassword('');setRegistered(true);
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível criar a conta.'));}
  finally{submitInFlight.current=false;setBusy(false);}
 }
 if(registered)return <Page>
  <Brand subtitle={t('CONTA CRIADA')}/>
  <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Verifica a tua caixa de correio.')}</Text>
  <Message>{t('A conta foi registada. Confirma o teu email para conseguires iniciar sessão na Jynlo.')}</Message>
  <Button title={t('Confirmar email na aplicação')} onPress={()=>router.replace({pathname:'/confirm-email',params:{username}})}/>
  <Button title={t('Voltar ao início de sessão')} secondary onPress={()=>router.replace('/login')}/>
 </Page>;
 return <Page>
  <Brand subtitle={t('JUNTA-TE À JYNLO')}/>
  <DemoBanner/>
  <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Encontra as tuas pessoas.')}</Text>
  <Text style={styles.hint}>{t('Cria a tua conta diretamente na app. Os mesmos dados e regras são usados no website.')}</Text>
  <Button title={t('Mais rápido: criar conta com Google ou Apple')} secondary onPress={()=>router.replace({pathname:'/login',params:{intent:'signup'}})}/>
  {error?<Message tone="error">{error}</Message>:null}
  <View style={styles.form}>
   <Text style={styles.label}>{t('Nome de utilizador *')}</Text>
   <TextInput style={styles.input} value={username} onChangeText={setUsername} maxLength={50} autoCapitalize="none" autoComplete="username" autoCorrect={false} placeholder={t('Mínimo de 3 caracteres')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Email *')}</Text>
   <TextInput style={styles.input} value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} placeholder={t('o.teu@email.com')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Palavra-passe *')}</Text>
   <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={72} autoComplete="new-password" placeholder={t('Mínimo de 8 caracteres')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Confirmar palavra-passe *')}</Text>
   <TextInput style={styles.input} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={72} autoComplete="new-password" placeholder={t('Repetir palavra-passe')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Nome pelo qual queres ser tratado')}</Text>
   <TextInput style={styles.input} value={nickname} onChangeText={setNickname} maxLength={80} placeholder={t('Opcional')} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Data de nascimento *')}</Text>
   <BirthDatePicker onChange={setDateOfBirth} disabled={busy}/>
   <Text style={styles.hint}>{t('Escolhe dia, mês e ano. Tens de ter pelo menos 18 anos.')}</Text>
   <Text style={styles.label}>{t('País *')}</Text>
   <TextInput style={styles.input} value={country} onChangeText={setCountry} maxLength={100} placeholderTextColor={C.muted}/>
   <Text style={styles.label}>{t('Género (opcional)')}</Text>
   <View style={styles.gender}>
    {([{value:null,label:t('Não indicar')},{value:'masculino',label:t('Masculino')},{value:'feminino',label:t('Feminino')},{value:'outro',label:t('Outro')}] as const).map(option=>
      <Text key={option.label} onPress={()=>setGender(option.value)}
       style={[styles.choice,gender===option.value&&styles.choiceActive]}>{option.label}</Text>)}
   </View>
   <Text onPress={()=>setAcceptedLegalTerms(value=>!value)} accessibilityRole="checkbox"
    accessibilityState={{checked:acceptedLegalTerms}} style={styles.legal}>{t('{a} Li e aceito os Termos de Utilização e a Política de Privacidade da Jynlo.',{a:acceptedLegalTerms?'☑':'☐'})}</Text>
   <Button title={t('Ler Termos de Utilização')} secondary onPress={()=>router.push({pathname:'/legal',params:{document:'terms'}})}/>
   <Button title={t('Ler Política de Privacidade')} secondary onPress={()=>router.push({pathname:'/legal',params:{document:'privacy'}})}/>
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
 legal:{color:C.white,fontSize:13,lineHeight:23,backgroundColor:C.surface,padding:16,borderRadius:12},
 gender:{flexDirection:'row',flexWrap:'wrap',gap:8},
 choice:{color:C.white,padding:9,borderWidth:1,borderColor:C.border,borderRadius:10,backgroundColor:C.surface},
 choiceActive:{borderColor:C.mint,color:C.mint}
});
