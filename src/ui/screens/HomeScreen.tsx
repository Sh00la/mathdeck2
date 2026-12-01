import { useState } from 'react';
import { Lock, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { Button, IconButton, Modal, Panel } from '../components';
import { loadSave, writeSave } from '../../state/save';

interface HomeScreenProps {
  onPlay: () => void;
}

interface FannedLogoCard {
  value: number;
  accentBgClass: string;
  accentBorderClass: string;
  transformClass: string;
}

const FANNED_CARDS: FannedLogoCard[] = [
  {
    value: 7,
    accentBgClass: 'bg-[var(--md-coral)]',
    accentBorderClass: 'border-[var(--md-coral)]',
    transformClass: '-rotate-12 -translate-x-10 translate-y-2 z-0',
  },
  {
    value: 3,
    accentBgClass: 'bg-[var(--md-mint)]',
    accentBorderClass: 'border-[var(--md-mint)]',
    transformClass: 'rotate-0 -translate-y-2 z-[1]',
  },
  {
    value: 10,
    accentBgClass: 'bg-[var(--md-gold)]',
    accentBorderClass: 'border-[var(--md-gold)]',
    transformClass: 'rotate-12 translate-x-10 translate-y-2 z-0',
  },
];

const LOCKED_MODES = ['Daily', 'Zen', 'Learn'] as const;

export function HomeScreen({ onPlay }: HomeScreenProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => loadSave().soundEnabled);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    const current = loadSave();
    writeSave({ ...current, soundEnabled: next });
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <header className="flex items-center justify-end">
        <IconButton
          aria-label="Settings"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings className="h-5 w-5" />
        </IconButton>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-[var(--md-space-8)] py-[var(--md-space-6)]">
        <div className="md-logo-float flex flex-col items-center">
          <div
            aria-hidden="true"
            className="relative flex h-20 w-56 items-end justify-center"
          >
            {FANNED_CARDS.map((card) => (
              <div
                key={card.value}
                className={`absolute bottom-0 flex h-24 w-16 flex-col rounded-[var(--md-radius-md)] bg-[var(--md-card-face)] p-[4px] shadow-[var(--md-shadow-card)] ${card.transformClass}`}
              >
                <div
                  className={`flex h-full w-full flex-col items-center justify-start rounded-[10px] border-2 p-[4px] ${card.accentBorderClass}`}
                >
                  <span
                    className={`flex h-9 w-full items-center justify-center rounded-[6px] font-display text-2xl leading-none font-bold tabular-nums text-[var(--md-ink-on-accent)] ${card.accentBgClass}`}
                  >
                    {card.value}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <h1 className="md-logo-outline relative z-10 -mt-5 text-center font-display text-5xl font-bold tracking-tight text-[var(--md-text)] sm:text-6xl">
            Mathdeck
          </h1>
          <p className="mt-[var(--md-space-2)] text-center text-sm font-semibold text-[var(--md-text-muted)]">
            Math solitaire · Sum cards to clear the board
          </p>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-[360px] flex-col gap-[var(--md-space-3)] pb-[var(--md-space-4)]">
        <Button
          variant="primary"
          size="lg"
          onClick={onPlay}
          className="w-full"
        >
          <Play className="h-5 w-5 fill-current" />
          Play
        </Button>

        <div className="grid grid-cols-3 gap-[var(--md-space-2)]">
          {LOCKED_MODES.map((mode) => (
            <Button
              key={mode}
              variant="surface"
              size="sm"
              disabled
              className="w-full px-[var(--md-space-2)] text-xs sm:text-sm"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{mode}</span>
            </Button>
          ))}
        </div>
      </footer>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Settings"
      >
        <div className="flex flex-col gap-[var(--md-space-4)]">
          <Panel
            raised
            className="flex items-center justify-between gap-[var(--md-space-4)] p-[var(--md-space-4)]"
          >
            <div className="flex items-center gap-[var(--md-space-3)]">
              {soundEnabled ? (
                <Volume2 className="h-5 w-5 text-[var(--md-mint)]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-5 w-5 text-[var(--md-text-muted)]" aria-hidden="true" />
              )}
              <div>
                <p className="font-display text-base font-semibold text-[var(--md-text)]">
                  Sound Effects
                </p>
                <p className="text-xs text-[var(--md-text-muted)]">
                  {soundEnabled ? 'Enabled' : 'Muted'}
                </p>
              </div>
            </div>

            <Button
              variant={soundEnabled ? 'secondary' : 'surface'}
              size="sm"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? 'On' : 'Off'}
            </Button>
          </Panel>

          <Panel
            raised
            className="p-[var(--md-space-4)]"
          >
            <p className="font-display text-sm font-semibold text-[var(--md-gold)]">
              Fair-Play Pledge
            </p>
            <p className="mt-[var(--md-space-1)] text-sm leading-relaxed text-[var(--md-text-muted)]">
              No ads during a level, and every puzzle is verified solvable without boosters.
            </p>
          </Panel>
        </div>
      </Modal>
    </div>
  );
}
