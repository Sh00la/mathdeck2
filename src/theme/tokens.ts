// Design tokens for Mathdeck ("Midnight" & "Daylight" themes)
// All colours, radii, spacing, and shadows live here as the single source of truth.

export type BaseThemeId = 'midnight' | 'daylight';
export type ProThemeId = 'aurora' | 'ember';
export type ThemeId = BaseThemeId | ProThemeId;
export type ThemePreference = ThemeId | 'auto';
export type ColorBlindMode = 'standard' | 'colorblind' | 'high_contrast';

const SHARED_RADII = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 9999,
} as const;

const SHARED_SPACING = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
} as const;

const SHARED_MOTION = {
  pressMs: 90,
} as const;

export interface ThemeTokens {
  colors: {
    bgTop: string;
    bgBottom: string;
    surface: string;
    surfaceRaised: string;
    targetSurface: string;
    lockBadgeBg: string;
    text: string;
    textMuted: string;
    coral: string;
    mint: string;
    gold: string;
    goldGlow: string;
    violet: string;
    danger: string;
    cardFace: string;
    cardInk: string;
    cardOuterBorder: string;
    cardInnerBorder: string;
    inkOnAccent: string;
    inkOnMint: string;
    inkOnGold: string;
    inkOnCoral: string;
    inkOnViolet: string;
    focusRing: string;
    backdrop: string;
    hairline: string;
    hairlineStrong: string;
    ambientGlowA: string;
    ambientGlowB: string;
    cardDimOverlay: string;
    slotFill: string;
    slotDashedBorder: string;
  };
  radii: typeof SHARED_RADII;
  spacing: typeof SHARED_SPACING;
  shadows: {
    card: string;
    cardExposed: string;
    buttonPrimary: string;
    buttonPrimaryPressed: string;
    panel: string;
    logoText: string;
    winTitle: string;
  };
  motion: typeof SHARED_MOTION;
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  midnight: {
    colors: {
      bgTop: '#0F1B3D',
      bgBottom: '#1B2A5E',
      surface: '#22346F',
      surfaceRaised: '#2C4288',
      targetSurface: 'rgba(8, 14, 34, 0.72)',
      lockBadgeBg: 'rgba(8, 14, 34, 0.85)',
      text: '#F5F7FF',
      textMuted: '#A9B6E0',
      coral: '#FF6B4A',
      mint: '#3DDC97',
      gold: '#FFCF4A',
      goldGlow: 'rgba(255, 207, 74, 0.55)',
      violet: '#7B6CFF',
      danger: '#FF5C7A',
      cardFace: '#FFFDF7',
      cardInk: '#0F1B3D',
      cardOuterBorder: 'rgba(15, 27, 61, 0.22)',
      cardInnerBorder: 'rgba(15, 27, 61, 0.14)',
      inkOnAccent: '#0F1B3D',
      inkOnMint: '#0F1B3D',
      inkOnGold: '#0F1B3D',
      inkOnCoral: '#0F1B3D',
      inkOnViolet: '#FFFFFF',
      focusRing: '#FFCF4A',
      backdrop: 'rgba(8, 14, 34, 0.72)',
      hairline: 'rgba(245, 247, 255, 0.14)',
      hairlineStrong: 'rgba(245, 247, 255, 0.24)',
      ambientGlowA: 'rgba(123, 108, 255, 0.14)',
      ambientGlowB: 'rgba(61, 220, 151, 0.08)',
      cardDimOverlay: 'rgba(15, 27, 61, 0.24)',
      slotFill: 'rgba(15, 27, 61, 0.28)',
      slotDashedBorder: 'rgba(169, 182, 224, 0.42)',
    },
    radii: SHARED_RADII,
    spacing: SHARED_SPACING,
    shadows: {
      card: '0 6px 14px rgba(0, 0, 0, 0.28)',
      cardExposed:
        '0 0 0 2px rgba(245, 247, 255, 0.78), 0 0 14px rgba(123, 108, 255, 0.42), 0 6px 14px rgba(0, 0, 0, 0.28)',
      buttonPrimary:
        '0 5px 0 rgba(0, 0, 0, 0.30), 0 10px 22px rgba(0, 0, 0, 0.26)',
      buttonPrimaryPressed:
        '0 2px 0 rgba(0, 0, 0, 0.30), 0 4px 10px rgba(0, 0, 0, 0.22)',
      panel: '0 16px 36px rgba(0, 0, 0, 0.36)',
      logoText: '0 4px 14px rgba(15, 27, 61, 0.65)',
      winTitle:
        '0 0 24px rgba(255, 207, 74, 0.44), 0 2px 10px rgba(15, 27, 61, 0.65)',
    },
    motion: SHARED_MOTION,
  },
  daylight: {
    colors: {
      bgTop: '#EAF1FF',
      bgBottom: '#FFF6E8',
      surface: '#FFFFFF',
      surfaceRaised: '#F4F7FF',
      targetSurface: '#FFFFFF',
      lockBadgeBg: '#FFFFFF',
      text: '#1E2A4A',
      textMuted: '#56648A',
      coral: '#FF6B4A',
      mint: '#1FAF73',
      gold: '#E5A800',
      goldGlow: 'rgba(229, 168, 0, 0.42)',
      violet: '#7B6CFF',
      danger: '#FF5C7A',
      cardFace: '#FFFDF7',
      cardInk: '#1E2A4A',
      cardOuterBorder: '#364672',
      cardInnerBorder: 'rgba(30, 42, 74, 0.16)',
      inkOnAccent: '#1E2A4A',
      inkOnMint: '#1E2A4A',
      inkOnGold: '#1E2A4A',
      inkOnCoral: '#1E2A4A',
      inkOnViolet: '#FFFFFF',
      focusRing: '#005FCC',
      backdrop: 'rgba(18, 28, 56, 0.44)',
      hairline: 'rgba(30, 42, 74, 0.12)',
      hairlineStrong: 'rgba(30, 42, 74, 0.24)',
      ambientGlowA: 'rgba(123, 108, 255, 0.10)',
      ambientGlowB: 'rgba(31, 175, 115, 0.08)',
      cardDimOverlay: 'rgba(30, 42, 74, 0.16)',
      slotFill: 'rgba(30, 42, 74, 0.06)',
      slotDashedBorder: 'rgba(30, 42, 74, 0.28)',
    },
    radii: SHARED_RADII,
    spacing: SHARED_SPACING,
    shadows: {
      card: '0 4px 12px rgba(30, 42, 74, 0.14)',
      cardExposed:
        '0 0 0 2px rgba(30, 42, 74, 0.36), 0 0 12px rgba(123, 108, 255, 0.24), 0 6px 14px rgba(30, 42, 74, 0.16)',
      buttonPrimary:
        '0 5px 0 rgba(30, 42, 74, 0.20), 0 10px 20px rgba(30, 42, 74, 0.16)',
      buttonPrimaryPressed:
        '0 2px 0 rgba(30, 42, 74, 0.20), 0 4px 10px rgba(30, 42, 74, 0.12)',
      panel: '0 14px 32px rgba(30, 42, 74, 0.16)',
      logoText: '0 4px 14px rgba(30, 42, 74, 0.18)',
      winTitle:
        '0 0 20px rgba(229, 168, 0, 0.35), 0 2px 8px rgba(30, 42, 74, 0.18)',
    },
    motion: SHARED_MOTION,
  },
  aurora: {
    colors: {
      bgTop: '#082032',
      bgBottom: '#133B4D',
      surface: '#17485E',
      surfaceRaised: '#1F5A73',
      targetSurface: 'rgba(6, 22, 34, 0.78)',
      lockBadgeBg: 'rgba(6, 22, 34, 0.88)',
      text: '#F0FBFF',
      textMuted: '#99C7D8',
      coral: '#FF7B54',
      mint: '#3FE3A7',
      gold: '#FFD452',
      goldGlow: 'rgba(255, 212, 82, 0.52)',
      violet: '#8B7BFF',
      danger: '#FF5E7E',
      cardFace: '#FFFDF7',
      cardInk: '#082032',
      cardOuterBorder: 'rgba(8, 32, 50, 0.24)',
      cardInnerBorder: 'rgba(8, 32, 50, 0.14)',
      inkOnAccent: '#082032',
      inkOnMint: '#082032',
      inkOnGold: '#082032',
      inkOnCoral: '#082032',
      inkOnViolet: '#FFFFFF',
      focusRing: '#FFD452',
      backdrop: 'rgba(5, 18, 28, 0.74)',
      hairline: 'rgba(240, 251, 255, 0.14)',
      hairlineStrong: 'rgba(240, 251, 255, 0.26)',
      ambientGlowA: 'rgba(63, 227, 167, 0.16)',
      ambientGlowB: 'rgba(139, 123, 255, 0.12)',
      cardDimOverlay: 'rgba(8, 32, 50, 0.24)',
      slotFill: 'rgba(8, 32, 50, 0.30)',
      slotDashedBorder: 'rgba(153, 199, 216, 0.44)',
    },
    radii: SHARED_RADII,
    spacing: SHARED_SPACING,
    shadows: {
      card: '0 6px 14px rgba(0, 0, 0, 0.28)',
      cardExposed:
        '0 0 0 2px rgba(240, 251, 255, 0.78), 0 0 14px rgba(63, 227, 167, 0.42), 0 6px 14px rgba(0, 0, 0, 0.28)',
      buttonPrimary:
        '0 5px 0 rgba(0, 0, 0, 0.30), 0 10px 22px rgba(0, 0, 0, 0.26)',
      buttonPrimaryPressed:
        '0 2px 0 rgba(0, 0, 0, 0.30), 0 4px 10px rgba(0, 0, 0, 0.22)',
      panel: '0 16px 36px rgba(0, 0, 0, 0.36)',
      logoText: '0 4px 14px rgba(8, 32, 50, 0.65)',
      winTitle:
        '0 0 24px rgba(255, 212, 82, 0.44), 0 2px 10px rgba(8, 32, 50, 0.65)',
    },
    motion: SHARED_MOTION,
  },
  ember: {
    colors: {
      bgTop: '#24142C',
      bgBottom: '#421C36',
      surface: '#4F2341',
      surfaceRaised: '#632D52',
      targetSurface: 'rgba(22, 10, 28, 0.76)',
      lockBadgeBg: 'rgba(22, 10, 28, 0.88)',
      text: '#FFF5F7',
      textMuted: '#D6B0C6',
      coral: '#FF785A',
      mint: '#42DDA0',
      gold: '#FFD154',
      goldGlow: 'rgba(255, 209, 84, 0.55)',
      violet: '#9A82FF',
      danger: '#FF5C7A',
      cardFace: '#FFFDF7',
      cardInk: '#24142C',
      cardOuterBorder: 'rgba(36, 20, 44, 0.24)',
      cardInnerBorder: 'rgba(36, 20, 44, 0.14)',
      inkOnAccent: '#24142C',
      inkOnMint: '#24142C',
      inkOnGold: '#24142C',
      inkOnCoral: '#24142C',
      inkOnViolet: '#FFFFFF',
      focusRing: '#FFD154',
      backdrop: 'rgba(18, 8, 24, 0.74)',
      hairline: 'rgba(255, 245, 247, 0.14)',
      hairlineStrong: 'rgba(255, 245, 247, 0.26)',
      ambientGlowA: 'rgba(255, 120, 90, 0.16)',
      ambientGlowB: 'rgba(255, 209, 84, 0.10)',
      cardDimOverlay: 'rgba(36, 20, 44, 0.24)',
      slotFill: 'rgba(36, 20, 44, 0.30)',
      slotDashedBorder: 'rgba(214, 176, 198, 0.44)',
    },
    radii: SHARED_RADII,
    spacing: SHARED_SPACING,
    shadows: {
      card: '0 6px 14px rgba(0, 0, 0, 0.30)',
      cardExposed:
        '0 0 0 2px rgba(255, 245, 247, 0.78), 0 0 14px rgba(255, 120, 90, 0.42), 0 6px 14px rgba(0, 0, 0, 0.30)',
      buttonPrimary:
        '0 5px 0 rgba(0, 0, 0, 0.30), 0 10px 22px rgba(0, 0, 0, 0.26)',
      buttonPrimaryPressed:
        '0 2px 0 rgba(0, 0, 0, 0.30), 0 4px 10px rgba(0, 0, 0, 0.22)',
      panel: '0 16px 36px rgba(0, 0, 0, 0.38)',
      logoText: '0 4px 14px rgba(36, 20, 44, 0.65)',
      winTitle:
        '0 0 24px rgba(255, 209, 84, 0.44), 0 2px 10px rgba(36, 20, 44, 0.65)',
    },
    motion: SHARED_MOTION,
  },
};

export const tokens = THEMES.midnight;

function toCssVarMap(themeTokens: ThemeTokens): Record<string, string> {
  return {
    '--md-bg-top': themeTokens.colors.bgTop,
    '--md-bg-bottom': themeTokens.colors.bgBottom,
    '--md-surface': themeTokens.colors.surface,
    '--md-surface-raised': themeTokens.colors.surfaceRaised,
    '--md-target-surface': themeTokens.colors.targetSurface,
    '--md-lock-badge-bg': themeTokens.colors.lockBadgeBg,
    '--md-text': themeTokens.colors.text,
    '--md-text-muted': themeTokens.colors.textMuted,
    '--md-coral': themeTokens.colors.coral,
    '--md-mint': themeTokens.colors.mint,
    '--md-gold': themeTokens.colors.gold,
    '--md-gold-glow': themeTokens.colors.goldGlow,
    '--md-violet': themeTokens.colors.violet,
    '--md-danger': themeTokens.colors.danger,
    '--md-card-face': themeTokens.colors.cardFace,
    '--md-card-ink': themeTokens.colors.cardInk,
    '--md-card-outer-border': themeTokens.colors.cardOuterBorder,
    '--md-card-inner-border': themeTokens.colors.cardInnerBorder,
    '--md-ink-on-accent': themeTokens.colors.inkOnAccent,
    '--md-ink-on-mint': themeTokens.colors.inkOnMint,
    '--md-ink-on-gold': themeTokens.colors.inkOnGold,
    '--md-ink-on-coral': themeTokens.colors.inkOnCoral,
    '--md-ink-on-violet': themeTokens.colors.inkOnViolet,
    '--md-focus-ring': themeTokens.colors.focusRing,
    '--md-backdrop': themeTokens.colors.backdrop,
    '--md-hairline': themeTokens.colors.hairline,
    '--md-hairline-strong': themeTokens.colors.hairlineStrong,
    '--md-ambient-glow-a': themeTokens.colors.ambientGlowA,
    '--md-ambient-glow-b': themeTokens.colors.ambientGlowB,
    '--md-card-dim': themeTokens.colors.cardDimOverlay,
    '--md-slot-fill': themeTokens.colors.slotFill,
    '--md-slot-border': themeTokens.colors.slotDashedBorder,
    '--md-radius-sm': `${themeTokens.radii.sm}px`,
    '--md-radius-md': `${themeTokens.radii.md}px`,
    '--md-radius-lg': `${themeTokens.radii.lg}px`,
    '--md-radius-pill': `${themeTokens.radii.pill}px`,
    '--md-space-1': `${themeTokens.spacing[1]}px`,
    '--md-space-2': `${themeTokens.spacing[2]}px`,
    '--md-space-3': `${themeTokens.spacing[3]}px`,
    '--md-space-4': `${themeTokens.spacing[4]}px`,
    '--md-space-6': `${themeTokens.spacing[6]}px`,
    '--md-space-8': `${themeTokens.spacing[8]}px`,
    '--md-shadow-card': themeTokens.shadows.card,
    '--md-shadow-card-exposed': themeTokens.shadows.cardExposed,
    '--md-shadow-button': themeTokens.shadows.buttonPrimary,
    '--md-shadow-button-pressed': themeTokens.shadows.buttonPrimaryPressed,
    '--md-shadow-panel': themeTokens.shadows.panel,
    '--md-shadow-logo': themeTokens.shadows.logoText,
    '--md-shadow-win-title': themeTokens.shadows.winTitle,
    '--md-press-ms': `${themeTokens.motion.pressMs}ms`,
  };
}

export function resolveTheme(
  preference: ThemePreference,
  proUnlocked = true
): ThemeId {
  if (preference === 'midnight' || preference === 'daylight') {
    return preference;
  }
  if (preference === 'aurora' || preference === 'ember') {
    return proUnlocked ? preference : 'midnight';
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches
      ? 'daylight'
      : 'midnight';
  }
  return 'midnight';
}

export function applyThemeTokens(
  theme: ThemeId = 'midnight',
  colorBlindMode: ColorBlindMode = 'standard',
  largeNumerals = false
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const cssVars = toCssVarMap(THEMES[theme]);

  if (colorBlindMode === 'colorblind') {
    // Okabe-Ito-inspired colour-blind safe tiers: Blue / Orange / Magenta
    cssVars['--md-mint'] = '#2A7DE1';
    cssVars['--md-gold'] = '#F28C28';
    cssVars['--md-coral'] = '#C2185B';
    cssVars['--md-gold-glow'] = 'rgba(242, 140, 40, 0.50)';
    cssVars['--md-ink-on-mint'] = '#FFFFFF';
    cssVars['--md-ink-on-gold'] = '#111827';
    cssVars['--md-ink-on-coral'] = '#FFFFFF';
    cssVars['--md-ink-on-accent'] = '#FFFFFF';
  } else if (colorBlindMode === 'high_contrast') {
    const isLight = theme === 'daylight';
    cssVars['--md-bg-top'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-bg-bottom'] = isLight ? '#F2F2F2' : '#000000';
    cssVars['--md-surface'] = isLight ? '#FFFFFF' : '#0A0A0A';
    cssVars['--md-surface-raised'] = isLight ? '#F5F5F5' : '#141414';
    cssVars['--md-target-surface'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-lock-badge-bg'] = '#FFFFFF';
    cssVars['--md-text'] = isLight ? '#000000' : '#FFFFFF';
    cssVars['--md-text-muted'] = isLight ? '#1F1F1F' : '#E5E5E5';
    cssVars['--md-card-face'] = '#FFFFFF';
    cssVars['--md-card-ink'] = '#000000';
    cssVars['--md-card-outer-border'] = '#000000';
    cssVars['--md-card-inner-border'] = '#000000';
    cssVars['--md-mint'] = isLight ? '#000000' : '#FFFFFF';
    cssVars['--md-gold'] = isLight ? '#000000' : '#FFE600';
    cssVars['--md-coral'] = isLight ? '#000000' : '#FFFFFF';
    cssVars['--md-violet'] = isLight ? '#000000' : '#FFFFFF';
    cssVars['--md-danger'] = isLight ? '#B00020' : '#FF4D6D';
    cssVars['--md-ink-on-accent'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-ink-on-mint'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-ink-on-gold'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-ink-on-coral'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-ink-on-violet'] = isLight ? '#FFFFFF' : '#000000';
    cssVars['--md-focus-ring'] = isLight ? '#000000' : '#FFE600';
    cssVars['--md-hairline'] = isLight
      ? 'rgba(0, 0, 0, 0.45)'
      : 'rgba(255, 255, 255, 0.45)';
    cssVars['--md-hairline-strong'] = isLight ? '#000000' : '#FFFFFF';
    cssVars['--md-slot-fill'] = isLight
      ? 'rgba(0, 0, 0, 0.08)'
      : 'rgba(255, 255, 255, 0.10)';
    cssVars['--md-slot-border'] = isLight ? '#000000' : '#FFFFFF';
    cssVars['--md-card-dim'] = 'rgba(0, 0, 0, 0.34)';
    cssVars['--md-shadow-card-exposed'] = isLight
      ? '0 0 0 3px #000000, 0 4px 10px rgba(0, 0, 0, 0.25)'
      : '0 0 0 3px #FFFFFF, 0 4px 12px rgba(0, 0, 0, 0.65)';
  }

  for (const [name, value] of Object.entries(cssVars)) {
    root.style.setProperty(name, value);
  }
  root.dataset.theme = theme;
  root.dataset.colorMode = colorBlindMode;
  root.dataset.largeNumerals = String(largeNumerals);
  root.classList.toggle('md-high-contrast', colorBlindMode === 'high_contrast');
  root.classList.toggle('md-large-numerals', largeNumerals);
  root.style.colorScheme = theme === 'daylight' ? 'light' : 'dark';
}

applyThemeTokens('midnight');
