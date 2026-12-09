import React,{useEffect,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';
import {readSharedPostId,resolveJynloMedia,socialPostById} from '../lib/social-feed-api';
import type {FeedItem} from '../lib/types';

/** A shared post in a chat, like on Instagram (same as the website): photo, author, start of the text; tap opens it. */
export function ChatPostCard({text,token}:{text:string|null|undefined;token:string|null}){
 const id=readSharedPostId(text);
 const [post,setPost]=useState<FeedItem|null>(null);
 const [gone,setGone]=useState(false);
 useEffect(()=>{
  let alive=true;setPost(null);setGone(false);
  if(!id||!token)return;
  socialPostById(id,token).then(p=>{if(alive)setPost(p);}).catch(()=>{if(alive)setGone(true);});
  return()=>{alive=false;};
 },[id,token]);
 if(!id)return null;
 if(gone)return <Text style={styles.gone}>{t('Esta publicação já não está disponível.')}</Text>;
 if(!post)return null;
 const name=post.authorDisplayName||('@'+post.authorUsername);
 // Private-media routes need the protected viewers; never let a plain Image fetch them.
 const image=post.imageUrl&&!post.imageUrl.includes('/api/profile-media/')?resolveJynloMedia(post.imageUrl):null;
 return <Pressable accessibilityRole="link" accessibilityLabel={t('Abrir a publicação de {name}',{name})}
  onPress={()=>router.push({pathname:'/posts/[postId]',params:{postId:String(id)}})} style={({pressed})=>[styles.card,pressed&&{opacity:.8}]}>
  {image?<Image source={{uri:image}} style={styles.image}/>:null}
  <View style={styles.body}>
   <Text style={styles.name} numberOfLines={1}>{name}</Text>
   {post.content?<Text style={styles.text} numberOfLines={2}>{post.content}</Text>:null}
   <Text style={styles.open}>{t('Ver publicação')} ›</Text>
  </View>
 </Pressable>;
}

const styles=StyleSheet.create({
 card:{flexDirection:'row',gap:10,marginTop:6,padding:8,borderRadius:12,borderWidth:1,borderColor:tc('#437a75'),backgroundColor:tc('#123b44'),maxWidth:300},
 image:{width:64,height:64,borderRadius:8,backgroundColor:C.background},
 body:{flex:1,minWidth:0,gap:2,justifyContent:'center'},
 name:{color:C.white,fontWeight:'800',fontSize:14},
 text:{color:C.muted,fontSize:13},
 open:{color:tc('#81f2c6'),fontWeight:'800',fontSize:13},
 gone:{color:C.muted,fontStyle:'italic',fontSize:13,marginTop:4}
});
