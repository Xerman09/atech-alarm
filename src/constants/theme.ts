export const COLORS = {
  // True OLED black canvas & matte graphite hardware surfaces
  background: '#000000',
  surface: '#0E0E10',
  surfaceElevated: '#17171A',
  surfacePressed: '#1F1F24',
  border: '#242429',
  borderStrong: '#34343C',

  // High-contrast ink hierarchy
  textPrimary: '#F5F5F4',
  textSecondary: '#A1A1AA',
  textMuted: '#63636B',

  // Braun / International Signal Orange — used with discipline
  accent: '#FF4D00',
  accentSoft: 'rgba(255, 77, 0, 0.14)',
  accentBorder: 'rgba(255, 77, 0, 0.45)',

  // Semantic signal states
  danger: '#FF3B30',
  dangerSoft: 'rgba(255, 59, 48, 0.14)',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.14)',
  warning: '#FFD60A',
  warningSoft: 'rgba(255, 214, 10, 0.14)',
  info: '#64D2FF',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  full: 999,
} as const;
