import {tc} from './theme-mode';

/** Light theme («Claro»): grey page, white cards, chips/inputs a shade darker; accents darkened for white. */
export function lightPalette() {
  return {
  background: '#F2F5F2', surface: '#FFFFFF', surface2: '#E8EEE9', surface3: '#DCE5DD',
  mint: tc('#7AE5C5'), green: tc('#3DCDA5'), white: tc('#F4FAF9'), muted: '#55645D', border: '#D7E0D9',
  warning: tc('#EAC081'), danger: tc('#F2A19B'),
  };
}

/** «Escuro»: near-black page, dark grey cards; text and accents as in «Normal». */
export function blackPalette() {
  return {
  background: '#000000', surface: '#0E1210', surface2: '#171D19', surface3: '#212923',
  mint: tc('#7AE5C5'), green: tc('#3DCDA5'), white: tc('#F4FAF9'), muted: '#B6C4BB', border: '#1C2420',
  warning: '#EAC081', danger: '#F2A19B',
  };
}
