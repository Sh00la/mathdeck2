// Design tokens for Mathdeck ("Midnight" theme)
// All colours, radii, spacing, and shadows live here as the single source of truth.

export const tokens = {
  colors: {
    bgTop: '#0F1B3D',
    bgBottom: '#1B2A5E',
    surface: '#22346F',
    surfaceRaised: '#2C4288',
    text: '#F5F7FF',
    textMuted: '#A9B6E0',
    coral: '#FF6B4A',
    mint: '#3DDC97',
    gold: '#FFCF4A',
    violet: '#7B6CFF',
    danger: '#FF5C7A',
    cardFace: '#FFFDF7',
    cardInnerBorder: 'rgba(15, 27, 61, 0.14)',
    inkOnAccent: '#0F1B3D',
    backdrop: 'rgba(8, 14, 34, 0.72)',
    hairline: 'rgba(245, 247, 255, 0.14)',
    hairlineStrong: 'rgba(245, 247, 255, 0.24)',
    ambientGlowA: 'rgba(123, 108, 255, 0.14)',
    ambientGlowB: 'rgba(61, 220, 151, 0.08)',
    cardDimOverlay: 'rgba(15, 27, 61, 0.24)',
    slotFill: 'rgba(15, 27, 61, 0.28)',
    slotDashedBorder: 'rgba(169, 182, 224, 0.42)',
  },
  radii: {
    sm: 8,
    md: 14,
    lg: 22,
    pill: 9999,
  },
  spacing: {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    6: 24,
    8: 32,
  },
  shadows: {
    card: '0 6px 14px rgba(0, 0, 0, 0.28)',
    cardExposed:
      '0 0 0 2px rgba(245, 247, 255, 0.78), 0 0 14px rgba(123, 108, 255, 0.42), 0 6px 14px rgba(0, 0, 0, 0.28)',
    buttonPrimary: '0 5px 0 rgba(0, 0, 0, 0.30), 0 10px 22px rgba(0, 0, 0, 0.26)',
    buttonPrimaryPressed: '0 2px 0 rgba(0, 0, 0, 0.30), 0 4px 10px rgba(0, 0, 0, 0.22)',
    panel: '0 16px 36px rgba(0, 0, 0, 0.36)',
    logoText: '0 4px 14px rgba(15, 27, 61, 0.65)',
  },
  motion: {
    pressMs: 90,
  },
} as const;

const CSS_VAR_MAP: Record<string, string> = {
  '--md-bg-top': tokens.colors.bgTop,
  '--md-bg-bottom': tokens.colors.bgBottom,
  '--md-surface': tokens.colors.surface,
  '--md-surface-raised': tokens.colors.surfaceRaised,
  '--md-text': tokens.colors.text,
  '--md-text-muted': tokens.colors.textMuted,
  '--md-coral': tokens.colors.coral,
  '--md-mint': tokens.colors.mint,
  '--md-gold': tokens.colors.gold,
  '--md-violet': tokens.colors.violet,
  '--md-danger': tokens.colors.danger,
  '--md-card-face': tokens.colors.cardFace,
  '--md-card-inner-border': tokens.colors.cardInnerBorder,
  '--md-ink-on-accent': tokens.colors.inkOnAccent,
  '--md-backdrop': tokens.colors.backdrop,
  '--md-hairline': tokens.colors.hairline,
  '--md-hairline-strong': tokens.colors.hairlineStrong,
  '--md-ambient-glow-a': tokens.colors.ambientGlowA,
  '--md-ambient-glow-b': tokens.colors.ambientGlowB,
  '--md-card-dim': tokens.colors.cardDimOverlay,
  '--md-slot-fill': tokens.colors.slotFill,
  '--md-slot-border': tokens.colors.slotDashedBorder,
  '--md-radius-sm': `${tokens.radii.sm}px`,
  '--md-radius-md': `${tokens.radii.md}px`,
  '--md-radius-lg': `${tokens.radii.lg}px`,
  '--md-radius-pill': `${tokens.radii.pill}px`,
  '--md-space-1': `${tokens.spacing[1]}px`,
  '--md-space-2': `${tokens.spacing[2]}px`,
  '--md-space-3': `${tokens.spacing[3]}px`,
  '--md-space-4': `${tokens.spacing[4]}px`,
  '--md-space-6': `${tokens.spacing[6]}px`,
  '--md-space-8': `${tokens.spacing[8]}px`,
  '--md-shadow-card': tokens.shadows.card,
  '--md-shadow-card-exposed': tokens.shadows.cardExposed,
  '--md-shadow-button': tokens.shadows.buttonPrimary,
  '--md-shadow-button-pressed': tokens.shadows.buttonPrimaryPressed,
  '--md-shadow-panel': tokens.shadows.panel,
  '--md-shadow-logo': tokens.shadows.logoText,
  '--md-press-ms': `${tokens.motion.pressMs}ms`,
};

export function applyThemeTokens(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const [name, value] of Object.entries(CSS_VAR_MAP)) {
    root.style.setProperty(name, value);
  }
}

applyThemeTokens();
