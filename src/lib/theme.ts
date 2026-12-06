import {tc,IS_LIGHT,IS_BLACK} from './theme-mode';
import {sportColor} from './theme-color-core.cjs';
import {blackPalette,lightPalette} from './theme-light';
export const C = IS_LIGHT ? lightPalette() : IS_BLACK ? blackPalette() : {
  background: tc('#061820'), surface: tc('#102932'), surface2: tc('#15343D'),
  surface3: tc('#20434A'), mint: tc('#7AE5C5'), green: tc('#3DCDA5'),
  white: tc('#F4FAF9'), muted: tc('#C5D8DA'), border: tc('#1A3840'),
  warning: '#EAC081', danger: '#F2A19B',
};

/** Shared design tokens for the native Jynlo experience.
 * Keep the original C palette stable for older screens during migration.
 */
export const MobileTheme = {
  colors: {
    background:tc('#051824'),
    surface:tc('#082635'),
    raised:tc('#092D3A'),
    border:IS_LIGHT?'#D7E0D9':IS_BLACK?'#1C2420':sportColor('#123A45'),
    accent:tc('#22DFCB'),
    text:tc('#F6FCFE'),
    muted:tc('#A6C6CD'),
    danger:tc('#FF7797'),
    tabBackground:tc('#06121D'),
    tabInactive:tc('#85A8B0'),
  },
  spacing:{xs:4,sm:8,md:12,lg:16,xl:24,xxl:32},
  radius:{sm:10,md:14,lg:18,xl:24,pill:999},
  touchTarget:44,
  typography:{
    label:11,
    body:14,
    title:18,
    headline:24,
  },
} as const;
