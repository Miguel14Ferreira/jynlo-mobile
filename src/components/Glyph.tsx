import {tc} from '../lib/theme-mode';
import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {ComponentProps} from 'react';

/** A small drawn icon that can sit inside a line of text (replaces decorative emojis). */
export function Glyph({name,size=14,color=tc('#8FB5B0')}:{name:ComponentProps<typeof Ionicons>['name'];size?:number;color?:string}){
 return <Ionicons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no"/>;
}
