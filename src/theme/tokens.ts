// Aysa design system tokens. Source of truth: the Aysa design system page.
// Screens never use raw colours or numbers; they read from here via useTheme().

export const palettes = {
  light: {
    surface: '#f5f5fb',
    card: '#ffffff',
    ink: '#16163a',
    muted: '#5d5f80',
    line: '#e1e1f0',
    brand: '#4b3be0',
    onBrand: '#ffffff',
    brandTint: '#ebe8ff',
    sun: '#f59e0b',
    priorityHigh: '#b93815',
    priorityMedium: '#8a5d00',
    priorityLow: '#5d5f80',
    danger: '#b42318',
    fabShadow: 'rgba(75,59,224,0.28)',
  },
  dark: {
    surface: '#0d0e1f',
    card: '#17182e',
    ink: '#ecebff',
    muted: '#a3a5c8',
    line: '#2a2b4a',
    brand: '#8f84ff',
    onBrand: '#0d0b33',
    brandTint: '#24225a',
    sun: '#ffb547',
    priorityHigh: '#ff8a65',
    priorityMedium: '#f2c14e',
    priorityLow: '#a3a5c8',
    danger: '#f97066',
    fabShadow: 'rgba(0,0,0,0.5)',
  },
  // After bedtime: very dim, warm (amber instead of indigo, no bright whites). Text still passes 4.5:1.
  night: {
    surface: '#0b0907',
    card: '#15110d',
    ink: '#d9c7ae',
    muted: '#9a8670',
    line: '#2a2219',
    brand: '#d19a4e',
    onBrand: '#1a1208',
    brandTint: '#2b2014',
    sun: '#c98a3c',
    priorityHigh: '#e0876a',
    priorityMedium: '#d4b061',
    priorityLow: '#9a8670',
    danger: '#e07a6a',
    fabShadow: 'rgba(0,0,0,0.6)',
  },
} as const;

export type Colors = { [K in keyof typeof palettes.light]: string };

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const;

export const radius = { sm: 6, md: 12, lg: 20, pill: 999 } as const;

export const fonts = {
  // Headings: Bricolage Grotesque, a characterful grotesque. Text: Plus Jakarta Sans, clean and easy to read.
  display: 'BricolageGrotesque_800ExtraBold',
  displaySemi: 'BricolageGrotesque_600SemiBold',
  body: 'PlusJakartaSans_400Regular',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemi: 'PlusJakartaSans_700Bold',
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  title: { fontFamily: fonts.displaySemi, fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
  stat: { fontFamily: fonts.displaySemi, fontSize: 24, lineHeight: 28 },
  task: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, letterSpacing: 0.2 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
} as const;
