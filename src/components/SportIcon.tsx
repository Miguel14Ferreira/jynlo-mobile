import React from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {sportIconName} from '../lib/sport-icon-core.cjs';
import {MobileTheme} from '../lib/theme';

/** The sport as a drawn icon (never an emoji). Decorative: the sport name is always written next to it. */
export function SportIcon({sport,size=22,color=MobileTheme.colors.accent}:{sport:string|null|undefined;size?:number;color?:string}){
 return <MaterialCommunityIcons name={sportIconName(sport) as never} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no"/>;
}
