// Aysa design system tokens. Source of truth: the Aysa design system page.
// Screens never use raw colours or numbers; they read from here via useTheme().

export const palettes = {
  light: {
    surface: '#f4f7f6',
    card: '#ffffff',
    ink: '#14201d',
    muted: '#566763',
    line: '#dce4e1',
    brand: '#0f6b5c',
    onBrand: '#ffffff',
    brandTint: '#dcefe9',
    sun: '#f2a93b',
    priorityHigh: '#b93815',
    priorityMedium: '#8a5d00',
    priorityLow: '#566763',
    danger: '#b42318',
    fabShadow: 'rgba(15,107,92,0.28)',
  },
  dark: {
    surface: '#0e1413',
    card: '#18201e',
    ink: '#e7eeec',
    muted: '#9aaea9',
    line: '#2a3532',
    brand: '#4fc7b0',
    onBrand: '#062a24',
    brandTint: '#173a34',
    sun: '#f5b955',
    priorityHigh: '#ff8a65',
    priorityMedium: '#f2c14e',
    priorityLow: '#9aaea9',
    danger: '#f97066',
    fabShadow: 'rgba(0,0,0,0.5)',
  },
  // After bedtime: very dim, warm (amber instead of teal, no bright whites). Text still passes 4.5:1.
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
  display: 'Outfit_700Bold',
  displaySemi: 'Outfit_600SemiBold',
  body: 'Manrope_400Regular',
  bodyMedium: 'Manrope_500Medium',
  bodySemi: 'Manrope_600SemiBold',
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 26 },
  stat: { fontFamily: fonts.displaySemi, fontSize: 24, lineHeight: 28 },
  task: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, letterSpacing: 0.3 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
} as const;
