import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ChevronRight,
  Crown,
  Home,
  LayoutGrid,
  Lock,
  Settings,
  Star,
} from 'lucide-react';
import { playSfx } from '../../audio';
import {
  getCurrentLevelInWorld,
  getCurrentQuestTarget,
  getQuestWorld,
  getWorldCompletedCount,
  getWorldStars,
  isLevelUnlocked,
  isWorldUnlocked,
  LEVELS_PER_WORLD,
  QUEST_WORLDS,
  UNLOCK_WORLD_THRESHOLD,
  type QuestSave,
  type QuestWorldDefinition,
} from '../../game/worlds';
import { loadSave, SAVE_CHANGED_EVENT } from '../../state/save';
import { useSettings } from '../../state/settingsStore';
import type { WorldId } from '../../theme';
import { CoinIcon, IconButton, Panel, SettingsModal } from '../components';

export interface QuestScreenProps {
  initialWorldIndex?: number | null;
  onBackHome: () => void;
  onSelectLevel: (worldIndex: number, levelNumber: number) => void;
  onWorldChange?: (world: WorldId, accentColor?: string) => void;
}

const NODE_ROW_HEIGHT = 96;
const PATH_TOP_PADDING = 44;
const PATH_CENTER_X = 160;
const PATH_AMPLITUDE_X = 76;

function getNodeX(levelNumber: number): number {
  if (levelNumber === LEVELS_PER_WORLD) return PATH_CENTER_X;
  const angle = ((levelNumber - 1) / 2.2) * Math.PI;
  return PATH_CENTER_X + Math.sin(angle) * PATH_AMPLITUDE_X;
}

function getNodeY(levelNumber: number): number {
  return PATH_TOP_PADDING + (levelNumber - 1) * NODE_ROW_HEIGHT;
}

function buildConnectorSegments(
  questSave: QuestSave,
  worldIndex: number
): Array<{ d: string; unlocked: boolean; key: number }> {
  const segments: Array<{ d: string; unlocked: boolean; key: number }> = [];
  for (let lvl = 1; lvl < LEVELS_PER_WORLD; lvl++) {
    const x1 = getNodeX(lvl);
    const y1 = getNodeY(lvl);
    const x2 = getNodeX(lvl + 1);
    const y2 = getNodeY(lvl + 1);
    const midY = (y1 + y2) / 2;
    const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
    const unlocked = isLevelUnlocked(questSave, worldIndex, lvl + 1);
    segments.push({ d, unlocked, key: lvl });
  }
  return segments;
}

function WorldCard({
  world,
  questSave,
  isCurrentWorld,
  onSelect,
}: {
  world: QuestWorldDefinition;
  questSave: QuestSave;
  isCurrentWorld: boolean;
  onSelect: () => void;
}) {
  const unlocked = isWorldUnlocked(questSave, world.worldIndex);
  const completedCount = getWorldCompletedCount(questSave, world.worldIndex);
  const starsEarned = getWorldStars(questSave, world.worldIndex);
  const maxStars = LEVELS_PER_WORLD * 3;
  const progressPct = Math.round((starsEarned / maxStars) * 100);
  const prevWorld =
    world.worldIndex > 1 ? getQuestWorld(world.worldIndex - 1) : null;

  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={() => {
        if (!unlocked) return;
        playSfx('tap');
        onSelect();
      }}
      aria-label={
        unlocked
          ? `World ${world.worldIndex}: ${world.name}, ${starsEarned} of ${maxStars} stars`
          : `World ${world.worldIndex}: ${world.name}, locked`
      }
      className={`group relative w-full text-left transition-transform duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] ${
        unlocked
          ? 'cursor-pointer active:scale-[0.985]'
          : 'cursor-not-allowed opacity-70'
      }`}
    >
      <Panel
        raised={unlocked}
        className={`relative overflow-hidden p-[var(--md-space-4)] transition-colors duration-150 ${
          isCurrentWorld && unlocked
            ? 'border-[var(--md-gold)]'
            : ''
        }`}
      >
        {/* Left accent strip */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1.5"
          style={{
            backgroundColor: unlocked
              ? world.accentColor
              : 'var(--md-hairline-strong)',
          }}
        />

        <div className="flex items-start justify-between gap-[var(--md-space-3)] pl-[var(--md-space-2)]">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-[var(--md-space-2)]">
              <span
                className="font-display text-xs font-bold tracking-wide uppercase"
                style={{
                  color: unlocked ? world.accentColor : 'var(--md-text-muted)',
                }}
              >
                World {world.worldIndex}
              </span>
              {isCurrentWorld && unlocked && (
                <span className="rounded-[var(--md-radius-sm)] bg-[var(--md-gold)] px-1.5 py-0.5 font-display text-[10px] leading-none font-bold text-[var(--md-ink-on-accent)]">
                  Current
                </span>
              )}
            </div>

            <h2 className="mt-0.5 font-display text-lg leading-tight font-bold break-words text-[var(--md-text)]">
              {world.name}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--md-text-muted)]">
              {unlocked
                ? world.subtitle
                : prevWorld
                  ? `Complete ${UNLOCK_WORLD_THRESHOLD} levels in ${prevWorld.name} to unlock`
                  : 'Locked'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-[var(--md-space-2)] pt-1">
            {unlocked ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-hairline)] bg-[var(--md-surface)] text-[var(--md-text)] transition-transform group-hover:translate-x-0.5">
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </span>
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-hairline)] bg-[var(--md-surface)] text-[var(--md-text-muted)]">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-[var(--md-space-3)] pl-[var(--md-space-2)]">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="flex items-center gap-1 text-[var(--md-text)]">
              <Star
                aria-hidden="true"
                className="h-3.5 w-3.5 fill-[var(--md-gold)] text-[var(--md-gold)]"
              />
              {starsEarned} / {maxStars}
            </span>
            <span className="text-[var(--md-text-muted)]">
              {completedCount} / {LEVELS_PER_WORLD} levels
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-[var(--md-radius-pill)] bg-[var(--md-slot-fill)]">
            <div
              className="h-full rounded-[var(--md-radius-pill)] transition-[width] duration-300 motion-reduce:transition-none"
              style={{
                width: `${progressPct}%`,
                backgroundColor: unlocked
                  ? world.accentColor
                  : 'var(--md-hairline-strong)',
              }}
            />
          </div>
        </div>
      </Panel>
    </button>
  );
}

export function QuestScreen({
  initialWorldIndex = null,
  onBackHome,
  onSelectLevel,
  onWorldChange,
}: QuestScreenProps) {
  const [save, setSave] = useState(() => loadSave());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const currentTarget = useMemo(
    () => getCurrentQuestTarget(save.quest),
    [save.quest]
  );

  const [selectedWorldIndex, setSelectedWorldIndex] = useState<number | null>(
    () => {
      if (
        initialWorldIndex &&
        isWorldUnlocked(loadSave().quest, initialWorldIndex)
      ) {
        return initialWorldIndex;
      }
      return currentTarget.worldIndex;
    }
  );

  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const currentNodeRef = useRef<HTMLButtonElement | null>(null);
  const lastScrolledWorldRef = useRef<number | null>(null);

  useEffect(() => {
    const syncSave = () => {
      const next = loadSave();
      setSave(next);
      setSelectedWorldIndex((prev) => {
        if (prev === null) return null;
        return isWorldUnlocked(next.quest, prev)
          ? prev
          : getCurrentQuestTarget(next.quest).worldIndex;
      });
    };
    window.addEventListener('focus', syncSave);
    window.addEventListener(SAVE_CHANGED_EVENT, syncSave);
    return () => {
      window.removeEventListener('focus', syncSave);
      window.removeEventListener(SAVE_CHANGED_EVENT, syncSave);
    };
  }, []);

  const activeWorld = useMemo(
    () =>
      selectedWorldIndex !== null ? getQuestWorld(selectedWorldIndex) : null,
    [selectedWorldIndex]
  );

  useEffect(() => {
    const backdropWorld = activeWorld ?? getQuestWorld(currentTarget.worldIndex);
    onWorldChange?.(backdropWorld.backdrop, backdropWorld.accentColor);
  }, [activeWorld, currentTarget.worldIndex, onWorldChange]);

  // Auto-scroll to current playable node when opening a world path
  useEffect(() => {
    if (selectedWorldIndex === null) {
      lastScrolledWorldRef.current = null;
      return;
    }
    if (lastScrolledWorldRef.current === selectedWorldIndex) return;
    lastScrolledWorldRef.current = selectedWorldIndex;

    const timer = window.setTimeout(() => {
      const el = currentNodeRef.current;
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedWorldIndex, reduceMotion]);

  if (activeWorld) {
    const worldIndex = activeWorld.worldIndex;
    const worldStars = getWorldStars(save.quest, worldIndex);
    const worldCompleted = getWorldCompletedCount(save.quest, worldIndex);
    const currentLevelInWorld = getCurrentLevelInWorld(save.quest, worldIndex);
    const nextWorld =
      worldIndex < QUEST_WORLDS.length ? getQuestWorld(worldIndex + 1) : null;
    const nextWorldUnlocked = nextWorld
      ? isWorldUnlocked(save.quest, nextWorld.worldIndex)
      : false;

    const totalSvgHeight =
      PATH_TOP_PADDING * 2 + (LEVELS_PER_WORLD - 1) * NODE_ROW_HEIGHT;
    const segments = buildConnectorSegments(save.quest, worldIndex);

    return (
      <div className="flex min-h-dvh w-full flex-col px-[var(--md-space-4)] pt-[var(--md-space-4)] pb-[var(--md-space-8)]">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 -mx-[var(--md-space-4)] mb-[var(--md-space-4)] border-b border-[var(--md-hairline)] bg-[var(--md-backdrop)] px-[var(--md-space-4)] py-[var(--md-space-3)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-[var(--md-space-2)]">
            <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
              <IconButton
                aria-label="All worlds"
                onClick={() => {
                  playSfx('tap');
                  setSelectedWorldIndex(null);
                }}
              >
                <LayoutGrid className="h-5 w-5" aria-hidden="true" />
              </IconButton>
              <div className="min-w-0">
                <p
                  className="text-[11px] font-bold tracking-wide uppercase"
                  style={{ color: activeWorld.accentColor }}
                >
                  World {worldIndex}
                </p>
                <h1 className="font-display text-lg leading-tight font-bold break-words text-[var(--md-text)]">
                  {activeWorld.name}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-[var(--md-space-2)]">
              <div
                aria-label={`${worldStars} of 90 stars`}
                className="flex items-center gap-1 rounded-[var(--md-radius-pill)] border border-[var(--md-hairline)] bg-[var(--md-surface)] px-2.5 py-1.5 font-display text-xs font-bold tabular-nums text-[var(--md-text)]"
              >
                <Star
                  aria-hidden="true"
                  className="h-3.5 w-3.5 fill-[var(--md-gold)] text-[var(--md-gold)]"
                />
                <span>
                  {worldStars}/{LEVELS_PER_WORLD * 3}
                </span>
              </div>
              <IconButton
                aria-label="Home"
                onClick={() => {
                  playSfx('tap');
                  onBackHome();
                }}
              >
                <Home className="h-5 w-5" aria-hidden="true" />
              </IconButton>
            </div>
          </div>
        </header>

        {/* World Summary Card */}
        <Panel
          raised
          className="mb-[var(--md-space-4)] flex items-center justify-between gap-[var(--md-space-3)] px-[var(--md-space-4)] py-[var(--md-space-3)]"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--md-text)]">
              {activeWorld.subtitle}
            </p>
            <p className="mt-0.5 text-xs text-[var(--md-text-muted)]">
              {nextWorld
                ? nextWorldUnlocked
                  ? `${nextWorld.name} unlocked!`
                  : `${Math.max(0, UNLOCK_WORLD_THRESHOLD - worldCompleted)} more to unlock ${nextWorld.name}`
                : 'Final world · 4 targets & master boards'}
            </p>
          </div>
          <span className="shrink-0 font-display text-sm font-bold tabular-nums text-[var(--md-text)]">
            {worldCompleted}/{LEVELS_PER_WORLD}
          </span>
        </Panel>

        {/* Winding Vertical Level Path */}
        <main
          aria-label={`${activeWorld.name} level path`}
          className="relative mx-auto w-full max-w-[320px]"
          style={{ height: totalSvgHeight }}
        >
          {/* Connector SVG Curve */}
          <svg
            aria-hidden="true"
            viewBox={`0 0 320 ${totalSvgHeight}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {segments.map((seg) => (
              <path
                key={seg.key}
                d={seg.d}
                fill="none"
                stroke={
                  seg.unlocked
                    ? activeWorld.accentColor
                    : 'var(--md-hairline-strong)'
                }
                strokeOpacity={seg.unlocked ? 0.55 : 0.45}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={seg.unlocked ? undefined : '6 8'}
              />
            ))}
          </svg>

          {/* 30 Level Nodes */}
          {Array.from({ length: LEVELS_PER_WORLD }, (_, idx) => {
            const levelNumber = idx + 1;
            const isBoss = levelNumber === LEVELS_PER_WORLD;
            const unlocked = isLevelUnlocked(save.quest, worldIndex, levelNumber);
            const completion = save.quest[worldIndex]?.[levelNumber];
            const isCompleted = Boolean(completion);
            const isCurrent =
              unlocked && !isCompleted && levelNumber === currentLevelInWorld;

            const x = getNodeX(levelNumber);
            const y = getNodeY(levelNumber);
            const nodeSize = isBoss ? 72 : 56;

            return (
              <div
                key={levelNumber}
                style={{
                  left: x,
                  top: y,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div className="relative flex flex-col items-center">
                  {/* Pulsing Halo on Current Node */}
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                        reduceMotion ? '' : 'animate-ping'
                      }`}
                      style={{
                        width: nodeSize + 16,
                        height: nodeSize + 16,
                        backgroundColor: activeWorld.accentColor,
                        opacity: 0.28,
                      }}
                    />
                  )}

                  {/* Crown badge above Boss node */}
                  {isBoss && (
                    <span
                      aria-hidden="true"
                      className="mb-1 flex items-center gap-1 rounded-[var(--md-radius-pill)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase shadow-[var(--md-shadow-card)]"
                      style={{
                        color: unlocked
                          ? 'var(--md-gold)'
                          : 'var(--md-text-muted)',
                      }}
                    >
                      <Crown className="h-3 w-3" />
                      Boss
                    </span>
                  )}

                  <button
                    ref={isCurrent ? currentNodeRef : undefined}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      playSfx('tap');
                      onSelectLevel(worldIndex, levelNumber);
                    }}
                    aria-label={
                      isBoss
                        ? `Boss Level ${levelNumber}${isCompleted ? `, ${completion?.stars} stars` : unlocked ? ', current' : ', locked'}`
                        : `Level ${levelNumber}${isCompleted ? `, ${completion?.stars} stars` : unlocked ? ', current' : ', locked'}`
                    }
                    style={{
                      width: nodeSize,
                      height: nodeSize,
                      backgroundColor: isCompleted
                        ? activeWorld.accentColor
                        : isCurrent
                          ? 'var(--md-surface-raised)'
                          : 'var(--md-surface)',
                      borderColor: isCurrent
                        ? activeWorld.accentColor
                        : isCompleted
                          ? activeWorld.accentColor
                          : 'var(--md-hairline-strong)',
                      color: isCompleted
                        ? 'var(--md-ink-on-accent)'
                        : unlocked
                          ? 'var(--md-text)'
                          : 'var(--md-text-muted)',
                    }}
                    className={`relative z-10 flex flex-col items-center justify-center rounded-full border-3 font-display font-bold tabular-nums shadow-[var(--md-shadow-card)] transition-transform duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-3 focus-visible:outline-[var(--md-focus-ring)] ${
                      isBoss ? 'text-xl' : 'text-lg'
                    } ${
                      unlocked
                        ? 'cursor-pointer hover:scale-105 active:scale-95'
                        : 'cursor-not-allowed opacity-60 grayscale'
                    } ${isCurrent ? 'ring-4 ring-[var(--md-gold)]/35' : ''}`}
                  >
                    {unlocked ? (
                      <>
                        {isBoss && (
                          <Crown
                            aria-hidden="true"
                            className="mb-0.5 h-4 w-4"
                          />
                        )}
                        <span className="leading-none">{levelNumber}</span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-0.5">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="text-xs leading-none">
                          {levelNumber}
                        </span>
                      </div>
                    )}
                  </button>

                  {/* Earned Stars Row under Completed Nodes */}
                  {isCompleted && completion && (
                    <div
                      aria-hidden="true"
                      className="mt-1 flex items-center gap-0.5 rounded-[var(--md-radius-pill)] border border-[var(--md-hairline)] bg-[var(--md-surface-raised)] px-1.5 py-0.5 shadow-[var(--md-shadow-card)]"
                    >
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-3 w-3 ${
                            s <= completion.stars
                              ? 'fill-[var(--md-gold)] text-[var(--md-gold)]'
                              : 'fill-transparent text-[var(--md-text-muted)] opacity-45'
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {isCurrent && (
                    <span className="mt-1 rounded-[var(--md-radius-pill)] bg-[var(--md-gold)] px-2 py-0.5 font-display text-[10px] leading-none font-bold tracking-wide text-[var(--md-ink-on-accent)] shadow-[var(--md-shadow-card)]">
                      Play
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </main>
      </div>
    );
  }

  // World List Overview
  const totalStarsEarned = QUEST_WORLDS.reduce(
    (sum, world) => sum + getWorldStars(save.quest, world.worldIndex),
    0
  );
  const totalMaxStars = QUEST_WORLDS.length * LEVELS_PER_WORLD * 3;

  return (
    <div className="flex min-h-dvh w-full flex-col gap-[var(--md-space-4)] px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <header className="flex items-center justify-between gap-[var(--md-space-3)]">
        <div className="flex items-center gap-[var(--md-space-2)]">
          <IconButton
            aria-label="Back to home"
            onClick={() => {
              playSfx('tap');
              onBackHome();
            }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <div>
            <h1 className="font-display text-2xl font-bold leading-tight text-[var(--md-text)]">
              Quest
            </h1>
            <p className="text-xs font-semibold tabular-nums text-[var(--md-text-muted)]">
              {totalStarsEarned} / {totalMaxStars} stars
            </p>
          </div>
        </div>

        <div className="flex items-center gap-[var(--md-space-2)]">
          <div
            aria-label={`Coins: ${save.coins}`}
            className="flex min-h-[44px] items-center gap-1.5 px-1"
          >
            <CoinIcon className="h-5 w-5 shrink-0" />
            <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
              {save.coins}
            </span>
          </div>
          <IconButton
            aria-label="Settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <main
        aria-label="Quest worlds"
        className="flex flex-col gap-[var(--md-space-3)] pb-[var(--md-space-6)]"
      >
        {QUEST_WORLDS.map((world) => (
          <WorldCard
            key={world.worldIndex}
            world={world}
            questSave={save.quest}
            isCurrentWorld={world.worldIndex === currentTarget.worldIndex}
            onSelect={() => setSelectedWorldIndex(world.worldIndex)}
          />
        ))}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
