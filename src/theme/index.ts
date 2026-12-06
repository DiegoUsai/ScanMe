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
 * Famiglie dei caratteri. Per ora i font di sistema: Space Grotesk e Space
 * Mono arrivano con la PR delle schermate, e basterà cambiarli qui.
 */
export const fonts = {
  display: undefined as string | undefined,
  mono: 'monospace',
};

/** Il tema segue l'impostazione chiaro/scuro del telefono. */
export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}
