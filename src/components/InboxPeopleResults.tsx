import React,{useEffect,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {MobileTheme} from '../lib/theme';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {rankPeople,searchPeople,type PersonResult} from '../lib/social-relations-api';

const T=MobileTheme.colors;

/**
 * "Mais contas" under the Messages search: other Jynlo people matching the search, so a chat can start without
 * opening their profile. The request screen opens the chat for friends and sends a message request to anyone else.
 */
export function InboxPeopleResults({term,token,me,exclude}:{term:string;token:string|null;me:string;exclude:string[]}){
 const router=useRouter();
 const [people,setPeople]=useState<PersonResult[]>([]);
 const [loading,setLoading]=useState(false);
 const [broken,setBroken]=useState<Record<string,boolean>>({});
 const q=term.trim();
 const excludeKey=exclude.join('|');
 useEffect(()=>{
  if(q.length<2||!token){setPeople([]);setLoading(false);return;}
  let live=true;setLoading(true);
  const timer=setTimeout(()=>{
   searchPeople(q,token).then(list=>{if(live)setPeople(rankPeople(list,q,exclude,me).slice(0,8));})
    .catch(()=>{if(live)setPeople([]);}).finally(()=>{if(live)setLoading(false);});
  },300);
  return()=>{live=false;clearTimeout(timer);};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[q,token,me,excludeKey]);
 if(q.length<2)return null;
 return <View style={styles.wrap}>
  <Text style={styles.title}>{t('Mais contas')}</Text>
  {loading&&!people.length?<Text style={styles.muted}>{t('A procurar…')}</Text>:null}
  {!loading&&!people.length?<Text style={styles.muted}>{t('Ninguém na Jynlo com esse nome.')}</Text>:null}
  {people.map(p=>{
   const photo=resolveJynloMedia(p.profilePicUrl);
   const sports=(p.favoriteSports||'').split(/[;,]/).map(s=>s.trim()).filter(Boolean).slice(0,2).join(', ');
   const context=[p.location,sports].filter(Boolean).join(' · ');
   return <Pressable key={p.username} accessibilityRole="button" accessibilityLabel={t('Enviar mensagem a {u}',{u:p.fullName||p.username})}
    onPress={()=>router.push({pathname:'/messages/request/[peer]',params:{peer:p.username}})}
    style={({pressed})=>[styles.row,pressed&&styles.pressed]}>
    <View style={styles.avatar}>
     {photo&&!broken[p.username]?<Image source={{uri:photo}} style={styles.photo} onError={()=>setBroken(b=>({...b,[p.username]:true}))}/>
      :<Text style={styles.initial}>{(p.fullName||p.username).charAt(0).toUpperCase()}</Text>}
    </View>
    <View style={styles.body}>
     <Text style={styles.name} numberOfLines={1}>{p.fullName||p.username}</Text>
     <Text style={styles.muted} numberOfLines={1}>@{p.username}</Text>
     {context?<Text style={styles.context} numberOfLines={1}>{context}</Text>:null}
    </View>
   </Pressable>;})}
 </View>;
}

const styles=StyleSheet.create({
 wrap:{gap:4},
 title:{color:T.text,fontWeight:'800',fontSize:16,marginTop:6,marginBottom:2},
 row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:60,paddingVertical:6,paddingHorizontal:4,borderRadius:14},
 pressed:{backgroundColor:T.surface},
 avatar:{width:48,height:48,borderRadius:24,backgroundColor:T.surface,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 photo:{width:48,height:48},
 initial:{color:T.accent,fontWeight:'800',fontSize:18},
 body:{flex:1,minWidth:0},
 name:{color:T.text,fontWeight:'700',fontSize:15},
 muted:{color:T.muted,fontSize:13},
 context:{color:T.muted,fontSize:12,opacity:.85},
});
