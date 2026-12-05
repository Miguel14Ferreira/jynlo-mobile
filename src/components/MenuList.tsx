import {tc} from '../lib/theme-mode';
import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {ComponentProps} from 'react';
import {MobileTheme} from '../lib/theme';

const colors=MobileTheme.colors;

/** A titled group of menu rows on one surface (replaces stacks of outlined buttons). */
export function MenuGroup({title,children}:{title?:string;children:React.ReactNode}){
 return <View style={styles.group}>
  {title?<Text style={styles.title}>{title}</Text>:null}
  <View style={styles.card}>{children}</View>
 </View>;
}

export function MenuItem({icon,title,onPress,danger=false,disabled=false,last=false}:{icon:ComponentProps<typeof Ionicons>['name'];title:string;onPress:()=>void;danger?:boolean;disabled?:boolean;last?:boolean}){
 const tone=danger?tc('#FF8A80'):colors.text;
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={({pressed})=>[styles.row,!last&&styles.divider,(pressed||disabled)&&{opacity:0.6}]}>
  <Ionicons name={icon} size={20} color={danger?tone:colors.accent}/>
  <Text style={[styles.rowText,{color:tone}]}>{title}</Text>
  <Ionicons name="chevron-forward" size={18} color={colors.muted}/>
 </Pressable>;
}

const styles=StyleSheet.create({
 group:{gap:8},
 title:{color:colors.muted,fontSize:12,fontWeight:'800',letterSpacing:1,textTransform:'uppercase',paddingHorizontal:4},
 card:{backgroundColor:colors.surface,borderRadius:16,overflow:'hidden'},
 row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:52,paddingHorizontal:14,paddingVertical:12},
 divider:{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.border},
 rowText:{flex:1,fontSize:15,fontWeight:'700'},
});
