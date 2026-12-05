import {tc} from './theme-mode';

/** Light theme («Claro»): grey page, white cards, chips/inputs a shade darker; accents darkened for white. */
export function lightPalette() {
  return {
  background: '#EEF3F4', surface: '#FFFFFF', surface2: '#E6EEEF', surface3: '#D9E4E6',
  mint: tc('#7AE5C5'), green: tc('#3DCDA5'), white: tc('#F4FAF9'), muted: '#4A5F62', border: '#D5E0E2',
  warning: tc('#EAC081'), danger: tc('#F2A19B'),
  };
}
