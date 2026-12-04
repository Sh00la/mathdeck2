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
  SAVE_CHANGED_EVENT,
  loadSave,
  updateSavedSettings,
  type GameSettings,
} from './save';

interface SettingsContextValue {
  settings: GameSettings;
  resolvedTheme: ThemeId;
  proUnlocked: boolean;
  updateSettings: (patch: Partial<GameSettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  resolvedTheme: 'midnight',
  proUnlocked: false,
  updateSettings: () => {},
});

function applySettingsSideEffects(
  settings: GameSettings,
  syncAudio: boolean,
  proUnlocked: boolean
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
  const resolved = resolveTheme(settings.theme, proUnlocked);
  applyThemeTokens(resolved, settings.colorBlindMode, settings.largeNumerals);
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
  const [proUnlocked, setProUnlocked] = useState<boolean>(
    () => loadSave().economy.proUnlocked
  );
  const [resolvedTheme, setResolvedTheme] = useState<ThemeId>(() => {
    const initial = loadSave();
    return resolveTheme(initial.settings.theme, initial.economy.proUnlocked);
  });

  useEffect(() => {
    const syncFromSave = () => {
      const saved = loadSave();
      setProUnlocked(saved.economy.proUnlocked);
      setSettings(saved.settings);
    };
    window.addEventListener(SAVE_CHANGED_EVENT, syncFromSave);
    return () => {
      window.removeEventListener(SAVE_CHANGED_EVENT, syncFromSave);
    };
  }, []);

  useEffect(() => {
    setResolvedTheme(applySettingsSideEffects(settings, syncAudio, proUnlocked));
  }, [settings, syncAudio, proUnlocked]);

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
      const nextResolved = resolveTheme('auto', proUnlocked);
      applyThemeTokens(
        nextResolved,
        settings.colorBlindMode,
        settings.largeNumerals
      );
      setResolvedTheme(nextResolved);
    };

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange);
      return () => media.removeEventListener('change', handleChange);
    }
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, [
    settings.theme,
    settings.colorBlindMode,
    settings.largeNumerals,
    proUnlocked,
  ]);

  const updateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      const next = updateSavedSettings(patch);
      const nextPro = loadSave().economy.proUnlocked;
      const nextResolved = applySettingsSideEffects(next, syncAudio, nextPro);
      setProUnlocked(nextPro);
      setResolvedTheme(nextResolved);
      setSettings(next);
    },
    [syncAudio]
  );

  const value = useMemo(
    () => ({ settings, resolvedTheme, proUnlocked, updateSettings }),
    [settings, resolvedTheme, proUnlocked, updateSettings]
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
