import React,{useCallback,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {currentLocale,t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {followingCompanyPosts,type CompanyPost} from '../lib/company-api';
import {resolveJynloMedia} from '../lib/social-feed-api';

const when=(iso:string)=>{try{return new Intl.DateTimeFormat(currentLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};

/** «Novidades das empresas que segues»: latest posts of followed companies, top of the feed. Same as the web. */
export function CompanyPostsCard(){
 const auth=useAuth();
 const router=useRouter();
 const [posts,setPosts]=useState<CompanyPost[]>([]);
 const [limit,setLimit]=useState(3);
 useFocusEffect(useCallback(()=>{
  let alive=true;
  followingCompanyPosts(auth.token).then(list=>{if(alive)setPosts(list??[]);}).catch(()=>{});
  return()=>{alive=false;};
 },[auth.token]));
 if(!posts.length)return null;
 return <View style={styles.card} accessibilityLabel={t('Novidades das empresas que segues')}>
  <Text style={styles.title}>🏢 {t('Novidades das empresas que segues')}</Text>
  {posts.slice(0,limit).map(p=>{const logo=resolveJynloMedia(p.companyLogoUrl);return <View key={p.id} style={styles.post}>
   <Pressable accessibilityRole="link" style={styles.who} onPress={()=>router.push({pathname:'/companies/public/[id]',params:{id:p.companyHandle||String(p.companyId)}} as never)}>
    <View style={styles.logo}>{logo?<Image source={{uri:logo}} style={styles.logoImg}/>:<Text style={styles.logoText}>{(p.companyName||'?').charAt(0).toUpperCase()}</Text>}</View>
    <Text style={styles.name}>{p.companyName} <Text style={styles.muted}>· {when(p.createdAt)}</Text></Text>
   </Pressable>
   <Text style={styles.body}>{p.body}</Text>
  </View>;})}
  {posts.length>limit?<Pressable accessibilityRole="button" onPress={()=>setLimit(posts.length)}><Text style={styles.more}>{t('Ver mais')}</Text></Pressable>:null}
 </View>;
}

const styles=StyleSheet.create({
 card:{marginHorizontal:16,marginTop:10,padding:14,borderRadius:16,borderWidth:1,borderColor:'rgba(90,206,189,0.35)',backgroundColor:'rgba(4,40,48,0.45)',gap:10},
 title:{color:'#7ae5c5',fontWeight:'800',fontSize:15},
 post:{gap:6,paddingTop:10,borderTopWidth:1,borderTopColor:'rgba(90,206,189,0.15)'},
 who:{flexDirection:'row',alignItems:'center',gap:8},
 logo:{width:28,height:28,borderRadius:8,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:'#06303b'},
 logoImg:{width:'100%',height:'100%'},
 logoText:{color:'#7ae5c5',fontWeight:'900'},
 name:{color:'#eafffb',fontWeight:'800',flexShrink:1},
 muted:{color:'#9fc3c6',fontWeight:'400',fontSize:13},
 body:{color:'#d8f3f1',lineHeight:20},
 more:{color:'#7ae5c5',fontWeight:'800'},
});
