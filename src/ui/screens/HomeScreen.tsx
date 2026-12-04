import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Flame,
  Leaf,
  Play,
  Settings,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import { getEffectiveStreak, getUtcDateKey } from '../../game/daily';
import { Button, CoinIcon, IconButton, SettingsModal } from '../components';
import { loadSave, SAVE_CHANGED_EVENT } from '../../state/save';

interface HomeScreenProps {
  onPlay: () => void;
  onDaily: () => void;
  onZen: () => void;
  onPairRush: () => void;
  onLearn: () => void;
  onShop?: () => void;
  onStats?: () => void;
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

export function HomeScreen({
  onPlay,
  onDaily,
  onZen,
  onPairRush,
  onLearn,
  onShop,
  onStats,
}: HomeScreenProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [coins, setCoins] = useState(() => loadSave().coins);
  const [dailyStreak, setDailyStreak] = useState(() =>
    getEffectiveStreak(loadSave().daily, getUtcDateKey())
  );

  useEffect(() => {
    const syncSave = () => {
      const save = loadSave();
      setCoins(save.coins);
      setDailyStreak(getEffectiveStreak(save.daily, getUtcDateKey()));
    };
    syncSave();
    window.addEventListener('focus', syncSave);
    window.addEventListener(SAVE_CHANGED_EVENT, syncSave);
    return () => {
      window.removeEventListener('focus', syncSave);
      window.removeEventListener(SAVE_CHANGED_EVENT, syncSave);
    };
  }, []);

  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <header className="flex items-center justify-between gap-[var(--md-space-3)]">
        <div className="flex items-center gap-[var(--md-space-4)]">
          <button
            type="button"
            onClick={onShop}
            disabled={!onShop}
            aria-label={`Coins: ${coins}`}
            className={`flex min-h-[44px] items-center gap-[var(--md-space-2)] rounded-[var(--md-radius-sm)] px-1 transition-transform duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] ${
              onShop ? 'cursor-pointer active:scale-95' : ''
            }`}
          >
            <CoinIcon className="h-6 w-6 shrink-0" />
            <span className="font-display text-lg font-bold tabular-nums text-[var(--md-text)]">
              {coins}
            </span>
          </button>

          <button
            type="button"
            onClick={onDaily}
            aria-label={`Daily streak: ${dailyStreak} days`}
            className="flex min-h-[44px] cursor-pointer items-center gap-[var(--md-space-1)] rounded-[var(--md-radius-sm)] px-1 transition-transform duration-150 active:scale-95 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)]"
          >
            <Flame
              aria-hidden="true"
              className={`h-5 w-5 shrink-0 ${
                dailyStreak > 0
                  ? 'fill-[var(--md-coral)] text-[var(--md-coral)]'
                  : 'text-[var(--md-text-muted)]'
              }`}
            />
            <span className="font-display text-lg font-bold tabular-nums text-[var(--md-text)]">
              {dailyStreak}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-[var(--md-space-1)]">
          {onStats && (
            <IconButton aria-label="Stats" onClick={onStats}>
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          )}
          <IconButton
            aria-label="Settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        </div>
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
                className={`absolute bottom-0 flex h-24 w-16 flex-col rounded-[var(--md-radius-md)] border-2 border-[var(--md-card-outer-border)] bg-[var(--md-card-face)] p-[4px] shadow-[var(--md-shadow-card)] ${card.transformClass}`}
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
          <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          Play
        </Button>

        <div className="grid grid-cols-2 gap-[var(--md-space-2)]">
          <Button
            variant="surface"
            size="sm"
            onClick={onDaily}
            className="w-full px-[var(--md-space-2)] text-xs sm:text-sm"
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Daily</span>
          </Button>
          <Button
            variant="surface"
            size="sm"
            onClick={onZen}
            className="w-full px-[var(--md-space-2)] text-xs sm:text-sm"
          >
            <Leaf className="h-3.5 w-3.5 shrink-0 text-[var(--md-mint)]" aria-hidden="true" />
            <span>Zen</span>
          </Button>
          <Button
            variant="surface"
            size="sm"
            onClick={onPairRush}
            className="w-full px-[var(--md-space-2)] text-xs sm:text-sm"
          >
            <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--md-gold)]" aria-hidden="true" />
            <span>Pair Rush</span>
          </Button>
          <Button
            variant="surface"
            size="sm"
            onClick={onLearn}
            className="w-full px-[var(--md-space-2)] text-xs sm:text-sm"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Learn</span>
          </Button>
        </div>

        {onShop && (
          <Button
            variant="secondary"
            size="md"
            onClick={onShop}
            className="w-full"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Shop</span>
          </Button>
        )}
      </footer>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenShop={onShop}
      />
    </div>
  );
}
