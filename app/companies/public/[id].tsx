import React,{useEffect,useState} from 'react';
import {Linking,Pressable,Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {t} from '../../../src/lib/i18n';
import {Button,Loader,Message,Page} from '../../../src/components/UI';
import {companyStyles as s} from '../../../src/components/CompanyForm';
import {COMPANY_KINDS,publicCompany,type PublicCompany} from '../../../src/lib/company-api';

/** Public page of a verified company, reached from its venues («Gerido por»). Same as the website's /empresas/:id. */
export default function PublicCompanyScreen(){
 const params=useLocalSearchParams<{id?:string}>();
 const router=useRouter();
 const [c,setC]=useState<PublicCompany|null>(null),[error,setError]=useState('');
 useEffect(()=>{let alive=true;publicCompany(Number(params.id)).then(v=>{if(alive)setC(v);}).catch(()=>{if(alive)setError(t('Esta empresa não está disponível.'));});return()=>{alive=false;};},[params.id]);
 if(!c)return <Page>{error?<Message tone="error">{error}</Message>:<Loader/>}</Page>;
 const kind=COMPANY_KINDS.find(k=>k.id===c.kind)?.label??'Empresa';
 const site=c.website&&/^https:\/\//i.test(c.website)?c.website:null;
 return <Page>
  <Text style={s.h1}>{c.name}</Text>
  <Text style={s.hint}>{t(kind)}{c.verified?' · ':''}{c.verified?<Text style={s.badgeOk}>✓ {t('Verificada pela Jynlo')}</Text>:null}</Text>
  {c.description?<Text style={s.hint}>{c.description}</Text>:null}
  {site?<Button secondary title={t('Site')+' ↗'} onPress={()=>{void Linking.openURL(site);}}/>:null}
  <Text style={s.h2}>{t('Recintos')}</Text>
  {!c.venues.length?<Text style={s.hint}>{t('Ainda sem recintos públicos.')}</Text>:null}
  {c.venues.map(v=><Pressable key={v.venueId} accessibilityRole="button" accessibilityLabel={t('Ver recinto')+' '+v.name} style={s.card}
   onPress={()=>router.push({pathname:'/venues/[id]',params:{id:String(v.venueId)}})}>
   <View style={s.row}><Text style={s.name}>{v.name}</Text><Text style={s.hint}>{v.city}</Text></View>
  </Pressable>)}
 </Page>;
}
