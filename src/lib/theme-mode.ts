import {Appearance} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {blackColor,lightColor,sportColor} from './theme-color-core.cjs';

/** «Claro», «Normal» (the original dark teal), «Escuro» (near black) or «Automático» (follows the phone). */
export type ThemeChoice='light'|'dark'|'black'|'system';
const KEY='jynlo-theme';

function readChoice():ThemeChoice{
 try{const v=SecureStore.getItem(KEY);return v==='light'||v==='dark'||v==='black'?v:'system';}catch{return 'system';}
}
// Read once, synchronously, before any screen builds its styles.
export const THEME_CHOICE:ThemeChoice=readChoice();
export const IS_LIGHT:boolean=THEME_CHOICE==='light'||(THEME_CHOICE==='system'&&Appearance.getColorScheme()==='light');
export const IS_BLACK:boolean=THEME_CHOICE==='black';

/** Every colour in the app goes through here: the dark design as is, or its light version. */
export function tc(color:string):string{const c=sportColor(color);return IS_LIGHT?lightColor(c):IS_BLACK?blackColor(c):c;}

export async function saveThemeChoice(choice:ThemeChoice):Promise<void>{
 await SecureStore.setItemAsync(KEY,choice);
}
