import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MotionConfig } from 'motion/react';
import { setVolumes } from '../audio';
import {
  applyThemeTokens,
  resolveTheme,
  type ThemeId,
} from '../theme';
import { setHapticsEnabled } from '../ui/haptics';
import {
  DEFAULT_SETTINGS,
  loadSave,
  updateSavedSettings,
  type GameSettings,
} from './save';

interface SettingsContextValue {
  settings: GameSettings;
  resolvedTheme: ThemeId;
  updateSettings: (patch: Partial<GameSettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  resolvedTheme: 'midnight',
  updateSettings: () => {},
});

function applySettingsSideEffects(
  settings: GameSettings,
  syncAudio: boolean
): ThemeId {
  if (syncAudio) {
    setVolumes({
      music: settings.musicVolume,
      sfx: settings.sfxVolume,
      muted: settings.muted,
    });
  }
  setHapticsEnabled(settings.hapticsEnabled);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle(
      'md-reduce-motion',
      settings.reduceMotion
    );
  }
  const resolved = resolveTheme(settings.theme);
  applyThemeTokens(resolved);
  return resolved;
}

export function SettingsProvider({
  children,
  syncAudio = true,
}: {
  children: ReactNode;
  syncAudio?: boolean;
}) {
  const [settings, setSettings] = useState<GameSettings>(
    () => loadSave().settings
  );
  const [resolvedTheme, setResolvedTheme] = useState<ThemeId>(() =>
    resolveTheme(loadSave().settings.theme)
  );

  useEffect(() => {
    setResolvedTheme(applySettingsSideEffects(settings, syncAudio));
  }, [settings, syncAudio]);

  // Listen for OS color-scheme changes when Theme is set to "auto"
  useEffect(() => {
    if (
      settings.theme !== 'auto' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = () => {
      const nextResolved = resolveTheme('auto');
      applyThemeTokens(nextResolved);
      setResolvedTheme(nextResolved);
    };

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange);
      return () => media.removeEventListener('change', handleChange);
    }
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, [settings.theme]);

  const updateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      const next = updateSavedSettings(patch);
      const nextResolved = applySettingsSideEffects(next, syncAudio);
      setResolvedTheme(nextResolved);
      setSettings(next);
    },
    [syncAudio]
  );

  const value = useMemo(
    () => ({ settings, resolvedTheme, updateSettings }),
    [settings, resolvedTheme, updateSettings]
  );

  return (
    <SettingsContext.Provider value={value}>
      <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
        {children}
      </MotionConfig>
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
