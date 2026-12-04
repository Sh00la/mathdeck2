import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  Flame,
  Play,
  Share2,
  Snowflake,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { playSfx } from '../../audio';
import { BOOSTER_PRICES } from '../../config/economy';
import {
  getDailyDifficultyConfig,
  getDailyWeekdayLabel,
  getEffectiveStreak,
  getNextDailyUnlockInfo,
  getPuzzleNumber,
  getRecentDailyCalendar,
  getUtcDateKey,
} from '../../game/daily';
import {
  loadSave,
  purchaseStreakFreeze,
  SAVE_CHANGED_EVENT,
} from '../../state/save';
import {
  Button,
  CoinIcon,
  DailyResultScreen,
  IconButton,
  Panel,
} from '../components';

export interface DailyScreenProps {
  onBackHome: () => void;
  onPlayDaily: (dateKey: number, isPractice: boolean) => void;
  onOpenShop?: () => void;
}

export function DailyScreen({
  onBackHome,
  onPlayDaily,
  onOpenShop,
}: DailyScreenProps) {
  const [todayKey, setTodayKey] = useState(() => getUtcDateKey());
  const [unlockInfo, setUnlockInfo] = useState(() => getNextDailyUnlockInfo());
  const [dailySave, setDailySave] = useState(() => loadSave().daily);
  const [coins, setCoins] = useState(() => loadSave().coins);
  const [freezeNotice, setFreezeNotice] = useState<'none' | 'bought' | 'low_coins'>('none');
  const [resultModalOpen, setResultModalOpen] = useState(false);

  useEffect(() => {
    const syncSave = () => {
      const save = loadSave();
      setDailySave(save.daily);
      setCoins(save.coins);
    };
    window.addEventListener('focus', syncSave);
    window.addEventListener(SAVE_CHANGED_EVENT, syncSave);
    return () => {
      window.removeEventListener('focus', syncSave);
      window.removeEventListener(SAVE_CHANGED_EVENT, syncSave);
    };
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const nextKey = getUtcDateKey(now);
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
      setUnlockInfo(getNextDailyUnlockInfo(now));
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const puzzleNumber = getPuzzleNumber(todayKey);
  const weekdayLabel = getDailyWeekdayLabel(todayKey);
  const difficulty = getDailyDifficultyConfig(todayKey);
  const currentStreak = getEffectiveStreak(dailySave, todayKey);
  const calendarDays = getRecentDailyCalendar(dailySave, todayKey, 14);
  const todayResult = dailySave.results[String(todayKey)] ?? null;
  const hasScoredAttempt = Boolean(todayResult?.won && todayResult?.scoredAttempted);

  return (
    <div className="flex min-h-dvh w-full flex-col gap-[var(--md-space-4)] px-[var(--md-space-4)] py-[var(--md-space-6)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-[var(--md-space-3)]">
        <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
          <IconButton
            aria-label="Back to home"
            onClick={() => {
              playSfx('tap');
              onBackHome();
            }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold leading-tight text-[var(--md-text)]">
              Daily Deck
            </h1>
            <p className="text-xs leading-snug font-semibold tabular-nums text-[var(--md-text-muted)]">
              Daily #{puzzleNumber} · {weekdayLabel} · {difficulty.label}
            </p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-[var(--md-space-4)] pb-[var(--md-space-6)]">
        {/* Countdown & Today Card */}
        <Panel
          raised
          className="flex flex-col gap-[var(--md-space-4)] p-[var(--md-space-4)]"
        >
          <div className="flex items-center justify-between gap-[var(--md-space-2)] border-b border-[var(--md-hairline)] pb-[var(--md-space-3)]">
            <div className="flex items-center gap-[var(--md-space-2)]">
              <CalendarDays
                className="h-5 w-5 shrink-0 text-[var(--md-gold)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                  Daily #{puzzleNumber}
                </p>
                <p className="text-xs font-medium text-[var(--md-text-muted)]">
                  {weekdayLabel} · {difficulty.label}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="flex items-center justify-end gap-1 font-display text-sm font-bold tabular-nums text-[var(--md-text)]">
                <Clock
                  className="h-3.5 w-3.5 shrink-0 text-[var(--md-text-muted)]"
                  aria-hidden="true"
                />
                {unlockInfo.countdownText}
              </p>
              <p className="text-[11px] font-medium text-[var(--md-text-muted)]">
                Next at {unlockInfo.localUnlockTimeText} local
              </p>
            </div>
          </div>

          {!hasScoredAttempt ? (
            <div className="flex flex-col gap-[var(--md-space-3)]">
              <p className="text-xs leading-relaxed font-medium text-[var(--md-text-muted)]">
                Win today&apos;s board to record your scored attempt and extend your streak. After winning, you can practise today&apos;s board as many times as you like.
              </p>
              <Button
                variant="primary"
                size="lg"
                onClick={() => onPlayDaily(todayKey, false)}
                className="w-full"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                Play Daily #{puzzleNumber}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-[var(--md-space-3)]">
              <div className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-display text-base font-bold text-[var(--md-text)]">
                    {todayResult?.won ? 'Completed!' : 'Scored attempt finished'}
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-[var(--md-text-muted)]">
                    {todayResult?.movesUsed ?? 0} / {todayResult?.par ?? 0} moves · Best streak {todayResult?.bestStreak ?? 0}
                  </p>
                </div>
                <div
                  aria-label={`${todayResult?.stars ?? 0} of 3 stars`}
                  className="flex items-center gap-1"
                >
                  {[1, 2, 3].map((slot) => (
                    <Star
                      key={slot}
                      aria-hidden="true"
                      className={`h-5 w-5 ${
                        slot <= (todayResult?.stars ?? 0)
                          ? 'fill-[var(--md-gold)] text-[var(--md-gold)]'
                          : 'fill-[var(--md-slot-fill)] text-[var(--md-slot-border)]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-[var(--md-space-2)]">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setResultModalOpen(true)}
                  className="w-full"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  View Result & Share
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => onPlayDaily(todayKey, true)}
                  className="w-full"
                >
                  Practise Today&apos;s Board
                </Button>
              </div>
            </div>
          )}
        </Panel>

        {/* Streak & 14-Day Mini Calendar */}
        <Panel
          raised
          className="flex flex-col gap-[var(--md-space-4)] p-[var(--md-space-4)]"
        >
          <div className="grid grid-cols-3 gap-[var(--md-space-2)] text-center">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1 font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                <Flame
                  aria-hidden="true"
                  className={`h-5 w-5 ${
                    currentStreak > 0
                      ? 'fill-[var(--md-coral)] text-[var(--md-coral)]'
                      : 'text-[var(--md-text-muted)]'
                  }`}
                />
                <span>{currentStreak}</span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--md-text-muted)]">
                Current streak
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1 font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                <Trophy
                  aria-hidden="true"
                  className="h-5 w-5 text-[var(--md-gold)]"
                />
                <span>{dailySave.longestStreak}</span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--md-text-muted)]">
                Longest streak
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1 font-display text-2xl font-bold tabular-nums text-[var(--md-text)]">
                <Snowflake
                  aria-hidden="true"
                  className="h-5 w-5 text-[var(--md-violet)]"
                />
                <span>
                  {dailySave.streakFreezes}/{BOOSTER_PRICES.streakFreezeMaxStack}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--md-text-muted)]">
                Streak freezes
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-[var(--md-space-2)] rounded-[var(--md-radius-md)] border border-[var(--md-hairline)] bg-[var(--md-surface)] px-[var(--md-space-3)] py-[var(--md-space-2)]">
            <div className="flex items-center justify-between gap-[var(--md-space-2)]">
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-[var(--md-text)]">
                  Buy Streak Freeze
                </p>
                <p className="text-[11px] text-[var(--md-text-muted)]">
                  Saves a Daily streak once (stack up to{' '}
                  {BOOSTER_PRICES.streakFreezeMaxStack})
                </p>
              </div>
              <Button
                variant="surface"
                size="sm"
                disabled={
                  dailySave.streakFreezes >= BOOSTER_PRICES.streakFreezeMaxStack
                }
                onClick={() => {
                  const res = purchaseStreakFreeze();
                  setDailySave(res.save.daily);
                  setCoins(res.save.coins);
                  if (res.ok) {
                    playSfx('coin');
                    setFreezeNotice('bought');
                  } else if (res.reason === 'insufficient_coins') {
                    setFreezeNotice('low_coins');
                  }
                }}
                className="shrink-0 tabular-nums"
              >
                <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                {dailySave.streakFreezes >= BOOSTER_PRICES.streakFreezeMaxStack
                  ? 'Full'
                  : BOOSTER_PRICES.streakFreeze}
              </Button>
            </div>

            {freezeNotice === 'low_coins' && (
              <div className="flex items-center justify-between gap-[var(--md-space-2)] border-t border-[var(--md-hairline)] pt-[var(--md-space-2)] text-xs">
                <span className="text-[var(--md-text-muted)] tabular-nums">
                  Need {BOOSTER_PRICES.streakFreeze} coins (have {coins}).
                </span>
                {onOpenShop && (
                  <Button variant="secondary" size="sm" onClick={onOpenShop}>
                    Get coins
                  </Button>
                )}
              </div>
            )}
            {freezeNotice === 'bought' && (
              <p className="border-t border-[var(--md-hairline)] pt-[var(--md-space-2)] text-xs font-semibold text-[var(--md-mint)]">
                Streak Freeze added!
              </p>
            )}
          </div>

          <div className="h-px bg-[var(--md-hairline)]" />

          <div className="flex flex-col gap-[var(--md-space-2)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-text-muted)]">
              <span>Last 14 days</span>
              <span>UTC Daily</span>
            </div>

            <div
              aria-label="14-day daily streak calendar"
              className="grid grid-cols-7 gap-[var(--md-space-2)]"
            >
              {calendarDays.map((day) => {
                const cellClass =
                  day.status === 'won'
                    ? 'border-[var(--md-mint)] bg-[var(--md-mint)]/18 text-[var(--md-text)]'
                    : day.status === 'frozen'
                      ? 'border-[var(--md-violet)] bg-[var(--md-violet)]/18 text-[var(--md-text)]'
                      : day.status === 'attempted'
                        ? 'border-[var(--md-coral)] bg-[var(--md-coral)]/14 text-[var(--md-text)]'
                        : day.isToday
                          ? 'border-[var(--md-gold)] bg-[var(--md-surface)] text-[var(--md-text)]'
                          : 'border-[var(--md-hairline)] bg-[var(--md-slot-fill)] text-[var(--md-text-muted)]';

                return (
                  <div
                    key={day.dateKey}
                    aria-label={`${day.dateKey}: ${day.status}`}
                    className={`flex flex-col items-center justify-between gap-0.5 rounded-[var(--md-radius-sm)] border px-1 py-1.5 text-center ${cellClass}`}
                  >
                    <span className="text-[10px] leading-none font-semibold text-[var(--md-text-muted)]">
                      {day.weekdayShort}
                    </span>
                    <span className="font-display text-xs leading-none font-bold tabular-nums">
                      {day.dayOfMonth}
                    </span>
                    <span className="flex h-3.5 items-center justify-center">
                      {day.status === 'won' ? (
                        <Check
                          aria-hidden="true"
                          className="h-3 w-3 text-[var(--md-mint)]"
                        />
                      ) : day.status === 'frozen' ? (
                        <Snowflake
                          aria-hidden="true"
                          className="h-3 w-3 text-[var(--md-violet)]"
                        />
                      ) : day.status === 'attempted' ? (
                        <X
                          aria-hidden="true"
                          className="h-3 w-3 text-[var(--md-coral)]"
                        />
                      ) : day.isToday ? (
                        <span
                          aria-hidden="true"
                          className="text-[10px] leading-none font-bold text-[var(--md-gold)]"
                        >
                          •
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="text-[10px] leading-none opacity-40"
                        >
                          –
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      </main>

      <DailyResultScreen
        open={resultModalOpen}
        result={todayResult}
        subtitle={`${weekdayLabel} · ${difficulty.label}`}
        animateReveal={false}
        onPractice={() => {
          setResultModalOpen(false);
          onPlayDaily(todayKey, true);
        }}
        onClose={() => setResultModalOpen(false)}
      />
    </div>
  );
}
