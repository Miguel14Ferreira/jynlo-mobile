import {tc} from './theme-mode';

/** Light theme («Claro»): grey page, white cards, chips/inputs a shade darker; accents darkened for white. */
export function lightPalette() {
  return {
  background: '#EEF3F4', surface: '#FFFFFF', surface2: '#E6EEEF', surface3: '#D9E4E6',
  mint: tc('#7AE5C5'), green: tc('#3DCDA5'), white: tc('#F4FAF9'), muted: '#4A5F62', border: '#D5E0E2',
  warning: tc('#EAC081'), danger: tc('#F2A19B'),
  };
}

/** «Escuro»: near-black page, dark grey cards; text and accents as in «Normal». */
export function blackPalette() {
  return {
  background: '#000000', surface: '#0E1416', surface2: '#172022', surface3: '#212B2E',
  mint: tc('#7AE5C5'), green: tc('#3DCDA5'), white: tc('#F4FAF9'), muted: '#B9C9CB', border: '#1C2529',
  warning: '#EAC081', danger: '#F2A19B',
  };
}
