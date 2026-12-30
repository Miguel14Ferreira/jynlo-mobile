import React,{useCallback,useMemo,useRef,useState} from 'react';
import {t} from '../lib/i18n';
import {Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Glyph} from './Glyph';
import {useFocusEffect,useRouter} from 'expo-router';
import {Loader,Message,Page} from './UI';
import {MobileTheme} from '../lib/theme';
import {useAuth} from '../lib/auth';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {followingPeople,postLikers,type PeopleListKind,type SocialPerson} from '../lib/social-relations-api';

type Props={kind:PeopleListKind;username:string}|{postId:number};

const fold=(value:string|null|undefined)=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
/** People whose name, nickname or @username contain the search (accents and case ignored). */
export function filterPeople(people:SocialPerson[],query:string):SocialPerson[]{
 const q=fold(query).replace(/^@/,'');
 if(!q)return people;
 return people.filter(p=>[p.username,p.nickname,p.fullName].some(v=>fold(v).includes(q)));
}
const T=MobileTheme.colors;
export default function SocialPeopleList(props:Props){
 const auth=useAuth(),router=useRouter();
 const [people,setPeople]=useState<SocialPerson[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const generation=useRef(0);
 const [query,setQuery]=useState('');
 const shown=useMemo(()=>filterPeople(people,query),[people,query]);
 useFocusEffect(useCallback(()=>{
  const version=++generation.current;
  setPeople([]);setLoading(true);setError('');setQuery('');
  const task='postId' in props?postLikers(props.postId,auth.token):
    followingPeople(props.username,props.kind,auth.token);
  void task.then(result=>{if(version===generation.current)setPeople(result);})
   .catch(()=>{if(version===generation.current)setError(t('Não foi possível carregar esta lista. Tenta abrir novamente.'));})
   .finally(()=>{if(version===generation.current)setLoading(false);});
  return()=>{generation.current++;setPeople([]);};
 },[auth.token,'postId' in props?props.postId:props.username,'postId' in props?'likers':props.kind]));
 const title='postId' in props?t('Quem gostou'):props.kind==='followers'?'Seguidores':t('A seguir');
 return <Page>
  <Text style={styles.heading}>{title}</Text>
  <Text style={styles.sub}>{t('Perfis apresentados pela Jynlo. Os dados e a visibilidade dependem das permissões do servidor.')}</Text>
  {people.length>0?<View style={styles.searchRow}>
   <Glyph name="search-outline" size={18} color={T.muted}/>
   <TextInput style={styles.search} value={query} onChangeText={setQuery} placeholder={t('Pesquisar por nome ou @utilizador')}
    placeholderTextColor={T.muted} autoCapitalize="none" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing"
    accessibilityLabel={t('Pesquisar nesta lista')}/>
  </View>:null}
  {loading?<Loader/>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {!loading&&!error&&people.length===0?<Message>{t('Não existem pessoas para mostrar nesta lista.')}</Message>:null}
  {people.length>0&&shown.length===0?<Message>{t('Ninguém nesta lista corresponde a «{q}».',{q:query.trim()})}</Message>:null}
  {shown.map(person=>{
   const uri=resolveJynloMedia(person.profilePicUrl);
   const name=person.nickname?.trim()||person.fullName?.trim()||person.username;
   return <Pressable key={person.username} style={styles.person} accessibilityRole="button" accessibilityLabel={t('Abrir perfil de {a}',{a:person.username})} onPress={()=>router.push({pathname:'/social/[username]',params:{username:person.username}})}>
    <View style={styles.avatar}>{uri?<Image style={styles.photo} source={{uri}}/>:<Text style={styles.initial}>{person.username.charAt(0).toUpperCase()}</Text>}</View>
    <View style={styles.identity}><Text style={styles.name} numberOfLines={1}>{name}</Text><Text style={styles.handle} numberOfLines={1}>@{person.username}</Text></View>
   </Pressable>;
  })}
 </Page>;
}
const styles=StyleSheet.create({
 heading:{fontSize:25,color:T.text,fontWeight:'900'},sub:{fontSize:12,lineHeight:19,color:T.muted},
 person:{flexDirection:'row',alignItems:'center',gap:12,minHeight:76,padding:12,backgroundColor:T.surface,borderRadius:MobileTheme.radius.lg},
 avatar:{width:49,height:49,borderRadius:25,overflow:'hidden',backgroundColor:T.raised,alignItems:'center',justifyContent:'center'},
 photo:{width:'100%',height:'100%'},initial:{fontSize:19,color:T.accent,fontWeight:'900'},
 searchRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:46,paddingHorizontal:12,backgroundColor:T.surface,borderRadius:MobileTheme.radius.lg,borderWidth:1,borderColor:T.border},
 search:{flex:1,color:T.text,fontSize:15,paddingVertical:10},
 identity:{flex:1,gap:4},name:{fontSize:15,color:T.text,fontWeight:'900'},handle:{fontSize:12,color:T.muted}
});
