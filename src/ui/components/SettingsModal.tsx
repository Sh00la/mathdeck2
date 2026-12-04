import { useState } from 'react';
import {
  Eye,
  Lock,
  Music,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { playSfx } from '../../audio';
import { resetProgress } from '../../state/save';
import { useSettings } from '../../state/settingsStore';
import type { ColorBlindMode, ThemePreference } from '../../theme';
import { Button } from './Button';
import { FairPlayModal } from './FairPlayModal';
import { Modal } from './Modal';
import { Panel } from './Panel';

const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'midnight', label: 'Midnight' },
  { value: 'daylight', label: 'Daylight' },
  { value: 'auto', label: 'Auto' },
];

const PRO_THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'aurora', label: 'Aurora' },
  { value: 'ember', label: 'Ember' },
];

const COLOR_BLIND_OPTIONS: readonly { value: ColorBlindMode; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'colorblind', label: 'Colour-blind safe' },
  { value: 'high_contrast', label: 'High contrast' },
];

export interface SettingsPanelContentProps {
  onBack?: () => void;
  onRequestReset?: () => void;
  onOpenShop?: () => void;
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
  icon,
}: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-[var(--md-space-3)] px-[var(--md-space-4)] py-[var(--md-space-3)]">
      <div className="flex min-w-0 items-center gap-[var(--md-space-3)]">
        <span className="shrink-0 text-[var(--md-text-muted)]" aria-hidden="true">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-[var(--md-text)]">
            {label}
          </p>
          <p className="text-xs text-[var(--md-text-muted)]">{description}</p>
        </div>
      </div>

      <Button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        variant={checked ? 'secondary' : 'surface'}
        size="sm"
        onClick={onToggle}
        className="min-w-[64px]"
      >
        {checked ? 'On' : 'Off'}
      </Button>
    </div>
  );
}

export function ResetProgressConfirmContent({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex flex-col gap-[var(--md-space-4)]">
      <p className="text-sm leading-relaxed text-[var(--md-text-muted)]">
        This will erase all Quest stars, unlocked worlds, best move records, and
        saved coins. Your audio and theme settings will be kept.
      </p>
      <div className="flex flex-col gap-[var(--md-space-2)]">
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            resetProgress();
            onConfirm();
          }}
          className="w-full"
        >
          Reset everything
        </Button>
        <Button
          variant="surface"
          size="md"
          onClick={onCancel}
          className="w-full"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function SettingsPanelContent({
  onBack,
  onRequestReset,
  onOpenShop,
}: SettingsPanelContentProps) {
  const { settings, proUnlocked, updateSettings } = useSettings();
  const [inlineConfirmOpen, setInlineConfirmOpen] = useState(false);
  const [fairPlayOpen, setFairPlayOpen] = useState(false);

  if (inlineConfirmOpen) {
    return (
      <ResetProgressConfirmContent
        onCancel={() => setInlineConfirmOpen(false)}
        onConfirm={() => setInlineConfirmOpen(false)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-[var(--md-space-3)]">
      {/* Theme Selector */}
      <Panel
        raised
        className="flex flex-col gap-[var(--md-space-2)] px-[var(--md-space-4)] py-[var(--md-space-3)]"
      >
        <div className="flex items-center gap-[var(--md-space-2)] text-sm">
          <Palette className="h-4 w-4 text-[var(--md-violet)]" aria-hidden="true" />
          <span className="font-display font-semibold text-[var(--md-text)]">
            Theme
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Theme"
          className="grid grid-cols-3 gap-[var(--md-space-1)] rounded-[var(--md-radius-md)] border border-[var(--md-hairline)] bg-[var(--md-surface)] p-[var(--md-space-1)]"
        >
          {THEME_OPTIONS.map((option) => {
            const active = settings.theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  playSfx('tap');
                  updateSettings({ theme: option.value });
                }}
                className={`min-h-[44px] cursor-pointer rounded-[var(--md-radius-sm)] px-[var(--md-space-2)] py-1.5 text-center font-display text-xs font-bold leading-tight transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] min-[375px]:text-sm ${
                  active
                    ? 'bg-[var(--md-violet)] text-[var(--md-ink-on-violet)] shadow-[var(--md-shadow-card)]'
                    : 'text-[var(--md-text-muted)] hover:text-[var(--md-text)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-[var(--md-space-1)] rounded-[var(--md-radius-md)] border border-[var(--md-hairline)] bg-[var(--md-surface)] p-[var(--md-space-1)]">
          {PRO_THEME_OPTIONS.map((option) => {
            const active = proUnlocked && settings.theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-label={
                  proUnlocked
                    ? `${option.label} Pro theme`
                    : `${option.label} theme (Pro)`
                }
                onClick={() => {
                  playSfx('tap');
                  if (proUnlocked) {
                    updateSettings({ theme: option.value });
                  } else if (onOpenShop) {
                    onOpenShop();
                  }
                }}
                className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[var(--md-radius-sm)] px-[var(--md-space-2)] py-1.5 text-center font-display text-xs font-bold leading-tight transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] ${
                  active
                    ? 'bg-[var(--md-violet)] text-[var(--md-ink-on-violet)] shadow-[var(--md-shadow-card)]'
                    : 'text-[var(--md-text-muted)] hover:text-[var(--md-text)]'
                }`}
              >
                {!proUnlocked && (
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{option.label}</span>
                {!proUnlocked && (
                  <span className="text-[10px] uppercase text-[var(--md-gold)]">
                    Pro
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Colour-blind Mode Selector */}
      <Panel
        raised
        className="flex flex-col gap-[var(--md-space-2)] px-[var(--md-space-4)] py-[var(--md-space-3)]"
      >
        <div className="flex items-center gap-[var(--md-space-2)] text-sm">
          <Eye className="h-4 w-4 text-[var(--md-mint)]" aria-hidden="true" />
          <span className="font-display font-semibold text-[var(--md-text)]">
            Colour-blind mode
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Colour-blind mode"
          className="grid grid-cols-1 gap-[var(--md-space-1)] rounded-[var(--md-radius-md)] border border-[var(--md-hairline)] bg-[var(--md-surface)] p-[var(--md-space-1)] min-[380px]:grid-cols-3"
        >
          {COLOR_BLIND_OPTIONS.map((option) => {
            const active = settings.colorBlindMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  playSfx('tap');
                  updateSettings({ colorBlindMode: option.value });
                }}
                className={`min-h-[44px] cursor-pointer rounded-[var(--md-radius-sm)] px-[var(--md-space-2)] py-1.5 text-center font-display text-xs font-bold leading-tight transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] ${
                  active
                    ? 'bg-[var(--md-violet)] text-[var(--md-ink-on-violet)] shadow-[var(--md-shadow-card)]'
                    : 'text-[var(--md-text-muted)] hover:text-[var(--md-text)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Volume Sliders */}
      <Panel
        raised
        className="divide-y divide-[var(--md-hairline)] overflow-hidden"
      >
        <label className="flex flex-col gap-[var(--md-space-1)] px-[var(--md-space-4)] py-[var(--md-space-3)]">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-[var(--md-space-2)] font-display font-semibold text-[var(--md-text)]">
              <Music className="h-4 w-4 text-[var(--md-mint)]" aria-hidden="true" />
              Music
            </span>
            <span className="font-display text-xs font-bold tabular-nums text-[var(--md-text-muted)]">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={settings.musicVolume}
            aria-label="Music volume"
            onChange={(e) =>
              updateSettings({ musicVolume: Number(e.target.value) })
            }
            className="h-8 w-full cursor-pointer accent-[var(--md-mint)]"
          />
        </label>

        <label className="flex flex-col gap-[var(--md-space-1)] px-[var(--md-space-4)] py-[var(--md-space-3)]">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-[var(--md-space-2)] font-display font-semibold text-[var(--md-text)]">
              <Volume2 className="h-4 w-4 text-[var(--md-gold)]" aria-hidden="true" />
              Sound effects
            </span>
            <span className="font-display text-xs font-bold tabular-nums text-[var(--md-text-muted)]">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={settings.sfxVolume}
            aria-label="Sound effects volume"
            onChange={(e) =>
              updateSettings({ sfxVolume: Number(e.target.value) })
            }
            className="h-8 w-full cursor-pointer accent-[var(--md-gold)]"
          />
        </label>
      </Panel>

      {/* Toggles */}
      <Panel
        raised
        className="divide-y divide-[var(--md-hairline)] overflow-hidden"
      >
        <ToggleRow
          label="Mute all"
          description={settings.muted ? 'All audio muted' : 'Audio active'}
          checked={settings.muted}
          onToggle={() => updateSettings({ muted: !settings.muted })}
          icon={
            settings.muted ? (
              <VolumeX className="h-4 w-4 text-[var(--md-coral)]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[var(--md-mint)]" />
            )
          }
        />
        <ToggleRow
          label="Haptics"
          description={
            settings.hapticsEnabled ? 'Vibration feedback on' : 'Vibration off'
          }
          checked={settings.hapticsEnabled}
          onToggle={() =>
            updateSettings({ hapticsEnabled: !settings.hapticsEnabled })
          }
          icon={<Smartphone className="h-4 w-4" />}
        />
        <ToggleRow
          label="Reduce motion"
          description={
            settings.reduceMotion
              ? 'Animations minimized'
              : 'Full spring animations'
          }
          checked={settings.reduceMotion}
          onToggle={() =>
            updateSettings({ reduceMotion: !settings.reduceMotion })
          }
          icon={<Sparkles className="h-4 w-4" />}
        />
        <ToggleRow
          label="Large numerals"
          description="30% bigger numbers and bold corners"
          checked={settings.largeNumerals}
          onToggle={() =>
            updateSettings({ largeNumerals: !settings.largeNumerals })
          }
          icon={<Type className="h-4 w-4" />}
        />
      </Panel>

      {/* Test sound, Reset progress & optional back button */}
      <div className="flex flex-col gap-[var(--md-space-2)]">
        <Button
          variant="secondary"
          size="md"
          soundOnClick={false}
          onClick={() => playSfx('clear')}
          className="w-full"
        >
          Test sound
        </Button>
        <Button
          variant="surface"
          size="md"
          onClick={() => {
            if (onRequestReset) {
              onRequestReset();
            } else {
              setInlineConfirmOpen(true);
            }
          }}
          className="w-full text-[var(--md-coral)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset progress
        </Button>
        {onBack && (
          <Button
            variant="surface"
            size="md"
            onClick={onBack}
            className="w-full"
          >
            Back
          </Button>
        )}
      </div>

      <Button
        variant="surface"
        size="sm"
        onClick={() => setFairPlayOpen(true)}
        className="w-full"
      >
        <ShieldCheck
          className="h-4 w-4 text-[var(--md-mint)]"
          aria-hidden="true"
        />
        Fair-Play Pledge
      </Button>

      <FairPlayModal
        open={fairPlayOpen}
        onClose={() => setFairPlayOpen(false)}
      />
    </div>
  );
}

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenShop?: () => void;
}

export function SettingsModal({
  open,
  onClose,
  onOpenShop,
}: SettingsModalProps) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  return (
    <>
      <Modal
        open={open && !confirmResetOpen}
        onClose={onClose}
        title="Settings"
      >
        <SettingsPanelContent
          onRequestReset={() => setConfirmResetOpen(true)}
          onOpenShop={
            onOpenShop
              ? () => {
                  onClose();
                  onOpenShop();
                }
              : undefined
          }
        />
      </Modal>
      <Modal
        open={open && confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Reset progress?"
      >
        <ResetProgressConfirmContent
          onCancel={() => setConfirmResetOpen(false)}
          onConfirm={() => {
            setConfirmResetOpen(false);
            onClose();
          }}
        />
      </Modal>
    </>
  );
}
