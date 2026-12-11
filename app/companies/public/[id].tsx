import React,{useCallback,useState} from 'react';
import {Alert,Image,Linking,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {currentLocale,t} from '../../../src/lib/i18n';
import {useAuth} from '../../../src/lib/auth';
import {Button,Loader,Message,Page} from '../../../src/components/UI';
import {companyStyles as s} from '../../../src/components/CompanyForm';
import {resolveJynloMedia} from '../../../src/lib/social-feed-api';
import {COMPANY_KINDS,companyError,companyProfile,deleteCompanyPost,followCompany,publishCompanyPost,unfollowCompany,
 type CompanyPost,type CompanyProfile} from '../../../src/lib/company-api';

type Tab='venues'|'posts'|'members';
const TABS:{id:Tab;label:string}[]=[{id:'venues',label:'Recintos'},{id:'posts',label:'Publicações'},{id:'members',label:'Membros'}];
const initials=(name:string)=>(name||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]!.toUpperCase()).join('');
const when=(iso:string)=>{try{return new Intl.DateTimeFormat(currentLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};
export const followLabel=(r:string)=>r==='FOLLOWING'?'A seguir ✓':r==='REQUESTED'?'Pedido enviado ✓':'Seguir +';

/** The company profile: a normal profile, company version (venues, posts, members, followers). Same as the website's /empresas/:id. */
export default function PublicCompanyScreen(){
 const params=useLocalSearchParams<{id?:string}>();
 const router=useRouter();
 const auth=useAuth();
 const [c,setC]=useState<CompanyProfile|null>(null),[error,setError]=useState(''),[actionError,setActionError]=useState('');
 const [tab,setTab]=useState<Tab>('venues');
 const [busy,setBusy]=useState(false),[draft,setDraft]=useState('');
 const load=useCallback(()=>{
  let alive=true;
  companyProfile(String(params.id||''),auth.token).then(v=>{if(alive){setC(v);setError('');}})
   .catch(()=>{if(alive)setError(t('Esta empresa não existe ou ainda não foi verificada.'));});
  return()=>{alive=false;};
 },[params.id,auth.token]);
 useFocusEffect(load);

 async function toggleFollow(){
  if(!c||busy)return;
  if(!auth.token){router.push('/login');return;}
  setBusy(true);setActionError('');
  try{
   const was=c.relation;
   const r=was==='NONE'?await followCompany(c.id,auth.token):await unfollowCompany(c.id,auth.token);
   setC({...c,relation:r.relation,followers:c.followers+(r.relation==='FOLLOWING'?1:0)-(was==='FOLLOWING'?1:0)});
   if(r.relation==='FOLLOWING'&&c.locked)load();
  }catch(e){setActionError(companyError(e,t('Não foi possível guardar. Tenta outra vez.')));}
  finally{setBusy(false);}
 }
 async function publish(){
  const body=draft.trim();
  if(!c||!body||busy||!auth.token)return;
  setBusy(true);setActionError('');
  try{const p=await publishCompanyPost(c.id,body,auth.token);setDraft('');setC({...c,posts:[p,...(c.posts||[])]});}
  catch(e){setActionError(companyError(e,t('Não foi possível publicar.')));}
  finally{setBusy(false);}
 }
 function removePost(p:CompanyPost){
  if(!c||!auth.token)return;
  const token=auth.token;
  Alert.alert(t('Apagar publicação'),t('Apagar esta publicação da empresa?'),[{text:t('Cancelar'),style:'cancel'},{text:t('Apagar'),style:'destructive',onPress:()=>{
   void deleteCompanyPost(c.id,p.id,token).then(()=>setC(cur=>cur?{...cur,posts:(cur.posts||[]).filter(x=>x.id!==p.id)}:cur))
    .catch(e=>setActionError(companyError(e,t('Não foi possível apagar.'))));}}]);
 }

 if(!c)return <Page>{error?<Message tone="error">{error}</Message>:<Loader/>}</Page>;
 const kind=COMPANY_KINDS.find(k=>k.id===c.kind)?.label??'Empresa';
 const site=c.website&&/^https?:\/\//i.test(c.website)?c.website:null;
 const logo=resolveJynloMedia(c.logoUrl),cover=resolveJynloMedia(c.coverUrl);
 return <Page>
  <View style={st.cover}>{cover?<Image source={{uri:cover}} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors/>:null}</View>
  <View style={st.idRow}>
   <View style={st.logo}>{logo?<Image source={{uri:logo}} style={st.logoImg} accessibilityLabel={t('Logótipo de {name}',{name:c.name})}/>:<Text style={st.logoText}>{initials(c.name)}</Text>}</View>
  </View>
  <View style={{gap:2,paddingHorizontal:8}}>
    <Text style={s.label}>{t(kind)}</Text>
    <Text style={s.h1}>{c.name}</Text>
    <Text style={c.verified?s.badgeOk:s.badgeWait}>{c.handle?'@'+c.handle+' · ':''}{c.verified?'✓ '+t('Verificada'):t('Por verificar')}</Text>
  </View>
  <Text style={s.hint}>{c.venues.length} {t(c.venues.length===1?'recinto':'recintos')} · {c.memberCount} {t(c.memberCount===1?'membro':'membros')} · {c.followers} {t(c.followers===1?'seguidor':'seguidores')}{c.visibility==='PRIVATE'?' · 🔒 '+t('Privada'):''}</Text>
  {c.canManage
   ?<Button secondary title={t('Gerir empresa')} onPress={()=>router.push({pathname:'/companies/[id]',params:{id:String(c.id)}} as never)}/>
   :<Button secondary={c.relation!=='NONE'} disabled={busy} title={t(followLabel(c.relation))} onPress={()=>{void toggleFollow();}}/>}
  {c.description?<Text style={s.hint}>{c.description}</Text>:null}
  <View style={s.chips}>
   {site?<Button compact secondary title={t('Site')+' ↗'} onPress={()=>{void Linking.openURL(site);}}/>:null}
   {c.contactPhone?<Button compact secondary title={c.contactPhone} onPress={()=>{void Linking.openURL('tel:'+c.contactPhone!.replace(/\s/g,''));}}/>:null}
   {c.contactEmail?<Button compact secondary title={c.contactEmail} onPress={()=>{void Linking.openURL('mailto:'+c.contactEmail);}}/>:null}
  </View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel={t('Secções do perfil da empresa')} contentContainerStyle={s.chips}>
   {TABS.map(x=><Pressable key={x.id} accessibilityRole="tab" accessibilityState={{selected:tab===x.id}} onPress={()=>setTab(x.id)} style={[s.chip,tab===x.id&&s.chipOn]}>
    <Text style={[s.chipText,tab===x.id&&s.chipTextOn]}>{t(x.label)}</Text></Pressable>)}
  </ScrollView>

  {tab==='venues'?<>
   {!c.venues.length?<Text style={s.hint}>{t('Ainda sem recintos públicos.')}</Text>:null}
   {c.venues.map(v=><Pressable key={v.venueId} accessibilityRole="button" accessibilityLabel={t('Ver recinto')+' '+v.name} style={s.card}
    onPress={()=>router.push({pathname:'/venues/[id]',params:{id:String(v.venueId)}})}>
    <View style={s.row}><Text style={s.name}>{v.name}</Text><Text style={s.hint}>{v.city}</Text></View>
    {v.sports?<Text style={s.hint}>{v.sports}</Text>:null}
   </Pressable>)}
  </>:c.locked?<View style={s.card}>
   <Text style={s.name}>🔒 {t('Esta empresa é privada')}</Text>
   <Text style={s.hint}>{t('Segue-a para veres as publicações e a equipa. Os recintos estão sempre visíveis.')}</Text>
  </View>:null}

  {tab==='posts'&&!c.locked?<>
   {c.canManage?<View style={[s.card,{gap:10}]}>
    <Text style={s.label}>{t('Publicar como {name}',{name:c.name})}</Text>
    <TextInput value={draft} onChangeText={setDraft} multiline maxLength={2000} placeholder={t('Novidades, torneios, horários…')} placeholderTextColor="#7f9da2"
     style={[s.input,s.multiline]} accessibilityLabel={t('Publicar como {name}',{name:c.name})}/>
    <Button title={t('Publicar')} disabled={busy||!draft.trim()} onPress={()=>{void publish();}}/>
   </View>:null}
   {!(c.posts||[]).length?<Text style={s.hint}>{t('Ainda sem publicações.')}</Text>:null}
   {(c.posts||[]).map(p=><View key={p.id} style={s.card}>
    <View style={s.row}><Text style={s.name}>{c.name}</Text><Text style={s.hint}>{when(p.createdAt)}</Text></View>
    <Text style={st.body}>{p.body}</Text>
    {p.canDelete?<Button compact secondary title={t('Apagar')} onPress={()=>removePost(p)}/>:null}
   </View>)}
  </>:null}

  {tab==='members'&&!c.locked?(c.members||[]).map(m=><Pressable key={m.username} accessibilityRole="button" style={s.card}
   onPress={()=>router.push({pathname:'/social/[username]',params:{username:m.username}} as never)}>
   <View style={s.row}><Text style={s.name}>{m.displayName} <Text style={s.hint}>@{m.username}</Text></Text><Text style={s.hint}>{t(m.role==='OWNER'?'Dono':'Gestor')}</Text></View>
  </Pressable>):null}
  {actionError?<Message tone="error">{actionError}</Message>:null}
 </Page>;
}

const st=StyleSheet.create({
 cover:{height:130,borderRadius:18,overflow:'hidden',backgroundColor:'#0f5c58',borderWidth:1,borderColor:'rgba(90,206,189,0.25)'},
 idRow:{flexDirection:'row',alignItems:'flex-end',gap:12,marginTop:-44,paddingHorizontal:8},
 logo:{width:80,height:80,borderRadius:20,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:'#06303b',borderWidth:3,borderColor:'#04161e'},
 logoImg:{width:'100%',height:'100%'},
 logoText:{color:'#7ae5c5',fontSize:26,fontWeight:'900'},
 body:{color:'#d8f3f1',fontSize:15,lineHeight:21},
});
