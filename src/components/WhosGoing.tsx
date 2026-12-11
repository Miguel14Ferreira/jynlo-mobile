import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {whosGoing,whosGoingSentence,type WhosGoing as Data} from '../lib/whos-going';

/** «Quem vai jogar»: faces and first names of the players already in (visitors only see how many). */
export function WhosGoing({sessionId,total,token}:{sessionId:number;total:number;token:string|null}){
 const router=useRouter();
 const [data,setData]=useState<Data|null>(null);
 useEffect(()=>{
  let alive=true;setData(null);
  if(token&&total>0)whosGoing(sessionId,token).then(d=>{if(alive)setData(d);}).catch(()=>{/* optional */});
  return()=>{alive=false;};
 },[sessionId,total,token]);
 if(total<=0)return null;
 const people=token&&data?data.people:[];
 const anon=Math.max(0,Math.min(total-people.length,5-Math.min(people.length,5)));
 return <View style={styles.row} testID="whos-going" accessibilityLabel={t('Quem vai jogar')}>
  <View style={styles.faces}>
   {people.map((p,i)=><Pressable key={p.username} accessibilityRole="button" accessibilityLabel={p.firstName}
     onPress={()=>router.push({pathname:'/social/[username]',params:{username:p.username}} as never)}>
    {resolveJynloMedia(p.photoUrl)?<Image source={{uri:resolveJynloMedia(p.photoUrl)!}} style={[styles.face,i>0&&styles.overlap]}/>
     :<View style={[styles.face,styles.initial,i>0&&styles.overlap]}><Text style={styles.initialText}>{(p.firstName||'?').charAt(0).toUpperCase()}</Text></View>}
   </Pressable>)}
   {Array.from({length:anon},(_,i)=><View key={'a'+i} style={[styles.face,styles.initial,(people.length+i)>0&&styles.overlap]}><Text style={styles.initialText}>👤</Text></View>)}
  </View>
  <View style={{flex:1}}>
   <Text style={styles.text}>{token?whosGoingSentence(data,total,t):(total===1?t('1 pessoa já vai jogar.'):t('{n} pessoas já vão jogar.',{n:total}))}</Text>
   {!token?<Text style={styles.link} accessibilityRole="link" onPress={()=>router.push('/login' as never)}>{t('Entra para veres quem são')}</Text>:null}
  </View>
 </View>;
}

const styles=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:14,borderWidth:1,borderColor:tc('rgba(45,212,191,.25)'),backgroundColor:tc('rgba(4,24,34,.45)')},
 faces:{flexDirection:'row'},
 face:{width:34,height:34,borderRadius:17,borderWidth:2,borderColor:tc('#0b2430')},
 overlap:{marginLeft:-8},
 initial:{backgroundColor:tc('#16404f'),alignItems:'center',justifyContent:'center'},
 initialText:{color:tc('#e9fbff'),fontWeight:'800'},
 text:{color:tc('#e9fbff'),fontSize:14,lineHeight:19},
 link:{color:tc('#7cf6df'),fontWeight:'800',marginTop:2},
});
