import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import type {PublicSportsActivity} from '../lib/social-relations-api';

/** Badge order and labels; the server decides which ones a player has. Same as the web. */
export const PLAYER_BADGES:ReadonlyArray<{code:string;icon:string;label:string}>=[
 {code:'FIRST_ACTIVITY',icon:'🏅',label:'Primeiro jogo'},
 {code:'TEN_ACTIVITIES',icon:'🔟',label:'10 jogos'},
 {code:'REGULAR',icon:'📅',label:'Habitual'},
 {code:'STREAK_4',icon:'🔥',label:'4 semanas seguidas'},
 {code:'ORGANIZER',icon:'📣',label:'Organizador'},
 {code:'EXPLORER',icon:'🌍',label:'Explorador'},
 {code:'COMMUNITY_BUILDER',icon:'🤝',label:'Junta a malta'},
];

/** «🔥 N semanas seguidas» and the player's badges, on a profile. */
export function PlayerStreak({activity,own}:{activity:PublicSportsActivity|null;own:boolean}){
 if(!activity)return null;
 const have=new Set(activity.achievements??[]);
 const badges=PLAYER_BADGES.filter(b=>have.has(b.code));
 const streak=activity.weeklyStreak??0;
 if(!streak&&!badges.length)return null;
 const safe=Boolean(activity.playedThisWeek);
 const best=activity.bestWeeklyStreak??0;
 return <View style={styles.wrap}>
  {streak?<View style={[styles.streak,safe&&styles.streakSafe]}>
   <Text maxFontSizeMultiplier={1.2} style={styles.fire}>🔥</Text>
   <View style={styles.streakText}>
    <Text maxFontSizeMultiplier={1.3} style={styles.title}>{streak===1?t('1 semana seguida'):t('{n} semanas seguidas',{n:streak})}</Text>
    <Text maxFontSizeMultiplier={1.3} style={styles.sub}>{safe?t('Já jogaste esta semana'):own?t('Joga esta semana para manteres a sequência'):t('A jogar todas as semanas')}</Text>
   </View>
   {best>streak?<Text style={styles.best}>{t('Recorde: {n}',{n:best})}</Text>:null}
  </View>:null}
  {badges.length?<View style={styles.badges} accessibilityLabel={t('Medalhas')}>
   {badges.map(b=><View key={b.code} style={styles.badge}><Text maxFontSizeMultiplier={1.3} style={styles.badgeText}>{b.icon} {t(b.label)}</Text></View>)}
  </View>:null}
 </View>;
}

const styles=StyleSheet.create({
 wrap:{gap:10,marginTop:12},
 streak:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:14,backgroundColor:'rgba(245,165,36,0.08)',borderWidth:1,borderColor:'rgba(245,165,36,0.35)'},
 streakSafe:{backgroundColor:'rgba(46,230,200,0.08)',borderColor:'rgba(46,230,200,0.35)'},
 fire:{fontSize:26},
 streakText:{flex:1,gap:2},
 title:{color:C.white,fontWeight:'800'},
 sub:{color:C.muted,fontSize:13},
 best:{color:C.muted,fontSize:12},
 badges:{flexDirection:'row',flexWrap:'wrap',gap:6},
 badge:{paddingHorizontal:10,paddingVertical:5,borderRadius:999,backgroundColor:'rgba(122,229,197,0.07)',borderWidth:1,borderColor:'rgba(122,229,197,0.25)'},
 badgeText:{color:C.white,fontSize:13,fontWeight:'600'},
});
