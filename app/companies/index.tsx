import React,{useCallback,useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {t} from '../../src/lib/i18n';
import {useAuth} from '../../src/lib/auth';
import {Button,Loader,Message,Page} from '../../src/components/UI';
import {CompanyForm,companyStyles as s} from '../../src/components/CompanyForm';
import {addCompanyVenue,companyError,createCompany,emptyCompanyInput,myCompanies,type MyCompany} from '../../src/lib/company-api';

/** «A minha empresa»: the companies I belong to, and creating one. Same as the website's /menu/companies. */
export default function CompaniesScreen(){
 const auth=useAuth();
 const router=useRouter();
 const [list,setList]=useState<MyCompany[]|null>(null);
 const [form,setForm]=useState(emptyCompanyInput());
 const [creating,setCreating]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 // From a venue's «Criar o perfil do clube»: the venue joins the new company straight away.
 const params=useLocalSearchParams<{recinto?:string;nome?:string}>();
 const venueId=Number(params.recinto)||0;
 const venueName=String(params.nome||'').trim().slice(0,120);
 useEffect(()=>{if(venueId){setCreating(true);if(venueName)setForm(f=>({...f,name:venueName,kind:'CLUB'}));}},[venueId,venueName]);
 useFocusEffect(useCallback(()=>{
  let alive=true;
  myCompanies(auth.token).then(l=>{if(alive)setList(l??[]);}).catch(()=>{if(alive){setList([]);setError(t('Não foi possível carregar as empresas.'));}});
  return()=>{alive=false;};
 },[auth.token]));
 async function create(){
  if(busy||!auth.token)return;
  if(!form.name.trim()){setError(t('Escreve o nome da empresa.'));return;}
  setBusy(true);setError('');
  try{
   const c=await createCompany(form,auth.token);
   let tab:string|undefined;
   if(venueId){try{await addCompanyVenue(c.id,venueId,auth.token);tab='profile';}catch{tab='venues';}}
   setForm(emptyCompanyInput());setCreating(false);
   router.push({pathname:'/companies/[id]',params:tab?{id:String(c.id),tab}:{id:String(c.id)}});
  }
  catch(e){setError(companyError(e,t('Não foi possível criar a empresa.')));}
  finally{setBusy(false);}
 }
 if(list===null)return <Page><Loader/></Page>;
 return <Page>
  <Text style={s.h1}>{t('A minha empresa')}</Text>
  <Text style={s.hint}>{t('Para quem gere vários recintos: um painel para todos, a equipa com donos e gestores, e os números somados. Grátis, como o resto da Jynlo.')}</Text>
  {list.length?<Text style={s.h2}>{t('As tuas empresas')}</Text>:null}
  {list.map(c=><Pressable key={c.id} accessibilityRole="button" onPress={()=>router.push({pathname:'/companies/[id]',params:{id:String(c.id)}})} style={s.card}>
   <View style={s.row}><Text style={s.name}>{c.name}</Text><Text style={c.verified?s.badgeOk:s.badgeWait}>{c.verified?t('Verificada'):t('Por verificar')}</Text></View>
   <Text style={s.hint}>{t(c.role==='OWNER'?'Dono':'Gestor')} · {c.venues===1?t('1 recinto'):t('{n} recintos',{n:c.venues})}</Text>
  </Pressable>)}
  {creating||!list.length?<View style={[s.card,{gap:12}]}>
   <Text style={s.h2}>{t('Criar uma conta de empresa')}</Text>
   <Text style={s.hint}>{t('Ficas como dono. Depois juntas os recintos que já geres e convidas a tua equipa. A Jynlo verifica a empresa antes de a página pública aparecer.')}</Text>
   {venueId?<Message>{'🏟️ '+t('O recinto «{name}» entra logo na empresa e ficas com o perfil do clube.',{name:venueName})}</Message>:null}
   <CompanyForm value={form} onChange={setForm} disabled={busy} short/>
   <Button title={busy?t('A criar…'):t('Criar uma conta de empresa')} disabled={busy} onPress={()=>{void create();}}/>
  </View>:<Button secondary title={t('Criar uma conta de empresa')} onPress={()=>setCreating(true)}/>}
  {error?<Message tone="error">{error}</Message>:null}
 </Page>;
}
