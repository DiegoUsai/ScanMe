import {useColorScheme} from 'react-native';
import {dark, light} from './palette';
import type {Palette} from './palette';

export type {Palette};
export {SUNSET, dark, light} from './palette';

/** Raggi degli angoli, dal chip alla card grande. */
export const radius = {chip: 999, small: 12, medium: 18, large: 24, hero: 28};

/** Spaziature base (multipli di 4). */
export const spacing = {xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32};

/**
 * Caratteri dell'app, inclusi in android/app/src/main/assets/fonts (licenza
 * OFL, file di licenza accanto ai font). Su Android il nome è quello del file:
 * con questi non va impostato `fontWeight`, il peso è già nel nome.
 */
export const fonts = {
  regular: 'SpaceGrotesk-Regular',
  medium: 'SpaceGrotesk-Medium',
  bold: 'SpaceGrotesk-Bold',
  mono: 'SpaceMono-Regular',
  monoBold: 'SpaceMono-Bold',
};

/** Il tema segue l'impostazione chiaro/scuro del telefono. */
export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}
