import {tc} from '../lib/theme-mode';
import React,{useEffect,useMemo,useState} from 'react';
import {t} from '../lib/i18n';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import type {StyleProp,TextStyle} from 'react-native';
import {useRouter} from 'expo-router';
import {searchStoryMentionProfiles,type StoryFriend} from '../lib/social-relations-api';
import {mentionTerm,insertMention,splitMentions} from '../lib/chat-mentions.cjs';
import {C} from '../lib/theme';
import {linkParts} from '../lib/chat-links.cjs';

/** Safe, pressable text links for @handles in ordinary chat and feed bodies. */
export function ChatMentionText({body,style}:{body:string;style?:StyleProp<TextStyle>}){
 const router=useRouter();
 const pieces=useMemo(()=>splitMentions(body),[body]);
 return <Text style={style}>
  {pieces.map((piece,i)=>piece.username
    ?<Text key={i} accessibilityRole="link"
      accessibilityLabel={t('Abrir perfil de @{v}',{v:piece.username})} style={styles.mention}
      onPress={()=>router.push({pathname:'/social/[username]',params:{username:piece.username!}})}>{piece.text}</Text>
    :<Text key={i}>{linkParts(piece.text).map((part,j)=>part.url
      ?<Text key={j} accessibilityRole="link" style={styles.link}
        onPress={()=>{
         // Jynlo links open inside the app; other sites open in the browser.
         if(part.internalPath&&part.internalPath!=='/')router.push(part.internalPath as never);
         else void Linking.openURL(part.url!).catch(()=>{});
        }}>{part.text}</Text>
      :<Text key={j}>{part.text}</Text>)}</Text>)}
 </Text>;
}

/** Same suggestion UI for community and permanent-team chats.
 * It offers discoverable public profiles, not only existing group members. */
export function ChatMentionSuggestions({draft,token,onChange,disabled=false,everyone=false}:{
 draft:string;token:string|null;onChange:(text:string)=>void;disabled?:boolean;
 /** Game organiser: also offer «@todos» (every player is alerted, even with the chat muted). */
 everyone?:boolean;
}){
 const term=mentionTerm(draft);
 const offerEveryone=everyone&&!!term&&'todos'.startsWith(term.toLowerCase());
 const [options,setOptions]=useState<StoryFriend[]>([]);
 const [loading,setLoading]=useState(false);
 useEffect(()=>{
  let active=true;
  setOptions([]);
  setLoading(Boolean(term&&token&&!disabled));
  if(!term||!token||disabled){setLoading(false);return()=>{active=false;};}
  const timeout=setTimeout(()=>{
   void searchStoryMentionProfiles(term,token).then(people=>{
    if(active)setOptions(people.filter(p=>p.username.toLowerCase().includes(term.toLowerCase())).slice(0,5));
   }).catch(()=>{if(active)setOptions([]);})
    .finally(()=>{if(active)setLoading(false);});
  },250);
  return()=>{active=false;clearTimeout(timeout);};
 },[term,token,disabled]);
 if(!term||disabled||(!loading&&!options.length&&!offerEveryone))return null;
 return <View style={styles.box} accessibilityLabel={t('Sugestões de utilizadores a identificar')}>
  {offerEveryone?<Pressable testID="mention-everyone" accessibilityRole="button" accessibilityLabel={t('Avisar todos os jogadores')}
   onPress={()=>onChange(insertMention(draft,'todos'))} style={styles.choice}>
    <Text style={styles.handle}>@todos</Text>
    <Text numberOfLines={1} style={styles.name}>{t('Avisar todos os jogadores')}</Text>
   </Pressable>:null}
  {loading?<Text style={styles.loading}>{t('A procurar perfis…')}</Text>:null}
  {options.map(person=><Pressable key={person.username} accessibilityRole="button"
   accessibilityLabel={t('Identificar @{v}',{v:person.username})}
   onPress={()=>onChange(insertMention(draft,person.username))} style={styles.choice}>
    <Text style={styles.handle}>@{person.username}</Text>
    <Text numberOfLines={1} style={styles.name}>{person.fullName||person.nickname||''}</Text>
   </Pressable>)}
 </View>;
}
const styles=StyleSheet.create({
 link:{color:tc('#8FF5FF'),textDecorationLine:'underline'},
 mention:{color:C.mint,fontWeight:'800',textDecorationLine:'underline'},
 box:{borderRadius:13,backgroundColor:tc('#092F3C'),
  padding:7,gap:2,maxHeight:245},
 loading:{color:C.muted,fontSize:12,padding:8},
 choice:{flexDirection:'row',alignItems:'center',gap:10,minHeight:44,
  paddingVertical:9,paddingHorizontal:12,borderRadius:9,backgroundColor:tc('#124651')},
 handle:{color:C.mint,fontWeight:'800',fontSize:14},
 name:{color:C.white,fontSize:12,flexShrink:1}
});
