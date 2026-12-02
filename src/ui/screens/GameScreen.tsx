import { Component, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  Lock,
  Pause,
  RotateCcw,
  Star,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_PRESETS, type DifficultyId } from '../../game/level';
import { describeRule } from '../../game/rules';
import { GameProvider, useGame } from '../../state/gameStore';
import { Button, Card, IconButton, Modal, Panel, TargetCard } from '../components';

export interface GameScreenProps {
  onBack: () => void;
}

const NOOP = () => {};

export function GameBoard({ onBack }: GameScreenProps) {
  const {
    state,
    seed,
    presetId,
    solverMeta,
    selectedSum,
    selectedWildCount,
    canPark,
    deadEnd,
    stars,
    rejection,
    freeCellRejection,
    showMomentumBonus,
    momentumNoticeNonce,
    activeHint,
    hintDeadEndNotice,
    unlockedCardIds,
    generationError,
    wasteFlipKey,
    toggleCard,
    submitToTarget,
    drawFromStock,
    parkToFreeCell,
    rewind,
    requestHint,
    dismissHintDeadEnd,
    resetLevel,
    regenerateLevel,
  } = useGame();

  const [pauseOpen, setPauseOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState<DifficultyId>(presetId);
  const [draftSeed, setDraftSeed] = useState<string>(String(seed));
  const titleTapTimesRef = useRef<number[]>([]);

  const handleTitleTap = () => {
    const now = Date.now();
    const recent = titleTapTimesRef.current.filter((t) => now - t < 600);
    recent.push(now);
    if (recent.length >= 3) {
      titleTapTimesRef.current = [];
      setDebugOpen((prev) => !prev);
    } else {
      titleTapTimesRef.current = recent;
    }
  };

  if (generationError) {
    return (
      <LevelPrepErrorPanel
        onRetry={() => regenerateLevel(seed + 1, presetId)}
        onBack={onBack}
      />
    );
  }

  const hasSelection = state.selection.length > 0;
  const rejectedCardIds = new Set(rejection?.cardIds ?? []);
  const unlockedCardIdSet = new Set(unlockedCardIds);
  const canRewind = !state.rewindUsed && state.history.length > 0;
  const isHintOnlyDeadEnd = !deadEnd && hintDeadEndNotice;

  const wildLabel = selectedWildCount > 1 ? `${selectedWildCount}×?` : '?';
  const sumDisplay =
    selectedWildCount > 0
      ? selectedSum > 0
        ? `${selectedSum} + ${wildLabel}`
        : wildLabel
      : String(selectedSum);

  const hintedCardIds = new Set<string>(
    activeHint?.move.type === 'clear'
      ? activeHint.move.cardIds
      : activeHint?.move.type === 'park'
        ? [activeHint.move.cardId]
        : []
  );
  const hintedTargetIndex =
    activeHint?.move.type === 'clear' ? activeHint.move.targetIndex : null;
  const hintStock = activeHint?.move.type === 'draw';
  const hintedFreeCellIndex =
    activeHint?.move.type === 'park' ? activeHint.move.cellIndex : null;

  return (
    <div className="flex min-h-dvh w-full flex-col justify-between gap-[var(--md-space-3)] px-[var(--md-space-3)] py-[var(--md-space-4)] min-[375px]:gap-[var(--md-space-4)] min-[375px]:px-[var(--md-space-4)] min-[375px]:py-[var(--md-space-6)]">
      {/* Top Bar */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-[var(--md-space-2)]">
        <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
          <IconButton aria-label="Back to home" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </IconButton>
          <button
            type="button"
            onClick={handleTitleTap}
            className="min-w-0 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)]"
          >
            <h1 className="truncate font-display text-base font-bold text-[var(--md-text)] min-[375px]:text-lg">
              Level {state.levelNumber}
            </h1>
          </button>
        </div>

        <div className="relative flex flex-col items-center text-center">
          <span className="font-display text-2xl leading-none font-bold tabular-nums text-[var(--md-text)] min-[375px]:text-3xl">
            {state.movesLeft}
          </span>
          <span className="mt-[2px] text-[11px] leading-none font-semibold tabular-nums text-[var(--md-text-muted)]">
            Par {state.par}
          </span>
          {showMomentumBonus && (
            <div
              key={momentumNoticeNonce}
              role="status"
              aria-live="polite"
              className="md-momentum-badge pointer-events-none absolute top-0 left-full z-30 ml-[var(--md-space-2)] rounded-[var(--md-radius-pill)] bg-[var(--md-mint)] px-[var(--md-space-2)] py-[2px] font-display text-[11px] leading-tight font-bold whitespace-nowrap text-[var(--md-ink-on-accent)] shadow-[0_0_16px_var(--md-mint)]"
            >
              +1 MOVE
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <IconButton
            aria-label="Pause game"
            onClick={() => setPauseOpen(true)}
          >
            <Pause className="h-5 w-5" />
          </IconButton>
        </div>
      </header>

      {debugOpen && (
        <aside
          aria-label="Debug info"
          className="flex flex-col gap-[var(--md-space-2)] rounded-[var(--md-radius-sm)] border border-[var(--md-hairline-strong)] bg-[var(--md-backdrop)] px-[var(--md-space-3)] py-[var(--md-space-2)] font-mono text-xs text-[var(--md-text)]"
        >
          <p>
            movesLeft: {state.movesLeft} | stock: {state.stock.length} | waste:{' '}
            {state.waste ? state.waste.value : 'empty'} | freeCells: [
            {state.freeCells.map((c) => (c ? c.value : 'empty')).join(', ')}] |
            status: {state.status}
          </p>
          <p>
            par: {solverMeta.par} | solverTime:{' '}
            {solverMeta.elapsedMs.toFixed(1)} ms | nodes:{' '}
            {solverMeta.nodesVisited} | seedUsed: {solverMeta.seedUsed}
          </p>
          <div className="flex flex-wrap items-center gap-[var(--md-space-2)] pt-[var(--md-space-1)] font-sans">
            <label className="flex items-center gap-[var(--md-space-1)] text-xs text-[var(--md-text-muted)]">
              <span>Preset</span>
              <select
                value={draftPreset}
                onChange={(e) => setDraftPreset(e.target.value as DifficultyId)}
                className="rounded-[var(--md-radius-sm)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface)] px-[var(--md-space-2)] py-[4px] text-xs font-semibold text-[var(--md-text)]"
              >
                {(Object.keys(DIFFICULTY_PRESETS) as DifficultyId[]).map(
                  (id) => (
                    <option key={id} value={id}>
                      {DIFFICULTY_PRESETS[id].label}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="flex items-center gap-[var(--md-space-1)] text-xs text-[var(--md-text-muted)]">
              <span>Seed</span>
              <input
                type="number"
                value={draftSeed}
                onChange={(e) => setDraftSeed(e.target.value)}
                className="w-20 rounded-[var(--md-radius-sm)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface)] px-[var(--md-space-2)] py-[4px] text-xs font-semibold tabular-nums text-[var(--md-text)]"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                const parsed = Number.parseInt(draftSeed, 10);
                const nextSeed = Number.isFinite(parsed) ? parsed : 1;
                setDraftSeed(String(nextSeed));
                regenerateLevel(nextSeed, draftPreset);
              }}
              className="cursor-pointer rounded-[var(--md-radius-sm)] bg-[var(--md-coral)] px-[var(--md-space-3)] py-[4px] text-xs font-bold text-[var(--md-ink-on-accent)] hover:brightness-105 active:scale-[0.96]"
            >
              Regenerate
            </button>
          </div>
        </aside>
      )}

      {/* Main Play Area: Running Sum Pill + Targets + Momentum Meter + 6 Columns */}
      <main className="flex flex-1 flex-col gap-[var(--md-space-3)] min-[375px]:gap-[var(--md-space-4)]">
        {/* Running Sum Pill */}
        <div className="flex min-h-[32px] items-center justify-center">
          {hasSelection ? (
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-[var(--md-space-2)] rounded-[var(--md-radius-pill)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] px-[var(--md-space-3)] py-[var(--md-space-1)] shadow-[var(--md-shadow-card)]"
            >
              <span className="text-xs font-semibold text-[var(--md-text)]">
                Sum
              </span>
              <span className="font-display text-base leading-none font-bold tabular-nums text-[var(--md-gold)]">
                {sumDisplay}
              </span>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[var(--md-text-muted)]">
              Select 1–3 cards
            </p>
          )}
        </div>

        {/* Target Row */}
        <section
          aria-label="Target rules"
          className="grid grid-cols-3 gap-[var(--md-space-2)]"
        >
          {state.targets.map((rule, index) => {
            const label = describeRule(rule);
            return (
              <TargetCard
                key={`${index}-${label}`}
                label={label}
                shaking={rejection?.targetIndex === index}
                hinted={hintedTargetIndex === index}
                onClick={() => submitToTarget(index)}
              />
            );
          })}
        </section>

        {/* Three-dot Momentum Streak Meter */}
        <div
          aria-label={`Momentum streak ${state.streak} of 3`}
          className="flex items-center justify-center gap-[var(--md-space-2)]"
        >
          {[0, 1, 2].map((pip) => (
            <span
              key={pip}
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full border transition-[background-color,border-color,box-shadow] duration-150 ${
                pip < state.streak
                  ? 'border-[var(--md-mint)] bg-[var(--md-mint)] shadow-[0_0_8px_var(--md-mint)]'
                  : 'border-[var(--md-hairline-strong)] bg-transparent'
              }`}
            />
          ))}
        </div>

        {/* 6-Column Board */}
        <section
          aria-label="Card columns"
          className="grid grid-cols-6 items-start gap-[var(--md-space-1)] pt-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]"
        >
          {state.columns.map((column, colIndex) => (
            <div key={colIndex} className="flex flex-col">
              {column.length === 0 ? (
                <div
                  aria-label={`Column ${colIndex + 1}, empty`}
                  className="aspect-[3/4] w-full rounded-[var(--md-radius-md)] border border-dashed border-[var(--md-hairline)]"
                />
              ) : (
                column.map((card, cardIndex) => {
                  const isLast = cardIndex === column.length - 1;
                  if (isLast) {
                    const isSelected = state.selection.includes(card.id);
                    const isShaking = rejectedCardIds.has(card.id);
                    const isHinted = hintedCardIds.has(card.id);
                    return (
                      <div
                        key={card.id}
                        className={`relative w-full ${isSelected || isHinted ? 'z-20' : 'z-10'}`}
                      >
                        <Card
                          value={card.value}
                          kind={card.kind}
                          keyId={card.keyId}
                          justUnlocked={unlockedCardIdSet.has(card.id)}
                          exposed
                          selected={isSelected}
                          shaking={isShaking}
                          hinted={isHinted}
                          onClick={() => toggleCard(card.id)}
                        />
                      </div>
                    );
                  }
                  return (
                    <div
                      key={card.id}
                      className="relative h-[16px] w-full overflow-visible min-[375px]:h-[18px]"
                    >
                      <Card
                        value={card.value}
                        kind={card.kind}
                        keyId={card.keyId}
                        justUnlocked={unlockedCardIdSet.has(card.id)}
                        exposed={false}
                      />
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </section>
      </main>

      {/* Bottom Area: Stock + Waste | Free Cells | Utility Icon Buttons */}
      <footer
        aria-label="Stock, free cells, and tools"
        className="flex flex-nowrap items-center justify-between gap-[var(--md-space-1)] pb-[var(--md-space-2)] min-[375px]:gap-[var(--md-space-2)]"
      >
        {/* Left: Stock Pile & Waste Slot */}
        <div className="flex shrink-0 items-center gap-[3px] min-[360px]:gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]">
          {state.stock.length > 0 ? (
            <button
              type="button"
              onClick={drawFromStock}
              aria-label={`Draw from stock pile (${state.stock.length} cards remaining, costs 1 move)`}
              className={`relative flex aspect-[3/4] w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-[var(--md-radius-md)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] p-[3px] shadow-[var(--md-shadow-card)] transition-transform duration-[90ms] ease-out hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] motion-reduce:transition-none motion-reduce:active:scale-100 min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px] ${
                hintStock ? 'md-hint-pulse z-20' : ''
              }`}
            >
              <div className="flex h-full w-full flex-col items-center justify-center rounded-[10px] border-2 border-[var(--md-hairline)] bg-[var(--md-surface)]">
                <span className="font-display text-base leading-none font-bold tabular-nums text-[var(--md-text)] min-[375px]:text-lg">
                  {state.stock.length}
                </span>
              </div>
            </button>
          ) : (
            <div
              aria-label="Stock pile, empty"
              className="flex aspect-[3/4] w-[36px] shrink-0 items-center justify-center rounded-[var(--md-radius-md)] border-2 border-dashed border-[var(--md-slot-border)] bg-[var(--md-slot-fill)] min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]"
            >
              <span className="font-display text-xs font-bold tabular-nums text-[var(--md-text-muted)] min-[375px]:text-sm">
                0
              </span>
            </div>
          )}

          <div className="w-[36px] shrink-0 min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]">
            {state.waste ? (
              <div
                key={wasteFlipKey}
                className={wasteFlipKey > 0 ? 'md-card-flip' : undefined}
              >
                <Card
                  value={state.waste.value}
                  kind={state.waste.kind}
                  keyId={state.waste.keyId}
                  justUnlocked={unlockedCardIdSet.has(state.waste.id)}
                  exposed
                  compactNarrow
                  selected={state.selection.includes(state.waste.id)}
                  shaking={rejectedCardIds.has(state.waste.id)}
                  hinted={hintedCardIds.has(state.waste.id)}
                  onClick={() => toggleCard(state.waste!.id)}
                />
              </div>
            ) : (
              <div
                aria-label="Waste slot, empty"
                className="aspect-[3/4] w-full rounded-[var(--md-radius-md)] border-2 border-dashed border-[var(--md-slot-border)] bg-[var(--md-slot-fill)]"
              />
            )}
          </div>
        </div>

        {/* Centre: 2 Free Cell Slots */}
        <div
          aria-label="Free cell slots"
          className="flex shrink-0 items-center gap-[3px] min-[360px]:gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]"
        >
          {state.freeCells.map((cellCard, index) => {
            const cellIndex = index as 0 | 1;
            const isShaking = freeCellRejection?.cellIndex === cellIndex;
            const isHintedCell = hintedFreeCellIndex === cellIndex;
            return (
              <div
                key={index}
                className="w-[36px] shrink-0 min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]"
              >
                {cellCard ? (
                  <Card
                    value={cellCard.value}
                    kind={cellCard.kind}
                    keyId={cellCard.keyId}
                    justUnlocked={unlockedCardIdSet.has(cellCard.id)}
                    exposed
                    compactNarrow
                    selected={state.selection.includes(cellCard.id)}
                    shaking={rejectedCardIds.has(cellCard.id)}
                    hinted={hintedCardIds.has(cellCard.id)}
                    onClick={() => toggleCard(cellCard.id)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => parkToFreeCell(cellIndex)}
                    aria-label={
                      canPark
                        ? `Park selected card into free cell ${index + 1} (costs 1 move)`
                        : `Free cell ${index + 1}, empty`
                    }
                    className={`flex aspect-[3/4] w-full cursor-pointer items-center justify-center rounded-[var(--md-radius-md)] border-2 border-dashed bg-[var(--md-slot-fill)] transition-[transform,border-color] duration-[90ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                      isShaking
                        ? 'md-shake border-[var(--md-danger)]'
                        : isHintedCell
                          ? 'md-hint-pulse border-[var(--md-mint)]'
                          : canPark
                            ? 'border-[var(--md-mint)]'
                            : 'border-[var(--md-slot-border)]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Hint, Rewind, Boosters */}
        <div className="flex shrink-0 items-center gap-[2px] min-[360px]:gap-[var(--md-space-1)]">
          <IconButton
            aria-label="Hint"
            disabled={state.status !== 'playing'}
            onClick={requestHint}
            className={
              state.status === 'playing'
                ? 'text-[var(--md-gold)]'
                : 'text-[var(--md-text-muted)] opacity-60'
            }
          >
            <Lightbulb className="h-5 w-5" />
          </IconButton>
          <IconButton
            aria-label={
              canRewind
                ? 'Rewind last 5 moves (free once per level)'
                : state.rewindUsed
                  ? 'Rewind locked (already used)'
                  : 'Rewind unavailable'
            }
            disabled={!canRewind}
            onClick={rewind}
            className={
              canRewind
                ? 'text-[var(--md-text)]'
                : 'text-[var(--md-text-muted)] opacity-60'
            }
          >
            {state.rewindUsed ? (
              <Lock className="h-5 w-5" />
            ) : (
              <RotateCcw className="h-5 w-5" />
            )}
          </IconButton>
          <IconButton
            aria-label="Boosters (coming soon)"
            disabled
            className="text-[var(--md-text-muted)]"
          >
            <Zap className="h-5 w-5" />
          </IconButton>
        </div>
      </footer>

      {/* Pause Modal */}
      <Modal
        open={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title="Paused"
      >
        <div className="flex flex-col gap-[var(--md-space-3)]">
          <Button
            variant="primary"
            size="md"
            onClick={() => setPauseOpen(false)}
            className="w-full"
          >
            Resume
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              resetLevel();
              setPauseOpen(false);
            }}
            className="w-full"
          >
            Restart Level
          </Button>
          <Button
            variant="surface"
            size="md"
            onClick={onBack}
            className="w-full"
          >
            Back to Home
          </Button>
        </div>
      </Modal>

      {/* Dead End Modal (SPEC rule 11) & Hint No-Path Notice */}
      <Modal
        open={(deadEnd || hintDeadEndNotice) && state.status === 'playing' && !pauseOpen}
        dismissible={isHintOnlyDeadEnd}
        onClose={isHintOnlyDeadEnd ? dismissHintDeadEnd : NOOP}
        title="No winning path from here"
      >
        <div className="flex flex-col gap-[var(--md-space-4)]">
          <p className="text-sm leading-relaxed text-[var(--md-text-muted)]">
            No winning sequence remains from this board. You can rewind up to 5
            moves or restart the level.
          </p>
          <div className="flex flex-col gap-[var(--md-space-2)]">
            <Button
              variant="primary"
              size="md"
              disabled={!canRewind}
              onClick={rewind}
              className="w-full"
            >
              {canRewind
                ? 'Rewind (Free)'
                : state.rewindUsed
                  ? 'Rewind (Used)'
                  : 'Rewind Unavailable'}
            </Button>
            <Button
              variant={canRewind ? 'secondary' : 'primary'}
              size="md"
              onClick={resetLevel}
              className="w-full"
            >
              Restart
            </Button>
            {isHintOnlyDeadEnd && (
              <Button
                variant="surface"
                size="md"
                onClick={dismissHintDeadEnd}
                className="w-full"
              >
                Close
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Win Modal (SPEC rules 8 & 9) */}
      <Modal
        open={state.status === 'won'}
        onClose={onBack}
        title="Level complete"
      >
        <div className="flex flex-col items-center gap-[var(--md-space-4)] text-center">
          <div
            aria-label={`${stars} out of 3 stars`}
            className="flex items-center justify-center gap-[var(--md-space-2)]"
          >
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-8 w-8 ${
                  n <= stars
                    ? 'fill-[var(--md-gold)] text-[var(--md-gold)]'
                    : 'text-[var(--md-text-muted)]'
                }`}
              />
            ))}
          </div>

          <Panel raised className="w-full p-[var(--md-space-4)]">
            <p className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
              {stars} {stars === 1 ? 'Star' : 'Stars'}
            </p>
            <p className="mt-[var(--md-space-1)] text-sm tabular-nums text-[var(--md-text-muted)]">
              Moves used: {state.movesUsed} · Par {state.par}
            </p>
          </Panel>

          <div className="flex w-full flex-col gap-[var(--md-space-2)]">
            <Button
              variant="primary"
              size="md"
              onClick={resetLevel}
              className="w-full"
            >
              Replay
            </Button>
            <Button
              variant="surface"
              size="md"
              onClick={onBack}
              className="w-full"
            >
              Back to Home
            </Button>
          </div>
        </div>
      </Modal>

      {/* Lose Modal (SPEC rules 9 & 11) */}
      <Modal
        open={state.status === 'lost'}
        dismissible={false}
        onClose={NOOP}
        title="Out of moves"
      >
        <div className="flex flex-col gap-[var(--md-space-4)]">
          <p className="text-sm leading-relaxed text-[var(--md-text-muted)]">
            You ran out of moves before clearing the board.
          </p>
          <div className="flex flex-col gap-[var(--md-space-2)]">
            {canRewind && (
              <Button
                variant="primary"
                size="md"
                onClick={rewind}
                className="w-full"
              >
                Free Rewind (Undo 5 Moves)
              </Button>
            )}
            <Button
              variant={canRewind ? 'secondary' : 'primary'}
              size="md"
              onClick={resetLevel}
              className="w-full"
            >
              Retry
            </Button>
            <Button
              variant="surface"
              size="md"
              onClick={onBack}
              className="w-full"
            >
              Back to Home
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function LevelPrepErrorPanel({
  onRetry,
  onBack,
}: {
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <Panel className="flex w-full max-w-[380px] flex-col items-center gap-[var(--md-space-4)] p-[var(--md-space-6)] text-center">
        <p className="font-display text-lg font-bold text-[var(--md-text)]">
          Could not prepare this level. Try again
        </p>
        <div className="flex w-full flex-col gap-[var(--md-space-2)]">
          <Button variant="primary" size="md" onClick={onRetry} className="w-full">
            Retry
          </Button>
          <Button variant="surface" size="md" onClick={onBack} className="w-full">
            Back to Home
          </Button>
        </div>
      </Panel>
    </div>
  );
}

class LevelGenerationErrorBoundary extends Component<
  { children: ReactNode; onRetry: () => void; onBack: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <LevelPrepErrorPanel
          onRetry={() => {
            this.setState({ hasError: false });
            this.props.onRetry();
          }}
          onBack={this.props.onBack}
        />
      );
    }
    return this.props.children;
  }
}

export function GameScreen({ onBack }: GameScreenProps) {
  const [attemptKey, setAttemptKey] = useState(0);
  return (
    <LevelGenerationErrorBoundary
      onRetry={() => setAttemptKey((k) => k + 1)}
      onBack={onBack}
    >
      <GameProvider key={attemptKey}>
        <GameBoard onBack={onBack} />
      </GameProvider>
    </LevelGenerationErrorBoundary>
  );
}
