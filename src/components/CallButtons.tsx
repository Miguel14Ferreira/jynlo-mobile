import React from 'react';
import {Pressable,StyleSheet,View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {JynloIcon} from './JynloIcon';
import {Glyph} from './Glyph';

/** The same two header icons in every chat (like WhatsApp): voice call and video call. */
export function CallButtons({peer,group,title}:{peer?:string;group?:{kind:string;id:string|number};title?:string}){
 const router=useRouter();
 const open=(media:'voice'|'video')=>router.push({pathname:'/messages/call',
  params:group?{group:group.kind+':'+group.id,title:title||'',media}:{peer:peer||'',media}});
 return <View style={styles.row}>
  <Pressable accessibilityRole="button" accessibilityLabel={group?t('Chamada de grupo'):t('Chamada de voz')} hitSlop={6} onPress={()=>open('voice')} style={styles.icon}>
   <Glyph name="call-outline" size={21} color={C.mint}/></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={group?t('Videochamada de grupo'):t('Videochamada')} hitSlop={6} onPress={()=>open('video')} style={styles.icon}>
   <JynloIcon name="video" size={23} color={C.mint}/></Pressable>
 </View>;
}
const styles=StyleSheet.create({row:{flexDirection:'row',alignItems:'center'},icon:{width:42,height:44,alignItems:'center',justifyContent:'center'}});
