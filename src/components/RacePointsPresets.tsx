import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';

/** Quick choices for race points by place: F1 (top 10) or everyone scores (top 20). */
export const RACE_POINTS_PRESETS:[string,string][]=[
 ['F1 · pontuam os 10 primeiros','25, 18, 15, 12, 10, 8, 6, 4, 2, 1'],
 ['Todos pontuam · 20 primeiros','25, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1'],
];

export function RacePointsPresets({onPick,disabled}:{onPick:(value:string)=>void;disabled?:boolean}){
 return <View style={styles.row}>{RACE_POINTS_PRESETS.map(([label,value])=><Pressable key={label} accessibilityRole="button"
  disabled={disabled} onPress={()=>onPick(value)} style={[styles.chip,disabled&&styles.off]}>
  <Text style={styles.label}>{t(label)}</Text></Pressable>)}</View>;
}

const styles=StyleSheet.create({
 row:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{minHeight:36,paddingHorizontal:10,paddingVertical:6,borderColor:C.border,borderWidth:1,borderRadius:10,justifyContent:'center'},
 off:{opacity:.5},label:{fontSize:12,color:C.white,fontWeight:'700'},
});
