import {tc} from '../src/lib/theme-mode';
import React,{useCallback,useMemo,useRef,useState} from 'react';
import {t} from '../src/lib/i18n';
import {Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {changeFollow,dismissPeopleSuggestion,peopleSuggestions,peopleYouMayKnow,suggestionReasonText,type KnownSuggestion,type PeopleSuggestion} from '../src/lib/social-relations-api';
import {Page,DemoBanner,Loader,Message} from '../src/components/UI';
import {discoverPeople,resolveJynloMedia} from '../src/lib/social-feed-api';
import {useAuth} from '../src/lib/auth';
import {C} from '../src/lib/theme';
import type {FeedUserSuggestion} from '../src/lib/types';
import {sportName} from '../src/lib/sport-names.cjs';

type Tab='suggestions'|'search';

export default function DiscoverPeople(){
  const auth=useAuth(),router=useRouter();
  // "Sugestões para ti" first, like Instagram's "Ver tudo"; the free search lives in "Procurar".
  const [tab,setTab]=useState<Tab>('suggestions');
  const [suggestions,setSuggestions]=useState<PeopleSuggestion[]>([]);
  const [busy,setBusy]=useState<string|null>(null),[actionError,setActionError]=useState('');
  const [people,setPeople]=useState<FeedUserSuggestion[]>([]);
  const [known,setKnown]=useState<KnownSuggestion[]>([]);
  const [query,setQuery]=useState(''),[loading,setLoading]=useState(false),[error,setError]=useState('');
  const generation=useRef(0);
  const load=useCallback(async()=>{
    const requestId=++generation.current;
    // Clearing previous suggestions immediately prevents private results
    // from being shown after a logout or account change.
    setPeople([]);setKnown([]);setSuggestions([]);setLoading(true);setError('');setActionError('');
    try{
      const [next,mutual,ranked]=await Promise.all([discoverPeople(auth.token),
        peopleYouMayKnow(auth.token).catch(()=>[] as KnownSuggestion[]),
        peopleSuggestions(auth.token).catch(()=>[] as PeopleSuggestion[])]);
      if(requestId===generation.current){setPeople(next);setKnown(mutual);setSuggestions(ranked);}
    }catch{
      if(requestId===generation.current)setError(t('Não foi possível procurar pessoas.'));
    }finally{
      if(requestId===generation.current)setLoading(false);
    }
  },[auth.token]);
  useFocusEffect(useCallback(()=>{
    void load();
    return()=>{generation.current++;setPeople([]);setKnown([]);setSuggestions([]);};
  },[load]));
  async function add(s:PeopleSuggestion){
    if(s.requestSent||s.followed||busy)return;
    setBusy(s.username);setActionError('');
    try{
      // Following is how people connect now; following back makes you friends.
      const r=await changeFollow(s.username,true,auth.token);
      setSuggestions(list=>list.map(x=>x.username===s.username?(r?.followedByMe?{...x,followed:true}:{...x,requestSent:true}):x));
    }catch{setActionError(t('Não foi possível enviar o pedido a @{u}. Tenta novamente.',{u:s.username}));}
    finally{setBusy(null);}
  }
  async function dismiss(s:PeopleSuggestion){
    if(busy)return;
    const before=suggestions;setActionError('');
    setSuggestions(list=>list.filter(x=>x.username!==s.username));
    try{await dismissPeopleSuggestion(s.username,auth.token);}
    catch{setSuggestions(before);setActionError(t('Não foi possível tirar a sugestão. Tenta novamente.'));}
  }
  // People followed by people you follow come first, with the reason, like Instagram.
  const reasons=useMemo(()=>new Map(known.map(k=>[k.username.toLowerCase(),k])),[known]);
  const merged=useMemo(()=>{
    const seen=new Set(known.map(k=>k.username.toLowerCase()));
    const first:FeedUserSuggestion[]=known.map(k=>{
      const match=people.find(p=>p.username.toLowerCase()===k.username.toLowerCase());
      return match??({username:k.username,displayName:k.nickname||k.fullName||k.username,photoUrl:k.profilePicUrl} as FeedUserSuggestion);
    });
    return [...first,...people.filter(p=>!seen.has(p.username.toLowerCase()))];
  },[known,people]);
  function reason(username:string):string|null{
    const k=reasons.get(username.toLowerCase());
    if(!k||!k.followedBy[0])return null;
    const [a,b]=k.followedBy;
    if(k.followedByCount===1)return t('Seguido por @{a}',{a});
    if(k.followedByCount===2&&b)return t('Seguido por @{a} e @{b}',{a,b});
    return t('Seguido por @{a} e mais {n}',{a,n:k.followedByCount-1});
  }
  const filtered=useMemo(()=>merged.filter(p=>(`${p.username} ${p.displayName} ${p.sport||''} ${p.city||''}`).toLowerCase().includes(query.trim().toLowerCase())),[merged,query]);
  const open=(username:string)=>router.push({pathname:'/social/[username]',params:{username}});
  return <Page><DemoBanner/>
    <View style={styles.tabs} accessibilityRole="tablist">
      {(['suggestions','search'] as Tab[]).map(k=><Pressable key={k} accessibilityRole="tab" accessibilityState={{selected:tab===k}}
        onPress={()=>setTab(k)} style={[styles.tab,tab===k&&styles.tabActive]}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.tabText,tab===k&&styles.tabTextActive]}>{k==='suggestions'?t('Sugestões para ti'):t('Procurar')}</Text>
      </Pressable>)}
    </View>
    {loading?<Loader/>:null}{error?<Message tone="error">{error}</Message>:null}
    {tab==='suggestions'?<>
      {!loading&&!error&&!suggestions.length?<View style={styles.empty}>
        <Text style={styles.name}>{t('Ainda não temos sugestões para ti.')}</Text>
        <Text style={styles.note}>{t('Joga, entra em comunidades ou segue pessoas e as sugestões aparecem aqui.')}</Text>
        <Pressable accessibilityRole="button" onPress={()=>setTab('search')} style={styles.ghost}><Text style={styles.ghostText}>{t('Procurar pessoas')}</Text></Pressable>
      </View>:null}
      {suggestions.map(s=>{
        const pic=resolveJynloMedia(s.profilePicUrl),display=s.nickname||s.fullName;
        return <View key={s.username} style={styles.person}>
          <Pressable accessibilityRole="link" accessibilityLabel={t('Ver perfil de @{u}',{u:s.username})} onPress={()=>open(s.username)} style={styles.who}>
            {pic?<Image source={{uri:pic}} style={styles.avatar}/>:<View style={styles.avatar}><Text style={styles.initial}>{s.username.charAt(0).toUpperCase()}</Text></View>}
            <View style={{flex:1}}>
              <Text numberOfLines={1} style={styles.name}>{s.username}</Text>
              {display?<Text numberOfLines={1} style={styles.handle}>{display}</Text>:null}
              <Text numberOfLines={1} style={styles.reasonMuted}>{suggestionReasonText(s,t)}</Text>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={s.requestSent||s.followed||busy===s.username} onPress={()=>{void add(s);}}
            style={[styles.add,(s.requestSent||s.followed)&&styles.addSent]}>
            <Text maxFontSizeMultiplier={1.3} style={[styles.addText,(s.requestSent||s.followed)&&styles.addSentText]}>
              {s.followed?t('A seguir ✓'):s.requestSent?t('Pedido enviado ✓'):busy===s.username?t('A enviar…'):t('Seguir +')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Não me interessa: @{u}',{u:s.username})} hitSlop={8}
            onPress={()=>{void dismiss(s);}} style={styles.dismiss}><Text style={styles.dismissText}>✕</Text></Pressable>
        </View>;
      })}
      {actionError?<Message tone="error">{actionError}</Message>:null}
    </>:<>
      <Text style={styles.note}>{t('Descobre desportistas na Jynlo. Só vês o que cada pessoa decidiu partilhar.')}</Text>
      <TextInput style={styles.search} placeholder={t('Pesquisar por nome ou modalidade…')} placeholderTextColor={C.muted} value={query} onChangeText={setQuery} accessibilityLabel={t('Pesquisar desportistas')}/>
      {!loading&&!error&&!filtered.length?<Message>{t('Não encontrámos pessoas para estes filtros.')}</Message>:null}
      {filtered.map(person=><Pressable key={person.username} accessibilityRole="link" onPress={()=>open(person.username)} style={styles.person}>
        {resolveJynloMedia(person.photoUrl)?<Image source={{uri:resolveJynloMedia(person.photoUrl)!}} style={styles.avatar}/>:<View style={styles.avatar}><Text style={styles.initial}>{person.displayName.charAt(0).toUpperCase()}</Text></View>}
        <View style={{flex:1}}><Text style={styles.name}>{person.displayName}</Text><Text style={styles.handle}>@{person.username}</Text>{person.sport||person.city?<Text style={styles.handle}>{[sportName(person.sport),person.city].filter(Boolean).join(' · ')}</Text>:null}
          {reason(person.username)?<Text style={styles.reason}>{reason(person.username)}</Text>:null}</View>
      </Pressable>)}
    </>}
  </Page>;
}
const styles=StyleSheet.create({title:{fontSize:26,fontWeight:'900',color:C.white},note:{color:C.muted,fontSize:12,lineHeight:19},
  tabs:{flexDirection:'row',gap:6,borderBottomWidth:1,borderBottomColor:C.border},
  tab:{minHeight:44,paddingHorizontal:14,justifyContent:'center',borderBottomWidth:2,borderBottomColor:'transparent',marginBottom:-1},
  tabActive:{borderBottomColor:C.mint},tabText:{color:C.muted,fontWeight:'800',fontSize:14},tabTextActive:{color:C.white},
  empty:{gap:8,padding:16,borderRadius:14,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,alignItems:'flex-start'},
  ghost:{minHeight:44,paddingHorizontal:14,borderRadius:10,borderWidth:1,borderColor:C.mint,justifyContent:'center'},ghostText:{color:C.mint,fontWeight:'800'},
  search:{color:C.white,borderWidth:1,borderColor:C.border,borderRadius:12,backgroundColor:C.surface,padding:13,minHeight:50},
  person:{flexDirection:'row',gap:10,padding:12,borderRadius:14,backgroundColor:C.surface,alignItems:'center'},
  who:{flex:1,flexDirection:'row',gap:12,alignItems:'center',minWidth:0},
  avatar:{width:45,height:45,borderRadius:23,backgroundColor:tc('#125C6B'),alignItems:'center',justifyContent:'center',overflow:'hidden'},
  initial:{color:C.white,fontSize:20,fontWeight:'900'},name:{color:C.white,fontWeight:'900',fontSize:15},handle:{fontSize:12,color:C.muted,marginTop:2},
  reason:{fontSize:11,color:C.mint,marginTop:3,fontWeight:'700'},reasonMuted:{fontSize:11,color:C.muted,marginTop:3},
  add:{minHeight:38,paddingHorizontal:12,borderRadius:10,backgroundColor:C.mint,justifyContent:'center'},addText:{color:tc('#032126'),fontWeight:'900',fontSize:13},
  addSent:{backgroundColor:'transparent',borderWidth:1,borderColor:C.border},addSentText:{color:C.muted},
  dismiss:{width:32,height:44,alignItems:'center',justifyContent:'center'},dismissText:{color:C.muted,fontSize:16}});
