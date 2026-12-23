import { StyleSheet, useColorScheme } from 'react-native';

const IVORY = '#F6F4EF';
const FOREST = '#183F35';
const FOREST_INK = '#182A24';
const GOLD = '#C8AA6E';

const light = {
  background: IVORY,
  text: FOREST_INK,
  muted: '#59675F',

  /** The large card that carries a page's main amount. */
  hero: FOREST,
  onHero: IVORY,
  onHeroMuted: '#C2D0C8',
  heroTrack: '#3E6157',
  onHeroProblem: '#F2B8A0',

  /** Cards, fields and the tab bar. */
  surface: '#FFFFFF',
  /** Panels and buttons that sit on a surface. */
  raised: '#EBEAE2',
  line: '#DCDBD2',
  field: '#8A958E',

  accent: GOLD,
  onAccent: FOREST_INK,

  /** Links, the selected tab and bars. Gold is too pale for these on ivory. */
  active: FOREST,
  track: '#DDE2DA',

  /** Calendar days: no spending, then cheaper to more expensive. */
  shades: [
    { background: '#EFEDE6', text: FOREST_INK },
    { background: '#D3DFD6', text: FOREST_INK },
    { background: '#93B2A2', text: FOREST_INK },
    { background: FOREST, text: IVORY },
  ],

  badge: FOREST,
  onBadge: '#E4D2A9',

  problem: '#9B3A26',
  backdrop: '#101815B3',
};

export type Theme = typeof light;

const dark: Theme = {
  background: '#101815',
  text: '#F4F1E9',
  muted: '#ABB8AE',

  hero: '#1C2822',
  onHero: '#F4F1E9',
  onHeroMuted: '#ABB8AE',
  heroTrack: '#41584D',
  onHeroProblem: '#F2B8A0',

  surface: '#1C2822',
  raised: '#2B3A32',
  line: '#2F3E36',
  field: '#6C7C73',

  accent: GOLD,
  onAccent: FOREST_INK,

  active: GOLD,
  track: '#2F4239',

  shades: [
    { background: '#18221D', text: '#F4F1E9' },
    { background: '#2B3F35', text: '#F4F1E9' },
    { background: '#47685A', text: '#F4F1E9' },
    { background: '#8DB5A1', text: FOREST_INK },
  ],

  badge: '#2B3A32',
  onBadge: '#E4D2A9',

  problem: '#F2B8A0',
  backdrop: '#000000B3',
};

export const themes = { light, dark };

/** Follows the phone's light or dark setting. */
export const useScheme = () =>
  useColorScheme() === 'dark' ? ('dark' as const) : ('light' as const);

export const useTheme = () => themes[useScheme()];

/** Styles that depend on the colours: `const useStyles = themed((theme) => ({ … }))`. */
export function themed<
  // The same types as StyleSheet.create, so each style keeps its own kind.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
>(make: (theme: Theme) => T & StyleSheet.NamedStyles<any>): () => T {
  const sheets = {
    light: StyleSheet.create<T>(make(light)),
    dark: StyleSheet.create<T>(make(dark)),
  };

  return () => sheets[useScheme()];
}
