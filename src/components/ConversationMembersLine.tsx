import {tc} from '../lib/theme-mode';
import React,{useCallback,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {conversationMembers,membersLine,type ConversationMember,type GroupCallKind} from '../lib/direct-call-api';

/** The members line under a group chat's name; tapping it opens the full list. */
export function ConversationMembersLine({kind,id,token,me,style,onPress}:{kind:GroupCallKind;id:string|number;token:string|null;me:string;style?:object;
 /** Opens the group's «Detalhes» instead of the small members sheet. */
 onPress?:()=>void}){
 const router=useRouter();
 const [data,setData]=useState<{total:number;members:ConversationMember[]}|null>(null);
 const [open,setOpen]=useState(false);
 // Reloaded each time the chat comes back into view: people join and leave the game meanwhile.
 useFocusEffect(useCallback(()=>{
  if(!token)return;
  let live=true;
  conversationMembers(kind,String(id),token).then(r=>{if(live)setData(r);}).catch(()=>{if(live)setData(null);});
  return()=>{live=false;};
 },[kind,id,token]));
 const line=data?membersLine(data.total,data.members,me,t):'';
 if(!line)return null;
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={onPress?t('Detalhes do grupo'):t('Ver membros')} onPress={()=>{if(onPress)onPress();else setOpen(true);}}>
   <Text style={[styles.line,style]} numberOfLines={1}>{line}</Text>
  </Pressable>
  <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
   <Pressable style={styles.backdrop} onPress={()=>setOpen(false)}>
    <Pressable style={styles.sheet} onPress={()=>{}}>
     <Text style={styles.title}>{t('Membros')} · {data?.total}</Text>
     <ScrollView style={{maxHeight:420}}>
      {data?.members.map((m,i)=>{
       const photo=m.username?resolveJynloMedia(m.profilePicUrl):null;
       return <Pressable key={i} disabled={!m.username} accessibilityRole={m.username?'button':undefined}
        onPress={()=>{setOpen(false);if(m.username)router.push({pathname:'/social/[username]',params:{username:m.username}});}} style={styles.row}>
        <View style={styles.avatar}>{photo?<Image source={{uri:photo}} style={styles.avatar}/>:<Text style={styles.initial}>{(m.fullName||m.username||'?').charAt(0).toUpperCase()}</Text>}</View>
        <View style={{flex:1,minWidth:0}}>
         <Text style={styles.name} numberOfLines={1}>{m.fullName||m.username}</Text>
         <Text style={styles.sub} numberOfLines={1}>{m.username?'@'+m.username:t('Sem conta')}</Text>
        </View>
       </Pressable>;})}
     </ScrollView>
    </Pressable>
   </Pressable>
  </Modal>
 </>;
}
const styles=StyleSheet.create({
 line:{fontSize:11,color:C.muted},
 backdrop:{flex:1,backgroundColor:tc('rgba(0,0,0,.55)'),justifyContent:'center',padding:24},
 sheet:{backgroundColor:C.surface,borderRadius:16,padding:14,gap:8},
 title:{color:C.white,fontWeight:'900',fontSize:16,marginBottom:4},
 row:{flexDirection:'row',alignItems:'center',gap:10,minHeight:50},
 avatar:{width:38,height:38,borderRadius:19,backgroundColor:C.surface3,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 initial:{color:C.mint,fontWeight:'800'},
 name:{color:C.white,fontWeight:'700'},
 sub:{color:C.muted,fontSize:12},
});
