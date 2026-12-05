import {Appearance} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {lightColor} from './theme-color-core.cjs';

/** «Claro», «Escuro» or «Automático» (follows the phone). Stored on the device. */
export type ThemeChoice='light'|'dark'|'system';
const KEY='jynlo-theme';

function readChoice():ThemeChoice{
 try{const v=SecureStore.getItem(KEY);return v==='light'||v==='dark'?v:'system';}catch{return 'system';}
}
// Read once, synchronously, before any screen builds its styles.
export const THEME_CHOICE:ThemeChoice=readChoice();
export const IS_LIGHT:boolean=THEME_CHOICE==='light'||(THEME_CHOICE==='system'&&Appearance.getColorScheme()==='light');

/** Every colour in the app goes through here: the dark design as is, or its light version. */
export function tc(color:string):string{return IS_LIGHT?lightColor(color):color;}

export async function saveThemeChoice(choice:ThemeChoice):Promise<void>{
 await SecureStore.setItemAsync(KEY,choice);
}
