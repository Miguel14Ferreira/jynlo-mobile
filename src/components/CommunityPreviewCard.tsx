import {tc} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Glyph} from './Glyph';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {communityPreview,type CommunityPreview,type CommunityPreviewGame} from '../lib/social-relations-api';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {sportName} from '../lib/sport-names.cjs';

/** "O João e mais 23 jogam aqui" — friends first. */
export function previewFriendsLine(p:CommunityPreview):string|null{
  const friend=p.members.find(m=>m.friend);
  if(!friend)return null;
  const first=friend.nickname||friend.fullName||friend.username;
  if(p.friendCount>1)return t('{a} e mais {n} contactos estão aqui',{a:first,n:p.friendCount-1});
  const others=Math.max(0,p.memberCount-1);
  return others>0?t('{a} e mais {n} jogam aqui',{a:first,n:others}):t('{a} joga aqui',{a:first});
}

export function previewAge(createdAt:string|null,now=Date.now()):string|null{
  if(!createdAt)return null;
  const ms=now-Date.parse(createdAt);
  if(!Number.isFinite(ms)||ms<0)return null;
  const months=Math.floor(ms/(30.44*24*3600*1000));
  if(months<1)return t('Criada este mês');
  if(months<12)return months===1?t('Existe há 1 mês'):t('Existe há {n} meses',{n:months});
  const years=Math.floor(months/12);
  return years===1?t('Existe há 1 ano'):t('Existe há {n} anos',{n:years});
}

function spots(g:CommunityPreviewGame):string|null{
  const max=parseInt(String(g.players??'').replace(/\D+/g,''),10);
  if(!Number.isFinite(max)||max<=0)return g.confirmed?t('{n} inscritos',{n:g.confirmed}):null;
  const free=Math.max(0,max-g.confirmed);
  return free===0?t('Completo'):free===1?t('1 vaga'):t('{n} vagas',{n:free});
}

function when(iso:string|null):string{
  if(!iso)return '';
  const d=new Date(iso);
  if(!Number.isFinite(d.getTime()))return '';
  return d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})+' · '+d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});
}

/** What someone who is not a member sees before joining (same as the site). */
export function CommunityPreviewCard({communityId,token}:{communityId:number;token:string|null}){
  const router=useRouter();
  const [p,setP]=useState<CommunityPreview|null>(null);
  useEffect(()=>{
    let alive=true;setP(null);
    void communityPreview(communityId,token).then(v=>{if(alive)setP(v);}).catch(()=>{/* The header and join button still work. */});
    return()=>{alive=false;};
  },[communityId,token]);
  if(!p)return null;
  const age=previewAge(p.createdAt);
  // Private: a lock, how many members and how old it is. Nobody's name, games or place.
  if(!p.publicCommunity)return <View style={styles.card} accessibilityLabel={t('Esta comunidade é privada')}>
    <View style={styles.lock}><Glyph name="lock-closed-outline" size={18}/>
     <View style={{flex:1}}><Text style={styles.adminName}>{t('Esta comunidade é privada')}</Text>
      <Text style={styles.muted}>{t('Os jogos, os membros e o chat só ficam visíveis depois de um administrador aceitar o teu pedido.')}</Text></View></View>
    <View style={styles.facts}>
     <Text style={styles.fact}>{p.memberCount} {p.memberCount===1?t('membro'):t('membros')}</Text>
     {age?<Text style={styles.fact}>{age}</Text>:null}
    </View>
   </View>;
  const friends=previewFriendsLine(p);
  const open=(username:string)=>router.push({pathname:'/social/[username]',params:{username}});
  return <View style={styles.card} accessibilityLabel={t('Sobre esta comunidade')}>
    <View style={styles.facts}>
      <Text style={styles.fact}>{p.memberCount} {p.memberCount===1?t('membro'):t('membros')}</Text>
      {p.city?<Text style={styles.fact}>{p.city}</Text>:null}
      <Text style={styles.fact}>{p.gamesLast30Days} {p.gamesLast30Days===1?t('jogo nos últimos 30 dias'):t('jogos nos últimos 30 dias')}</Text>
      {age?<Text style={styles.fact}>{age}</Text>:null}
    </View>
    {p.members.length?<View style={styles.block}>
      <Text maxFontSizeMultiplier={1.3} style={styles.h}>{t('Membros')}</Text>
      <View style={styles.faces}>
        {p.members.map(m=>{const pic=resolveJynloMedia(m.profilePicUrl);return <Pressable key={m.username} accessibilityRole="link"
          accessibilityLabel={t('Ver perfil de @{u}',{u:m.username})} onPress={()=>open(m.username)} style={[styles.face,m.friend&&styles.faceFriend]}>
          {pic?<Image source={{uri:pic}} style={styles.faceImg}/>:<Text style={styles.faceInitial}>{m.username.charAt(0).toUpperCase()}</Text>}
        </Pressable>;})}
        {p.memberCount>p.members.length?<Text style={styles.more}>+{p.memberCount-p.members.length}</Text>:null}
      </View>
      {friends?<Text style={styles.muted}>{friends}</Text>:null}
    </View>:null}
    <View style={styles.block}>
      <Text maxFontSizeMultiplier={1.3} style={styles.h}>{t('Próximos jogos')}</Text>
      {p.upcoming.length?<>
        {p.upcoming.map(g=><View key={g.id} style={styles.game}>
          <Text style={styles.gameWhen}>{when(g.gameDate)}</Text>
          {g.sport?<Text style={styles.muted}>{sportName(g.sport)}</Text>:null}
          {spots(g)?<Text style={styles.spots}>{spots(g)}</Text>:null}
        </View>)}
        <Text style={styles.muted}>{t('O local e o chat ficam disponíveis quando entrares.')}</Text>
      </>:<Text style={styles.muted}>{t('Não há jogos marcados de momento.')}</Text>}
    </View>
    {p.admins.length?<View style={styles.block}>
      <Text maxFontSizeMultiplier={1.3} style={styles.h}>{t('Quem gere')}</Text>
      <View style={styles.admins}>{p.admins.map(a=>{const pic=resolveJynloMedia(a.profilePicUrl);return <Pressable key={a.username} accessibilityRole="link"
        onPress={()=>open(a.username)} style={styles.admin}>
        <View style={styles.mini}>{pic?<Image source={{uri:pic}} style={styles.faceImg}/>:<Text style={styles.faceInitial}>{a.username.charAt(0).toUpperCase()}</Text>}</View>
        <View><Text style={styles.adminName}>{a.nickname||a.fullName||a.username}</Text><Text style={styles.small}>{a.role==='OWNER'?t('Criador'):t('Administrador')}</Text></View>
      </Pressable>;})}</View>
    </View>:null}
  </View>;
}

const styles=StyleSheet.create({
  lock:{flexDirection:'row',gap:10,alignItems:'flex-start'},lockIcon:{fontSize:22},
  card:{gap:14,padding:16,borderRadius:16,backgroundColor:C.surface},
  facts:{flexDirection:'row',flexWrap:'wrap',gap:6},
  fact:{color:C.white,fontSize:12,paddingHorizontal:10,paddingVertical:5,borderRadius:999,borderWidth:1,borderColor:C.border,overflow:'hidden'},
  block:{gap:8},h:{color:C.mint,fontSize:11,fontWeight:'900',letterSpacing:1.2,textTransform:'uppercase'},
  faces:{flexDirection:'row',flexWrap:'wrap',alignItems:'center'},
  face:{width:40,height:40,borderRadius:20,marginRight:-8,borderWidth:2,borderColor:C.background,backgroundColor:tc('#125C6B'),alignItems:'center',justifyContent:'center',overflow:'hidden'},
  faceFriend:{borderColor:C.mint},faceImg:{width:'100%',height:'100%'},faceInitial:{color:C.white,fontWeight:'900'},
  more:{marginLeft:16,color:C.white,fontWeight:'800'},
  muted:{color:C.muted,fontSize:12,lineHeight:18},small:{color:C.muted,fontSize:11},
  game:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,padding:10,borderRadius:12,borderWidth:1,borderColor:C.border},
  gameWhen:{color:C.white,fontWeight:'900',fontSize:13},spots:{marginLeft:'auto',color:C.mint,fontWeight:'800',fontSize:12},
  admins:{flexDirection:'row',flexWrap:'wrap',gap:8},
  admin:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,paddingVertical:4,paddingLeft:4,paddingRight:12,borderRadius:999,borderWidth:1,borderColor:C.border},
  mini:{width:32,height:32,borderRadius:16,backgroundColor:tc('#125C6B'),alignItems:'center',justifyContent:'center',overflow:'hidden'},
  adminName:{color:C.white,fontWeight:'800',fontSize:13},
});
