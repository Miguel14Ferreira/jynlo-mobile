import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {C} from '../lib/theme';
import {Glyph} from './Glyph';

/** The same empty state everywhere: icon in a soft circle, a title, one line and an optional action. */
export function EmptyState({icon,title,text,action,onAction}:{icon:React.ComponentProps<typeof Glyph>['name'];title:string;text?:string;action?:string;onAction?:()=>void}){
 return <View style={styles.wrap}>
  <View style={styles.circle}><Glyph name={icon} size={30} color={C.mint}/></View>
  <Text style={styles.title}>{title}</Text>
  {text?<Text style={styles.text}>{text}</Text>:null}
  {action&&onAction?<Pressable accessibilityRole="button" onPress={onAction} style={styles.action}><Text style={styles.actionText}>{action}</Text></Pressable>:null}
 </View>;
}
const styles=StyleSheet.create({
 wrap:{alignItems:'center',gap:8,paddingVertical:36,paddingHorizontal:24},
 circle:{width:72,height:72,borderRadius:36,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center',marginBottom:6},
 title:{color:C.white,fontSize:18,fontWeight:'800',textAlign:'center'},
 text:{color:C.muted,fontSize:15,lineHeight:21,textAlign:'center'},
 action:{marginTop:8,minHeight:44,paddingHorizontal:18,borderRadius:22,backgroundColor:C.mint,justifyContent:'center'},
 actionText:{color:C.background,fontSize:15,fontWeight:'800'},
});
