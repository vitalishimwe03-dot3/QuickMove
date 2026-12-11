/**
 * Quick Move Rwanda design tokens.
 * Deep navy blue + orange on white / light grey.
 */

export const brand = {
  navy: {
    50: '#eef3fb',
    100: '#d7e3f5',
    200: '#b3c9ec',
    300: '#84a7de',
    400: '#4f7ecc',
    500: '#2c5cb5',
    600: '#1d4796',
    700: '#173a7a',
    800: '#122c5c',
    900: '#0d1f40',
    950: '#081427',
  },
  orange: {
    50: '#fff5ed',
    100: '#ffe9d5',
    200: '#fed0aa',
    300: '#fdb074',
    400: '#fb863c',
    500: '#f96818',
    600: '#ea4f0e',
    700: '#c23a0d',
    800: '#9a3012',
    900: '#7c2a12',
    950: '#431208',
  },
} as const;

export const neutrals = {
  white: '#ffffff',
  grey50: '#f8fafc',
  grey100: '#f1f5f9',
  grey200: '#e2e8f0',
  grey300: '#cbd5e1',
  grey400: '#94a3b8',
  grey500: '#64748b',
  grey600: '#475569',
  grey700: '#334155',
  grey800: '#1e293b',
  grey900: '#0f172a',
} as const;

export const status = {
  success: '#16a34a',
  warning: '#d97706',
  danger: '#dc2626',
  info: '#2563eb',
} as const;

export const typography = {
  fontFamily: {
    sans: "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif",
    display: "'Sora', 'Inter', system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
  },
  fontSize: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '1.875rem',
    '4xl': '2.25rem',
    '5xl': '3rem',
  },
  lineHeight: {
    tight: 1.2,
    snug: 1.35,
    normal: 1.55,
    relaxed: 1.7,
  },
} as const;

export const spacing = {
  xs: '0.25rem',
  sm: '0.5rem',
  md: '1rem',
  lg: '1.5rem',
  xl: '2rem',
  '2xl': '3rem',
  '3xl': '4rem',
} as const;

export const radius = {
  sm: '0.375rem',
  md: '0.5rem',
  lg: '0.75rem',
  xl: '1rem',
  full: '9999px',
} as const;

export const shadows = {
  card: '0 1px 2px 0 rgb(15 23 42 / 0.06), 0 1px 3px 0 rgb(15 23 42 / 0.08)',
  cardHover: '0 4px 12px -2px rgb(15 23 42 / 0.12), 0 2px 6px -2px rgb(15 23 42 / 0.08)',
  overlay: '0 16px 40px -12px rgb(15 23 42 / 0.28)',
} as const;

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

export const motion = {
  duration: {
    fast: '150ms',
    base: '220ms',
    slow: '380ms',
  },
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const designTokens = {
  brand,
  neutrals,
  status,
  typography,
  spacing,
  radius,
  shadows,
  breakpoints,
  motion,
} as const;

export type DesignTokens = typeof designTokens;
