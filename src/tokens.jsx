// Design tokens for the two options.
// Opción A — "Midnight": tech, dark, mapas protagonistas, acento amarillo eléctrico.
// Opción B — "Sunrise": cálido, off-whites, acento coral terracota, tipografía editorial.

const TOKENS_A = {
  name: 'Midnight',
  tagline: 'Tech · Oscuro',
  // Surfaces
  bg: '#0E0E10',
  surface: '#16161A',
  surfaceAlt: '#1E1E24',
  card: '#1A1A1F',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',
  // Text
  text: '#F4F4F6',
  textDim: 'rgba(244,244,246,0.62)',
  textMuted: 'rgba(244,244,246,0.38)',
  // Accent — amarillo eléctrico
  accent: '#E5FF4D',
  accentInk: '#0E0E10',
  accentSoft: 'rgba(229,255,77,0.15)',
  // Map palette
  mapBg: '#0A0A0C',
  mapLine: 'rgba(255,255,255,0.08)',
  mapBlock: 'rgba(255,255,255,0.04)',
  mapRoute: '#E5FF4D',
  mapPinDriver: '#E5FF4D',
  mapPinUser: '#FFFFFF',
  // Status
  ok: '#5EE6A8',
  warn: '#FFB74D',
  err: '#FF6B6B',
  // Typography
  fontDisplay: "'Space Grotesk', system-ui, sans-serif",
  fontBody: "'Inter', system-ui, sans-serif",
  fontMono: "'JetBrains Mono', monospace",
  // Radii
  rSm: 8,
  rMd: 14,
  rLg: 20,
  rXl: 28,
  rPill: 100,
  dark: true,
};

const TOKENS_B = {
  name: 'Aurora',
  tagline: 'Confiable · Movilidad',
  // Surfaces — crema cálido con superficies blancas puras
  bg: '#F2EEE5',
  surface: '#FFFFFF',
  surfaceAlt: '#E8E2D4',
  card: '#FFFFFF',
  border: 'rgba(20,40,30,0.10)',
  borderStrong: 'rgba(20,40,30,0.22)',
  // Text — verde-tinta profundo
  text: '#0E2A20',
  textDim: 'rgba(14,42,32,0.66)',
  textMuted: 'rgba(14,42,32,0.42)',
  // Accent — verde profundo (confiable, sostenibilidad)
  accent: '#1F5F4A',
  accentInk: '#FFFFFF',
  accentSoft: 'rgba(31,95,74,0.10)',
  // Highlight secundario — lima fresca para acentos puntuales
  highlight: '#C8E66E',
  // Map palette
  mapBg: '#E8E2D4',
  mapLine: 'rgba(14,42,32,0.10)',
  mapBlock: 'rgba(14,42,32,0.04)',
  mapRoute: '#1F5F4A',
  mapPinDriver: '#1F5F4A',
  mapPinUser: '#0E2A20',
  // Status
  ok: '#2E7D5B',
  warn: '#B8881F',
  err: '#B23A2C',
  // Typography — geométrica humanista, moderna
  fontDisplay: "'Manrope', system-ui, sans-serif",
  fontBody: "'Manrope', system-ui, sans-serif",
  fontMono: "'JetBrains Mono', monospace",
  // Radii — bordes nítidos, radios pequeños
  rSm: 6,
  rMd: 10,
  rLg: 14,
  rXl: 18,
  rPill: 100,
  dark: false,
};

export { TOKENS_A, TOKENS_B };
