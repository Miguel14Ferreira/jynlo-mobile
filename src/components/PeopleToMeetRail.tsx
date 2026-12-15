import {tc} from '../lib/theme-mode';
import React,{useCallback,useRef,useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {useAuth} from '../lib/auth';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {changeFollow,dismissPeopleSuggestion,peopleSuggestions,suggestionReasonText,type PeopleSuggestion} from '../lib/social-relations-api';

/**
 * "Pessoas para conhecer" on the home feed, like the sidebar on the web:
 * up to 8 people with the reason, «Seguir +», × to dismiss and «Ver todos» for the full list.
 * Hidden when there are no suggestions, so the feed never shows an empty box.
 */
export function PeopleToMeetRail(){
 const auth=useAuth();
 const router=useRouter();
 const [people,setPeople]=useState<PeopleSuggestion[]>([]);
 const [busy,setBusy]=useState<string|null>(null);
 const [error,setError]=useState('');
 const generation=useRef(0);
 useFocusEffect(useCallback(()=>{
  const run=++generation.current;
  if(!auth.token){setPeople([]);return;}
  peopleSuggestions(auth.token).then(list=>{if(run===generation.current)setPeople(list.slice(0,8));})
   .catch(()=>{if(run===generation.current)setPeople([]);});
  return()=>{generation.current++;};
 },[auth.token]));
 if(!auth.token||people.length===0)return null;
 const open=(username:string)=>router.push({pathname:'/social/[username]',params:{username}});
 async function follow(s:PeopleSuggestion){
  if(s.requestSent||s.followed||busy)return;
  setBusy(s.username);setError('');
  try{
   const r=await changeFollow(s.username,true,auth.token);
   setPeople(list=>list.map(x=>x.username===s.username?(r?.followedByMe?{...x,followed:true}:{...x,requestSent:true}):x));
  }catch{setError(t('Não foi possível enviar o pedido a @{u}. Tenta novamente.',{u:s.username}));}
  finally{setBusy(null);}
 }
 async function dismiss(s:PeopleSuggestion){
  if(busy)return;
  const before=people;setError('');
  setPeople(list=>list.filter(x=>x.username!==s.username));
  try{await dismissPeopleSuggestion(s.username,auth.token);}
  catch{setPeople(before);setError(t('Não foi possível tirar a sugestão. Tenta novamente.'));}
 }
 return <View style={styles.box} testID="people-to-meet">
  <View style={styles.head}>
   <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Pessoas para conhecer')}</Text>
   <Pressable accessibilityRole="link" accessibilityLabel={t('Ver todas as sugestões de pessoas')} hitSlop={8}
    onPress={()=>router.push('/people')}><Text maxFontSizeMultiplier={1.3} style={styles.all}>{t('Ver todos')}</Text></Pressable>
  </View>
  {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
   {people.map(s=>{
    const pic=resolveJynloMedia(s.profilePicUrl),display=s.nickname||s.fullName||s.username;
    const done=!!(s.requestSent||s.followed);
    return <View key={s.username} style={styles.card}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Tirar a sugestão de @{u}',{u:s.username})} hitSlop={8}
      onPress={()=>{void dismiss(s);}} style={styles.dismiss}><Text maxFontSizeMultiplier={1.2} style={styles.dismissText}>×</Text></Pressable>
     <Pressable accessibilityRole="link" accessibilityLabel={t('Ver perfil de @{u}',{u:s.username})} onPress={()=>open(s.username)} style={styles.who}>
      {pic?<Image source={{uri:pic}} style={styles.avatar}/>:<View style={styles.avatar}><Text style={styles.initial}>{s.username.charAt(0).toUpperCase()}</Text></View>}
      <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.name}>{display}</Text>
      <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={styles.reason}>{suggestionReasonText(s,t)}</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={done?undefined:t('Seguir @{u}',{u:s.username})}
      disabled={done||busy===s.username} onPress={()=>{void follow(s);}} style={[styles.follow,done&&styles.followDone]}>
      <Text maxFontSizeMultiplier={1.3} style={[styles.followText,done&&styles.followDoneText]}>
       {s.followed?t('A seguir ✓'):s.requestSent?t('Pedido enviado ✓'):busy===s.username?t('A enviar…'):t('Seguir +')}</Text>
     </Pressable>
    </View>;
   })}
  </ScrollView>
 </View>;
}

const styles=StyleSheet.create({
 box:{marginTop:14,gap:10},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 title:{color:C.white,fontSize:16,fontWeight:'900'},
 all:{color:C.mint,fontWeight:'800'},
 error:{color:tc('#FFB8B8')},
 rail:{gap:10,paddingRight:6},
 card:{width:150,padding:12,paddingTop:14,borderRadius:18,borderWidth:1,borderColor:C.border,backgroundColor:tc('rgba(255,255,255,.04)'),alignItems:'center',gap:8},
 dismiss:{position:'absolute',top:4,right:8,zIndex:1},
 dismissText:{color:C.muted,fontSize:20,lineHeight:22},
 who:{alignItems:'center',gap:4,width:'100%'},
 avatar:{width:58,height:58,borderRadius:29,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(56,224,192,.18)')},
 initial:{color:C.white,fontSize:22,fontWeight:'900'},
 name:{color:C.white,fontWeight:'900',maxWidth:'100%'},
 reason:{color:C.muted,fontSize:12,textAlign:'center',minHeight:30},
 follow:{alignSelf:'stretch',minHeight:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:C.mint},
 followDone:{backgroundColor:'transparent',borderWidth:1,borderColor:C.border},
 followText:{color:tc('#07211C'),fontWeight:'900'},
 followDoneText:{color:C.muted},
});
