import React,{useCallback,useState} from 'react';
import {Alert,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {currentLocale,t} from '../../src/lib/i18n';
import {useAuth} from '../../src/lib/auth';
import {Button,Loader,Message,Page} from '../../src/components/UI';
import {CompanyForm,companyStyles as s} from '../../src/components/CompanyForm';
import {managedVenues,type ManagedVenue} from '../../src/lib/venue-jynlo-api';
import {addCompanyMember,addCompanyVenue,changeCompanyRole,company,companyError,companyInputOf,companyOverview,removeCompanyMember,
 removeCompanyVenue,updateCompany,type CompanyInput,type CompanyOverview,type CompanyRole,type CompanyView} from '../../src/lib/company-api';

type Tab='overview'|'venues'|'team'|'details';
const TABS:{id:Tab;label:string}[]=[{id:'overview',label:'Resumo'},{id:'venues',label:'Recintos'},{id:'team',label:'Equipa'},{id:'details',label:'Dados'}];
const euros=(cents:number)=>{try{return new Intl.NumberFormat(currentLocale(),{style:'currency',currency:'EUR',maximumFractionDigits:0}).format((cents||0)/100);}catch{return Math.round((cents||0)/100)+' €';}};

/** One company: summary of all its venues, the venues, the team and the details. Same tabs as the website. */
export default function CompanyScreen(){
 const auth=useAuth();
 const router=useRouter();
 const params=useLocalSearchParams<{id?:string;tab?:string}>();
 const id=Number(params.id);
 const [tab,setTab]=useState<Tab>(TABS.some(x=>x.id===params.tab)?params.tab as Tab:'overview');
 const [view,setView]=useState<CompanyView|null>(null);
 const [overview,setOverview]=useState<CompanyOverview|null>(null);
 const [days,setDays]=useState(30);
 const [managed,setManaged]=useState<ManagedVenue[]>([]);
 const [form,setForm]=useState<CompanyInput|null>(null);
 const [newMember,setNewMember]=useState(''),[newRole,setNewRole]=useState<CompanyRole>('MANAGER');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const owner=view?.myRole==='OWNER';

 const loadOverview=useCallback((d:number)=>{
  if(!auth.token)return;
  setDays(d);
  companyOverview(id,d,auth.token).then(setOverview).catch(()=>setOverview(null));
 },[auth.token,id]);
 useFocusEffect(useCallback(()=>{
  if(!auth.token)return;
  let alive=true;
  company(id,auth.token).then(c=>{if(alive){setView(c);setForm(companyInputOf(c));}}).catch(e=>{if(alive)setError(companyError(e,t('Não foi possível abrir a empresa.')));});
  managedVenues(auth.token).then(l=>{if(alive)setManaged(l??[]);}).catch(()=>{});
  loadOverview(days);
  return()=>{alive=false;};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[auth.token,id]));

 async function run(action:()=>Promise<CompanyView|null>,done:string,refreshOverview=false){
  if(busy||!auth.token)return;
  setBusy(true);setError('');setNotice('');
  try{const c=await action();if(c){setView(c);setForm(companyInputOf(c));}setNotice(t(done));if(refreshOverview)loadOverview(days);}
  catch(e){setError(companyError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 function confirm(title:string,message:string,label:string,go:()=>void){
  Alert.alert(t(title),t(message),[{text:t('Cancelar'),style:'cancel'},{text:t(label),style:'destructive',onPress:go}]);
 }

 if(!view)return <Page>{error?<Message tone="error">{error}</Message>:<Loader/>}</Page>;
 const token=auth.token!;
 const inCompany=new Set(view.venues.map(v=>v.venueId));
 const canJoin=managed.filter(v=>!inCompany.has(v.venueId));
 return <Page>
  <View style={s.row}><Text style={s.h1}>{view.name}</Text><Text style={view.verified?s.badgeOk:s.badgeWait}>{view.verified?t('Verificada'):t('Por verificar')}</Text></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel={t('Secções da empresa')} contentContainerStyle={s.chips}>
   {TABS.map(x=><Pressable key={x.id} accessibilityRole="tab" accessibilityState={{selected:tab===x.id}} onPress={()=>setTab(x.id)} style={[s.chip,tab===x.id&&s.chipOn]}>
    <Text style={[s.chipText,tab===x.id&&s.chipTextOn]}>{t(x.label)}</Text></Pressable>)}
  </ScrollView>

  {tab==='overview'?<>
   <Text style={s.h2}>{t('Resumo de todos os recintos')}</Text>
   <View style={s.chips}>{[7,30,90].map(d=><Pressable key={d} onPress={()=>loadOverview(d)} style={[s.chip,days===d&&s.chipOn]} accessibilityRole="button">
    <Text style={[s.chipText,days===d&&s.chipTextOn]}>{t('{n} dias',{n:d})}</Text></Pressable>)}</View>
   {!view.venues.length?<Text style={s.hint}>{t('Ainda não há recintos na empresa. Junta-os no separador Recintos.')}</Text>:!overview?<Loader/>:<>
    <View style={[s.chips,{gap:10}]}>
     <View style={s.tile}><Text style={s.label}>{t('Reservas confirmadas')}</Text><Text style={s.tileValue}>{overview.confirmed}</Text></View>
     <View style={s.tile}><Text style={s.label}>{t('Ocupação')}</Text><Text style={s.tileValue}>{overview.occupancyPercent==null?'—':overview.occupancyPercent+'%'}</Text></View>
     <View style={s.tile}><Text style={s.label}>{t('Receita estimada')}</Text><Text style={s.tileValue}>{euros(overview.estimatedRevenueCents)}</Text></View>
     <View style={s.tile}><Text style={s.label}>{t('Por cobrar')}</Text><Text style={s.tileValue}>{euros(overview.unpaidPastCents)}</Text></View>
     <View style={s.tile}><Text style={s.label}>{t('Pedidos por responder')}</Text><Text style={s.tileValue}>{overview.pendingRequests}</Text></View>
    </View>
    {overview.venues.map(v=><Pressable key={v.venueId} accessibilityRole="button" style={s.card}
      onPress={()=>router.push({pathname:'/venues/[id]/manage',params:{id:String(v.venueId),tab:'stats'}} as never)}>
     <View style={s.row}><Text style={s.name}>{v.name}</Text><Text style={s.hint}>{v.city}</Text></View>
     <Text style={s.hint}>{t('Reservas')}: {v.confirmed} · {t('Ocupação')}: {v.occupancyPercent==null?'—':v.occupancyPercent+'%'} · {t('Receita')}: {euros(v.estimatedRevenueCents)}{v.pendingRequests?' · '+t('{n} por responder',{n:v.pendingRequests}):''}</Text>
    </Pressable>)}
   </>}
  </>:null}

  {tab==='venues'?<>
   <Text style={s.h2}>{t('Recintos da empresa')}</Text>
   {!view.venues.length?<Text style={s.hint}>{t('Ainda não há recintos na empresa.')}</Text>:null}
   {view.venues.map(v=><View key={v.venueId} style={s.card}>
    <View style={s.row}><Text style={s.name}>{v.name}</Text><Text style={s.hint}>{v.city}</Text></View>
    {v.pendingRequests?<Text style={s.badgeWait}>{t('{n} por responder',{n:v.pendingRequests})}</Text>:null}
    <View style={s.chips}>
     <Button compact title={t('Gerir')} onPress={()=>router.push({pathname:'/venues/[id]/manage',params:{id:String(v.venueId)}} as never)}/>
     {owner?<Button compact secondary title={t('Tirar da empresa')} disabled={busy}
      onPress={()=>confirm('Tirar da empresa',t('Tirar {name} da empresa? A equipa da empresa deixa de gerir este recinto.',{name:v.name}),'Retirar',
       ()=>{void run(()=>removeCompanyVenue(id,v.venueId,token),'Recinto retirado da empresa.',true);})}/>:null}
    </View>
   </View>)}
   <Text style={s.h2}>{t('Juntar um recinto que já geres')}</Text>
   {canJoin.length?canJoin.map(v=><View key={v.venueId} style={[s.card,s.row]}>
    <Text style={s.name}>{v.name} <Text style={s.hint}>· {v.city}</Text></Text>
    <Button compact secondary title={t('Juntar à empresa')} disabled={busy} onPress={()=>{void run(()=>addCompanyVenue(id,v.venueId,token),'Recinto juntado à empresa.',true);}}/>
   </View>):<>
    <Text style={s.hint}>{t('Para juntar um recinto, primeiro pede a gestão dele na página do recinto («Sou o responsável por este recinto»). Depois aparece aqui.')}</Text>
    <Button secondary title={t('Procurar recintos')} onPress={()=>router.push('/venues')}/>
   </>}
  </>:null}

  {tab==='team'?<>
   <Text style={s.h2}>{t('Equipa da empresa')}</Text>
   <Text style={s.hint}>{t('Cada pessoa entra com a sua conta Jynlo. Os donos gerem a empresa e a equipa; os gestores gerem os recintos. Todos veem o painel de cada recinto da empresa.')}</Text>
   {view.members.map(m=>{const me=m.username.toLowerCase()===(auth.username||'').toLowerCase();return <View key={m.username} style={s.card}>
    <View style={s.row}><Pressable onPress={()=>router.push({pathname:'/social/[username]',params:{username:m.username}} as never)}><Text style={s.name}>@{m.username}</Text></Pressable>
     <Text style={s.hint}>{t(m.role==='OWNER'?'Dono':'Gestor')}</Text></View>
    <View style={s.chips}>
     {owner&&!me?<Button compact secondary disabled={busy} title={m.role==='OWNER'?t('Passar a gestor'):t('Passar a dono')}
      onPress={()=>{void run(()=>changeCompanyRole(id,m.username,m.role==='OWNER'?'MANAGER':'OWNER',token),'Papel alterado.');}}/>:null}
     {owner&&!me?<Button compact secondary disabled={busy} title={t('Retirar')}
      onPress={()=>confirm('Retirar da empresa',t('Retirar @{name} da empresa? Deixa de gerir os recintos da empresa.',{name:m.username}),'Retirar',
       ()=>{void run(()=>removeCompanyMember(id,m.username,token),'Pessoa retirada da empresa.');})}/>:null}
     {me?<Button compact secondary disabled={busy} title={t('Sair da empresa')}
      onPress={()=>confirm('Sair da empresa','Sais da empresa e deixas de gerir os recintos dela.','Sair',
       ()=>{void (async()=>{try{await removeCompanyMember(id,m.username,token);router.replace('/companies' as never);}catch(e){setError(companyError(e,t('Não foi possível sair da empresa.')));}})();})}/>:null}
    </View>
   </View>;})}
   {owner?<View style={[s.card,{gap:10}]}>
    <Text style={s.label}>{t('Adicionar pelo @utilizador da Jynlo')}</Text>
    <TextInput value={newMember} onChangeText={setNewMember} autoCapitalize="none" autoCorrect={false} maxLength={60} placeholder="@" placeholderTextColor="#7f9da2" style={s.input} accessibilityLabel={t('Adicionar pelo @utilizador da Jynlo')}/>
    <View style={s.chips}>{(['MANAGER','OWNER'] as CompanyRole[]).map(r=><Pressable key={r} onPress={()=>setNewRole(r)} style={[s.chip,newRole===r&&s.chipOn]} accessibilityRole="radio" accessibilityState={{selected:newRole===r}}>
     <Text style={[s.chipText,newRole===r&&s.chipTextOn]}>{t(r==='OWNER'?'Dono':'Gestor')}</Text></Pressable>)}</View>
    <Button title={t('Adicionar')} disabled={busy||!newMember.trim()} onPress={()=>{void run(async()=>{const c=await addCompanyMember(id,newMember,newRole,token);setNewMember('');return c;},'Pessoa adicionada à empresa.');}}/>
   </View>:null}
  </>:null}

  {tab==='details'&&form?<>
   <Text style={s.h2}>{t('Dados da empresa')}</Text>
   <Text style={view.verified?s.badgeOk:s.badgeWait}>{view.verified?t('Verificada pela Jynlo'):t('A página pública aparece depois de a Jynlo confirmar a empresa.')}</Text>
   {owner?<>
    <CompanyForm value={form} onChange={setForm} disabled={busy}/>
    <Text style={s.hint}>{t('Mudar o nome ou o NIF faz a empresa voltar a «Por verificar».')}</Text>
    <Button title={busy?t('A guardar…'):t('Guardar')} disabled={busy} onPress={()=>{void run(()=>updateCompany(id,form,token),'Dados guardados.');}}/>
   </>:<Text style={s.hint}>{t('Só os donos podem mudar os dados da empresa.')}</Text>}
   {view.verified?<Button secondary title={t('Ver página pública')} onPress={()=>router.push({pathname:'/companies/public/[id]',params:{id:String(view.id)}} as never)}/>:null}
  </>:null}

  {notice?<Message>{notice}</Message>:null}
  {error?<Message tone="error">{error}</Message>:null}
 </Page>;
}
