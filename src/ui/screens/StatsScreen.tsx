import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Crown,
  Flame,
  Leaf,
  Lock,
  Star,
  Zap,
} from 'lucide-react';
import { playSfx } from '../../audio';
import { getUtcDateKey } from '../../game/daily';
import {
  LEVELS_PER_WORLD,
  QUEST_WORLDS,
  getWorldCompletedCount,
  getWorldStars,
} from '../../game/worlds';
import {
  SAVE_CHANGED_EVENT,
  getProDailyHintsRemaining,
  loadSave,
  type SaveData,
} from '../../state/save';
import { Button, CoinIcon, IconButton, Panel } from '../components';

export interface StatsScreenProps {
  onBack: () => void;
  onOpenShop: () => void;
}

export function StatsScreen({ onBack, onOpenShop }: StatsScreenProps) {
  const [save, setSave] = useState<SaveData>(() => loadSave());

  useEffect(() => {
    const syncSave = () => setSave(loadSave());
    window.addEventListener('focus', syncSave);
    window.addEventListener(SAVE_CHANGED_EVENT, syncSave);
    return () => {
      window.removeEventListener('focus', syncSave);
      window.removeEventListener(SAVE_CHANGED_EVENT, syncSave);
    };
  }, []);

  let questStars = 0;
  let questCompleted = 0;
  for (const world of QUEST_WORLDS) {
    questStars += getWorldStars(save.quest, world.worldIndex);
    questCompleted += getWorldCompletedCount(save.quest, world.worldIndex);
  }
  const totalQuestLevels = QUEST_WORLDS.length * LEVELS_PER_WORLD;
  const totalQuestStars = totalQuestLevels * 3;
  const dailyWins = Object.values(save.daily.results).filter((r) => r.won).length;
  const proHintsLeft = getProDailyHintsRemaining(save, getUtcDateKey());

  return (
    <div className="flex min-h-dvh w-full flex-col gap-[var(--md-space-4)] px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <header className="flex items-center justify-between gap-[var(--md-space-3)]">
        <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
          <IconButton
            aria-label="Back"
            onClick={() => {
              playSfx('tap');
              onBack();
            }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold leading-tight break-words text-[var(--md-text)]">
              Stats
            </h1>
            <p className="text-xs font-semibold text-[var(--md-text-muted)]">
              {save.economy.proUnlocked ? 'Pro Lifetime Active' : 'Pro Feature'}
            </p>
          </div>
        </div>
        <Crown
          aria-hidden="true"
          className={`h-6 w-6 shrink-0 ${
            save.economy.proUnlocked
              ? 'text-[var(--md-gold)]'
              : 'text-[var(--md-text-muted)]'
          }`}
        />
      </header>

      <main className="flex flex-1 flex-col gap-[var(--md-space-4)] pb-[var(--md-space-6)]">
        {!save.economy.proUnlocked ? (
          <Panel className="flex flex-col items-center gap-[var(--md-space-4)] p-[var(--md-space-6)] text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--md-violet)]/20 text-[var(--md-violet)]">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--md-text)]">
                Unlock Stats with Pro
              </h2>
              <p className="mt-[var(--md-space-2)] text-sm leading-relaxed text-[var(--md-text-muted)]">
                Pro (Lifetime) unlocks your full Quest, Daily, Zen, Pair Rush,
                and booster statistics, plus all themes and a daily-hint bundle.
              </p>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={onOpenShop}
              className="w-full"
            >
              <Crown className="h-4 w-4" aria-hidden="true" />
              View Pro in Shop
            </Button>
          </Panel>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-[var(--md-space-3)]">
              <Panel raised className="flex flex-col gap-1 p-[var(--md-space-4)]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-text-muted)]">
                  <Star className="h-4 w-4 text-[var(--md-gold)]" aria-hidden="true" />
                  <span>Quest Stars</span>
                </div>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                  {questStars}
                  <span className="text-sm font-semibold text-[var(--md-text-muted)]">
                    {' '}
                    / {totalQuestStars}
                  </span>
                </p>
                <p className="text-xs tabular-nums text-[var(--md-text-muted)]">
                  {questCompleted} / {totalQuestLevels} levels cleared
                </p>
              </Panel>

              <Panel raised className="flex flex-col gap-1 p-[var(--md-space-4)]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-text-muted)]">
                  <Flame className="h-4 w-4 text-[var(--md-coral)]" aria-hidden="true" />
                  <span>Daily Streak</span>
                </div>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                  {save.daily.longestStreak}
                  <span className="text-sm font-semibold text-[var(--md-text-muted)]">
                    {' '}
                    best
                  </span>
                </p>
                <p className="text-xs tabular-nums text-[var(--md-text-muted)]">
                  {dailyWins} daily boards won
                </p>
              </Panel>

              <Panel raised className="flex flex-col gap-1 p-[var(--md-space-4)]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-text-muted)]">
                  <Leaf className="h-4 w-4 text-[var(--md-mint)]" aria-hidden="true" />
                  <span>Zen Mode</span>
                </div>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                  {save.zen.totalCompleted}
                </p>
                <p className="text-xs text-[var(--md-text-muted)]">
                  Calm boards completed
                </p>
              </Panel>

              <Panel raised className="flex flex-col gap-1 p-[var(--md-space-4)]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-text-muted)]">
                  <Zap className="h-4 w-4 text-[var(--md-gold)]" aria-hidden="true" />
                  <span>Pair Rush</span>
                </div>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                  {save.pairRush.bestScore}
                </p>
                <p className="text-xs tabular-nums text-[var(--md-text-muted)]">
                  {save.pairRush.gamesPlayed} sprints played
                </p>
              </Panel>
            </div>

            <Panel
              raised
              className="flex flex-col gap-[var(--md-space-3)] p-[var(--md-space-4)]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3
                    aria-hidden="true"
                    className="h-4 w-4 text-[var(--md-violet)]"
                  />
                  <h2 className="font-display text-sm font-bold text-[var(--md-text)]">
                    Economy & Boosters
                  </h2>
                </div>
                <div className="flex items-center gap-1 font-display text-sm font-bold tabular-nums text-[var(--md-text)]">
                  <CoinIcon className="h-4 w-4" />
                  <span>{save.coins}</span>
                </div>
              </div>

              <div className="divide-y divide-[var(--md-hairline)] text-xs">
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--md-text-muted)]">
                    Pro daily hints left today
                  </span>
                  <span className="font-display font-bold tabular-nums text-[var(--md-mint)]">
                    {proHintsLeft}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--md-text-muted)]">
                    Paid hints used
                  </span>
                  <span className="font-display font-bold tabular-nums text-[var(--md-text)]">
                    {save.economy.boostersUsed.hintsPaid}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--md-text-muted)]">
                    Extra rewinds used
                  </span>
                  <span className="font-display font-bold tabular-nums text-[var(--md-text)]">
                    {save.economy.boostersUsed.extraRewinds}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--md-text-muted)]">
                    +3 Moves boosters used
                  </span>
                  <span className="font-display font-bold tabular-nums text-[var(--md-text)]">
                    {save.economy.boostersUsed.plusThreeMoves}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--md-text-muted)]">
                    Streak freezes purchased
                  </span>
                  <span className="font-display font-bold tabular-nums text-[var(--md-text)]">
                    {save.economy.boostersUsed.streakFreezesPurchased}
                  </span>
                </div>
              </div>
            </Panel>
          </>
        )}
      </main>
    </div>
  );
}
