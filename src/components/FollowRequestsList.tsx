import {tc} from '../lib/theme-mode';
import React,{useCallback,useState} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {decideFollowRequest,pendingFollowRequests,type PendingFollowRequest} from '../lib/profile-privacy-api';
import {resolveJynloMedia} from '../lib/social-feed-api';

/** «Pedidos para seguir»: people asking to follow a private profile, accepted or declined in one tap. */
export default function FollowRequestsList({token}:{token:string|null}){
 const router=useRouter();
 const [items,setItems]=useState<PendingFollowRequest[]>([]),[busy,setBusy]=useState<number|null>(null),[error,setError]=useState('');
 useFocusEffect(useCallback(()=>{
  if(!token)return;let live=true;
  pendingFollowRequests(token).then(list=>{if(live)setItems(list);}).catch(()=>{});
  return()=>{live=false;};
 },[token]));
 if(!token||!items.length)return null;
 const decide=(id:number,accept:boolean)=>{
  if(busy!==null)return;setBusy(id);setError('');
  decideFollowRequest(token,id,accept).then(()=>setItems(list=>list.filter(r=>r.id!==id)))
   .catch(e=>setError(e instanceof Error?e.message:t('Não foi possível responder ao pedido.')))
   .finally(()=>setBusy(null));
 };
 return <View style={styles.wrap}>
  <Text style={styles.title}>{t('Pedidos para seguir')} <Text style={styles.count}>{items.length}</Text></Text>
  {error?<Text style={styles.error}>{error}</Text>:null}
  {items.map(r=>{const photo=r.avatarUrl?resolveJynloMedia(r.avatarUrl):null;
   return <View key={r.id} style={styles.row}>
    <Pressable accessibilityRole="link" accessibilityLabel={t('Ver perfil de @{u}',{u:r.username})} style={styles.who}
     onPress={()=>router.push({pathname:'/social/[username]',params:{username:r.username}})}>
     <View style={styles.avatar}>{photo?<Image source={{uri:photo}} style={styles.avatar}/>:<Text style={styles.initial}>{(r.name||r.username).charAt(0).toUpperCase()}</Text>}</View>
     <View style={{flex:1}}><Text style={styles.name} numberOfLines={1}>{r.name||r.username}</Text><Text style={styles.user} numberOfLines={1}>@{r.username}</Text></View>
    </Pressable>
    {busy===r.id?<ActivityIndicator color={C.mint}/>:<>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Recusar pedido de @{u}',{u:r.username})} onPress={()=>decide(r.id,false)} style={styles.no}>
      <Text style={styles.noText}>{t('Recusar')}</Text></Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Aceitar pedido de @{u}',{u:r.username})} onPress={()=>decide(r.id,true)} style={styles.yes}>
      <Text style={styles.yesText}>{t('Aceitar')}</Text></Pressable>
    </>}
   </View>;})}
 </View>;
}
const styles=StyleSheet.create({
 wrap:{gap:10,padding:14,borderRadius:18,backgroundColor:C.surface},
 title:{color:C.white,fontSize:17,fontWeight:'800'},count:{color:tc('#FFB547')},
 error:{color:tc('#FF8A80'),fontSize:14},
 row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:56},
 who:{flex:1,flexDirection:'row',alignItems:'center',gap:10},
 avatar:{width:44,height:44,borderRadius:22,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 initial:{color:C.white,fontSize:17,fontWeight:'800'},
 name:{color:C.white,fontSize:16,fontWeight:'700'},user:{color:C.muted,fontSize:13},
 no:{minHeight:38,paddingHorizontal:12,borderRadius:19,backgroundColor:C.surface2,justifyContent:'center'},noText:{color:C.white,fontWeight:'700',fontSize:14},
 yes:{minHeight:38,paddingHorizontal:14,borderRadius:19,backgroundColor:C.mint,justifyContent:'center'},yesText:{color:tc('#06231F'),fontWeight:'800',fontSize:14},
});
