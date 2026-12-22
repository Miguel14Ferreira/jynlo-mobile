import {tc} from '../lib/theme-mode';
import React,{useCallback,useRef,useState} from 'react';
import {t,currentLocale} from '../lib/i18n';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {useAuth} from '../lib/auth';
import {mySessions} from '../lib/parity-api';
import {myCommunities} from '../lib/community-api';
import {organizeMySessions} from '../lib/my-sessions-core.cjs';
import {formatDate} from '../lib/format.cjs';
import {MobileTheme} from '../lib/theme';
import {JynloIcon} from '../components/JynloIcon';
import {SportIcon} from '../components/SportIcon';
import {HomeLeagueCard} from '../components/HomeLeagueCard';
import {MvpVoteCard} from '../components/MvpVoteCard';
import NeedPlayersRail from '../components/NeedPlayersRail';
import CommunityGamesRail from '../components/CommunityGamesRail';
import {HeroSkeleton} from '../components/Skeleton';
import type {CommunityGroup,SessionSummary} from '../lib/types';
import {sportName} from '../lib/sport-names.cjs';
import {cityName} from '../lib/city-name.cjs';

const colors=MobileTheme.colors;
const MAX_GAMES=2;

/**
 * "A seguir" block shown at the top of Início for signed-in players: the next
 * games and the player's communities come before the social feed, so a new
 * user lands on what they came to do instead of an empty Stories rail.
 * Read-only; failures hide the block instead of blocking the feed.
 */
export function HomeUpNext(){
 const router=useRouter(),auth=useAuth();
 const [games,setGames]=useState<SessionSummary[]|null>(null);
 const [communities,setCommunities]=useState<CommunityGroup[]>([]);
 const [failed,setFailed]=useState(false);
 const generation=useRef(0);
 useFocusEffect(useCallback(()=>{
  const version=++generation.current;
  if(!auth.token||!auth.username){setGames(null);setCommunities([]);return;}
  const token=auth.token,username=auth.username;
  void Promise.allSettled([mySessions(token,username),myCommunities(token,username)]).then(([sessions,groups])=>{
   if(version!==generation.current)return;
   if(sessions.status==='fulfilled'){
    const organized=organizeMySessions(sessions.value) as {upcoming:{items:SessionSummary[]}[]};
    const upcoming=organized.upcoming.flatMap(group=>group.items)
     .sort((a,b)=>Date.parse(a.gameDate)-Date.parse(b.gameDate));
    setGames(upcoming);setFailed(false);
   }else{setGames(null);setFailed(true);}
   // Only used for «A tua liga»: the communities themselves live in their own tab.
   setCommunities(groups.status==='fulfilled'?groups.value:[]);
  });
  return ()=>{generation.current++;};
 },[auth.token,auth.username]));
 if(!auth.token||!auth.username||failed)return null;
 // While it loads, the shape of the next-game card (no jump when it arrives).
 if(games===null)return <View style={styles.card}><HeroSkeleton/></View>;
 const next=games.slice(0,MAX_GAMES);
 // Início keeps only what is personal: the next game, the league, then stories and the feed.
 // Open games go to Jogar and communities to their own tab.
 return <View style={styles.card}>
  {next.length?<>
   <View style={styles.head}>
    <Text style={styles.title}>{t('jogos::A seguir')}</Text>
    <Pressable accessibilityRole="button" onPress={()=>router.push('/my-sessions')} style={styles.link}>
     <Text style={styles.linkText}>{games.length>MAX_GAMES?t('Ver todos ({n})',{n:games.length}):t('Os meus jogos')}</Text>
    </Pressable>
   </View>
   <NextGameHero game={next[0]!} onOpen={()=>router.push({pathname:'/sessions/[id]',params:{id:String(next[0]!.id)}})}/>
   {next.slice(1).map(game=><Pressable key={game.id} accessibilityRole="button"
    accessibilityLabel={t('{sport} em {city}, {date}',{sport:sportName(game.sport),city:game.city,date:formatDate(game.gameDate)})}
    onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(game.id)}})} style={styles.game}>
    <View style={styles.gameIcon}><SportIcon sport={game.sport}/></View>
    <View style={{flex:1,gap:2}}>
     <Text style={styles.gameTitle} numberOfLines={1}>{sportName(game.sport)} · {cityName(game.city)}</Text>
     <Text style={styles.gameMeta} numberOfLines={1}>{t('{a} · {b}/{c} jogadores',{a:formatDate(game.gameDate),b:game.participantCount,c:game.maxParticipants})}</Text>
    </View>
    <JynloIcon name="chevron-right" size={22} color={colors.accent}/>
   </Pressable>)}
  </>:<Pressable accessibilityRole="button" onPress={()=>router.push('/(tabs)/explore')} style={styles.emptyLine}>
   <Text style={styles.gameMeta}>{t('Ainda não tens jogos marcados.')}</Text>
   <Text style={styles.linkText}>{t('Encontrar um jogo')}</Text>
   <JynloIcon name="chevron-right" size={18} color={colors.accent}/>
  </Pressable>}
  <HomeLeagueCard communities={communities} token={auth.token} username={auth.username}/>
  <MvpVoteCard token={auth.token}/>
  <CommunityGamesRail token={auth.token} username={auth.username} communities={communities}/>
  <NeedPlayersRail token={auth.token} username={auth.username}/>
 </View>;
}

/** The next game with the time and players in big numbers (scoreboard touch on the clean look). */
function NextGameHero({game,onOpen}:{game:SessionSummary;onOpen:()=>void}){
 const d=new Date(game.gameDate);const ok=!isNaN(d.getTime());
 const loc=currentLocale();
 const dayLine=ok?d.toLocaleDateString(loc,{weekday:'long',day:'numeric',month:'short'}).replace('.',''):'';
 const time=ok?d.toLocaleTimeString(loc,{hour:'2-digit',minute:'2-digit'}):'';
 const missing=Math.max(0,game.maxParticipants-game.participantCount);
 return <Pressable accessibilityRole="button" onPress={onOpen}
  accessibilityLabel={t('Próximo jogo: {sport} em {city}, {date}',{sport:sportName(game.sport),city:game.city,date:formatDate(game.gameDate)})} style={styles.hero}>
  <Text style={styles.heroLabel}>{t('PRÓXIMO JOGO')}</Text>
  <View style={styles.heroNumbers}>
   <View style={{flex:1,minWidth:0}}>
    <Text style={styles.heroDay} numberOfLines={1}>{dayLine}</Text>
    <Text maxFontSizeMultiplier={1.2} style={styles.heroTime}>{time}</Text>
   </View>
   <View style={{alignItems:'flex-end'}}>
    <Text maxFontSizeMultiplier={1.2} style={styles.heroCount}>{game.participantCount}<Text style={styles.heroCountMax}>/{game.maxParticipants}</Text></Text>
    <Text style={[styles.heroMissing,missing===0&&{color:colors.accent}]}>{missing>0?(missing===1?t('falta 1'):t('faltam {n}',{n:missing})):t('completo')}</Text>
   </View>
  </View>
  <View style={styles.heroFoot}>
   <Text style={styles.heroPlace} numberOfLines={1}><Text style={styles.heroSport}>{sportName(game.sport)}</Text> · {cityName(game.city)}</Text>
   <Text style={styles.linkText}>{t('Abrir')}</Text>
  </View>
 </Pressable>;
}

const styles=StyleSheet.create({
 hero:{backgroundColor:colors.surface,borderRadius:20,padding:18,gap:12},
 heroLabel:{color:colors.accent,fontSize:12,fontWeight:'800',letterSpacing:0.8},
 heroNumbers:{flexDirection:'row',alignItems:'flex-end',gap:12},
 heroDay:{color:colors.muted,fontSize:13,fontWeight:'600'},
 heroTime:{color:colors.text,fontSize:46,lineHeight:50,fontWeight:'800',letterSpacing:-1.5,fontVariant:['tabular-nums']},
 heroCount:{color:colors.text,fontSize:30,lineHeight:34,fontWeight:'800',letterSpacing:-0.8},
 heroCountMax:{color:colors.muted},
 heroMissing:{color:tc('#FFB547'),fontSize:12,fontWeight:'700'},
 heroFoot:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingTop:12,borderTopWidth:1,borderTopColor:colors.border},
 heroPlace:{flex:1,color:colors.muted,fontSize:14},
 heroSport:{color:colors.text,fontWeight:'700'},
 card:{gap:12,marginBottom:18},
 head:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:10},
 title:{color:colors.text,fontSize:MobileTheme.typography.title,fontWeight:'900'},
 link:{minHeight:MobileTheme.touchTarget,justifyContent:'center',paddingHorizontal:4},
 linkText:{color:colors.accent,fontSize:13,fontWeight:'800'},
 game:{minHeight:60,flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:16,backgroundColor:colors.surface},
 gameIcon:{width:40,height:40,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:colors.background},gameEmoji:{fontSize:22},
 gameTitle:{color:colors.text,fontSize:15,fontWeight:'900'},
 gameMeta:{color:colors.muted,fontSize:13},
 empty:{gap:10},
 emptyLine:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:colors.surface,borderRadius:16,paddingHorizontal:14,minHeight:52},
 primary:{minHeight:MobileTheme.touchTarget,borderRadius:MobileTheme.radius.pill,alignItems:'center',justifyContent:'center',backgroundColor:colors.accent},
 primaryText:{color:colors.background,fontSize:14,fontWeight:'900'},
 communities:{gap:8},
 subtitle:{color:colors.text,fontSize:15,fontWeight:'900'},
 community:{minHeight:56,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8,paddingHorizontal:11,borderRadius:MobileTheme.radius.md,backgroundColor:colors.raised},
 communityAvatar:{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:colors.background,borderWidth:1,borderColor:colors.border},
 communityInitial:{color:colors.accent,fontSize:15,fontWeight:'900'},
 news:{color:colors.accent,fontSize:13,fontWeight:'700'},
 chips:{gap:8,paddingTop:2},
 chip:{minHeight:40,maxWidth:200,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,borderRadius:MobileTheme.radius.pill,borderWidth:1,borderColor:colors.border,backgroundColor:colors.background},
 chipText:{color:colors.text,fontSize:13,fontWeight:'800',flexShrink:1},
});
