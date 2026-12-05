import {tc} from '../lib/theme-mode';
import React,{useEffect,useRef,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {searchPeople,type PersonResult} from '../lib/social-relations-api';
import {resolveJynloMedia} from '../lib/social-feed-api';

/** Type a name or @username: matching accounts appear as you write (photo, name, @username), like on the website. */
export function PersonPicker({token,exclude=[],actionLabel,busy,onPick,placeholder}:{token:string|null;exclude?:string[];actionLabel:string;busy?:boolean;onPick:(username:string)=>void;placeholder?:string}){
 const [query,setQuery]=useState(''),[results,setResults]=useState<PersonResult[]>([]),[searching,setSearching]=useState(false);
 const version=useRef(0);
 useEffect(()=>{
  const term=query.trim();const v=++version.current;
  if(term.replace(/^@/,'').length<2){setResults([]);setSearching(false);return;}
  setSearching(true);
  const timer=setTimeout(()=>{searchPeople(term,token).then(list=>{if(v===version.current)setResults(list);})
   .catch(()=>{if(v===version.current)setResults([]);}).finally(()=>{if(v===version.current)setSearching(false);});},300);
  return()=>clearTimeout(timer);
 },[query,token]);
 const skip=new Set(exclude.map(u=>u.toLowerCase()));
 const shown=results.filter(p=>!skip.has(p.username.toLowerCase())).slice(0,8);
 return <View style={styles.box}>
  <TextInput style={styles.input} value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false}
   placeholder={placeholder||t('Nome ou @utilizador')} placeholderTextColor={C.muted} accessibilityLabel={placeholder||t('Nome ou @utilizador')}/>
  {query.trim().replace(/^@/,'').length===1?<Text style={styles.hint}>{t('Escreve pelo menos 2 letras.')}</Text>:null}
  {searching&&!shown.length?<Text style={styles.hint}>{t('A procurar…')}</Text>:null}
  {!searching&&query.trim().replace(/^@/,'').length>=2&&!shown.length?<Text style={styles.hint}>{t('Ninguém encontrado com esse nome.')}</Text>:null}
  {shown.map(p=>{const photo=p.profilePicUrl?resolveJynloMedia(p.profilePicUrl):null;
   return <View key={p.username} style={styles.row}>
    <View style={styles.avatar}>{photo?<Image source={{uri:photo}} style={styles.avatarImage}/>:<Text style={styles.avatarText}>{(p.fullName||p.username).charAt(0).toUpperCase()}</Text>}</View>
    <View style={{flex:1,minWidth:0}}>
     <Text style={styles.name} numberOfLines={1}>{p.fullName||p.username}</Text>
     <Text style={styles.handle} numberOfLines={1}>@{p.username}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={actionLabel+' @'+p.username} disabled={busy}
     onPress={()=>{onPick(p.username);setQuery('');setResults([]);}} style={[styles.action,busy&&{opacity:.5}]}>
     <Text style={styles.actionText}>{actionLabel}</Text></Pressable>
   </View>;})}
 </View>;
}
const styles=StyleSheet.create({
 box:{gap:8},
 input:{minHeight:48,color:C.white,paddingHorizontal:14,borderWidth:1,borderColor:C.border,borderRadius:12,backgroundColor:C.surface},
 hint:{color:C.muted,fontSize:12},
 row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:6},
 avatar:{width:40,height:40,borderRadius:20,backgroundColor:tc('#123D3B'),alignItems:'center',justifyContent:'center',overflow:'hidden'},
 avatarImage:{width:40,height:40},avatarText:{color:C.mint,fontWeight:'900'},
 name:{color:C.white,fontWeight:'800',fontSize:14},handle:{color:C.muted,fontSize:12},
 action:{paddingHorizontal:14,minHeight:38,borderRadius:19,backgroundColor:C.mint,justifyContent:'center'},
 actionText:{color:C.background,fontWeight:'900',fontSize:13},
});
