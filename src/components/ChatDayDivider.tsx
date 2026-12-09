import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {currentLocale,t} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';
import {chatDayLabel,chatTimeLabel} from '../lib/chat-day-core.cjs';

const dayWords=(key:string)=>key==='Ontem'?t('Ontem'):key==='Hoje'?t('Hoje'):key;

/** «Hoje», «Ontem» or «5 dez» above the first message of each day (WhatsApp-style). */
export function chatDayText(current:unknown,previous:unknown):string{
 return chatDayLabel(current,previous,dayWords,currentLocale());
}
/** Only the time, for inside a bubble. */
export function chatBubbleTime(value:unknown):string{return chatTimeLabel(value,currentLocale());}

export function ChatDayDivider({current,previous}:{current:unknown;previous:unknown}){
 const label=chatDayText(current,previous);
 if(!label)return null;
 return <View style={styles.row} accessibilityRole="header" accessibilityLabel={label}>
  <View style={styles.line}/><Text style={styles.pill}>{label}</Text><View style={styles.line}/>
 </View>;
}

const styles=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:10,marginVertical:10,paddingHorizontal:6},
 line:{flex:1,height:1,backgroundColor:tc('rgba(138,202,204,.22)')},
 pill:{color:C.muted,fontSize:12,fontWeight:'700',paddingHorizontal:12,paddingVertical:4,borderRadius:99,
  borderWidth:1,borderColor:tc('rgba(115,225,203,.2)'),backgroundColor:tc('rgba(21,58,70,.6)'),overflow:'hidden'},
});
