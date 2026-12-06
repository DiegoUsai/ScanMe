/**
 * Colori del tema "retrofuturismo" di ScaNomad, in due varianti.
 *
 * Le schermate non usano mai un esadecimale diretto: prendono i colori da qui
 * con `useTheme()`, così cambiare marchio o tonalità tocca un solo file.
 * Il blu notte di `dark.background` è anche lo sfondo dell'icona del launcher
 * (android/app/src/main/res/values/colors.xml): se cambia, va aggiornato lì.
 */
export type Palette = {
  /** Sfondo dello schermo. */
  background: string;
  /** Card, righe di elenco, barra in basso. */
  surface: string;
  /** Bordi sottili di card, chip e campi. */
  border: string;
  text: string;
  /** Etichette e testi secondari (contrasto almeno 4.5:1 su background). */
  textMuted: string;
  /** Azione principale (Scansiona, Salva) e tab attivo. */
  primary: string;
  /** Testo o icona sopra `primary`. */
  onPrimary: string;
  /** Secondo accento: cloud, eliminazioni non distruttive, tag. */
  secondary: string;
  /** Terzo accento: nuove pagine, angoli dello scanner, link secondari. */
  tertiary: string;
  /** Errori e azioni distruttive. */
  danger: string;
  /** La card "Scansiona" resta scura anche nel tema chiaro. */
  hero: string;
  heroText: string;
  heroBorder: string;
  /** Riempimento del chip selezionato. */
  chipSelected: string;
  chipSelectedText: string;
  /** Barra di stato di Android: icone chiare o scure. */
  statusBar: 'light-content' | 'dark-content';
};

/** Sfumatura del sole al tramonto (dall'alto verso il basso). */
export const SUNSET = ['#FFD36E', '#FF8A4C', '#FF4F9A'] as const;

export const dark: Palette = {
  background: '#120E2E',
  surface: '#1C1745',
  border: '#3A3366',
  text: '#F3EEFF',
  textMuted: '#A9A3C9',
  primary: '#FF8A4C',
  onPrimary: '#120E2E',
  secondary: '#FF4F9A',
  tertiary: '#39E0D0',
  danger: '#FF6B6B',
  hero: '#1C1745',
  heroText: '#F3EEFF',
  heroBorder: '#3A3366',
  chipSelected: '#F3EEFF',
  chipSelectedText: '#120E2E',
  statusBar: 'light-content',
};

export const light: Palette = {
  background: '#F7F3EE',
  surface: '#FFFFFF',
  border: '#DCD5EA',
  text: '#1A1640',
  textMuted: '#5E5880',
  primary: '#C2410C',
  onPrimary: '#FFFFFF',
  secondary: '#C2185B',
  tertiary: '#0E8C82',
  danger: '#C62828',
  hero: '#120E2E',
  heroText: '#F3EEFF',
  heroBorder: '#120E2E',
  chipSelected: '#1A1640',
  chipSelectedText: '#F7F3EE',
  statusBar: 'dark-content',
};
