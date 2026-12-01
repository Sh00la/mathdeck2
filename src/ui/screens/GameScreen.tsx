import { ArrowLeft, Lightbulb, Pause, RotateCcw, Zap } from 'lucide-react';
import { Card, IconButton, TargetCard } from '../components';

interface GameScreenProps {
  onBack: () => void;
}

const SAMPLE_LEVEL = {
  number: 1,
  movesRemaining: 16,
  par: 12,
  targets: ['= 10', 'multiple of 3', 'prime'],
  columns: [
    [9, 4, 2, 8],
    [5, 7, 1],
    [13, 6, 3, 10],
    [2, 11, 4],
    [8, 5, 12],
    [1, 9, 6, 7],
  ],
  stockCount: 8,
  wasteCard: 5,
  freeCells: [null, null] as Array<number | null>,
};

export function GameScreen({ onBack }: GameScreenProps) {
  return (
    <div className="flex min-h-dvh w-full flex-col justify-between gap-[var(--md-space-4)] px-[var(--md-space-3)] py-[var(--md-space-4)] min-[375px]:px-[var(--md-space-4)] min-[375px]:py-[var(--md-space-6)]">
      {/* Top Bar */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-[var(--md-space-2)]">
        <div className="flex items-center gap-[var(--md-space-2)] min-w-0">
          <IconButton aria-label="Back to home" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </IconButton>
          <h1 className="truncate font-display text-base font-bold text-[var(--md-text)] min-[375px]:text-lg">
            Level {SAMPLE_LEVEL.number}
          </h1>
        </div>

        <div className="flex flex-col items-center text-center">
          <span className="font-display text-2xl leading-none font-bold tabular-nums text-[var(--md-text)] min-[375px]:text-3xl">
            {SAMPLE_LEVEL.movesRemaining}
          </span>
          <span className="mt-[2px] text-[11px] leading-none font-semibold tabular-nums text-[var(--md-text-muted)]">
            Par {SAMPLE_LEVEL.par}
          </span>
        </div>

        <div className="flex justify-end">
          <IconButton aria-label="Pause game">
            <Pause className="h-5 w-5" />
          </IconButton>
        </div>
      </header>

      {/* Main Play Area: Targets + 6 Columns */}
      <main className="flex flex-1 flex-col gap-[var(--md-space-4)] min-[375px]:gap-[var(--md-space-6)]">
        {/* Target Row */}
        <section aria-label="Target rules" className="grid grid-cols-3 gap-[var(--md-space-2)]">
          {SAMPLE_LEVEL.targets.map((rule) => (
            <TargetCard key={rule} label={rule} />
          ))}
        </section>

        {/* 6-Column Board */}
        <section
          aria-label="Card columns"
          className="grid grid-cols-6 items-start gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]"
        >
          {SAMPLE_LEVEL.columns.map((column, colIndex) => (
            <div key={colIndex} className="flex flex-col">
              {column.map((value, cardIndex) => {
                const isLast = cardIndex === column.length - 1;
                if (isLast) {
                  return (
                    <div key={`${colIndex}-${cardIndex}`} className="relative z-10 w-full">
                      <Card value={value} exposed />
                    </div>
                  );
                }
                return (
                  <div
                    key={`${colIndex}-${cardIndex}`}
                    className="relative h-[16px] w-full overflow-visible min-[375px]:h-[18px]"
                  >
                    <Card value={value} exposed={false} />
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      </main>

      {/* Bottom Area: Stock + Waste | Free Cells | Utility Icon Buttons */}
      <footer
        aria-label="Stock, free cells, and tools"
        className="flex flex-wrap items-center justify-between gap-x-[var(--md-space-2)] gap-y-[var(--md-space-3)] pb-[var(--md-space-2)]"
      >
        {/* Left: Stock Pile & Waste Slot */}
        <div className="flex items-center gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]">
          <div
            aria-label={`Stock pile: ${SAMPLE_LEVEL.stockCount} cards remaining`}
            className="relative flex aspect-[3/4] w-[42px] items-center justify-center rounded-[var(--md-radius-md)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] p-[3px] shadow-[var(--md-shadow-card)] min-[375px]:w-[44px] min-[420px]:w-[50px]"
          >
            <div className="flex h-full w-full flex-col items-center justify-center rounded-[10px] border-2 border-[var(--md-hairline)] bg-[var(--md-surface)]">
              <span className="font-display text-lg leading-none font-bold tabular-nums text-[var(--md-text)]">
                {SAMPLE_LEVEL.stockCount}
              </span>
            </div>
          </div>

          <div className="w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]">
            <Card value={SAMPLE_LEVEL.wasteCard} exposed />
          </div>
        </div>

        {/* Centre: 2 Free Cell Slots */}
        <div
          aria-label="Free cell slots"
          className="flex items-center gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]"
        >
          {SAMPLE_LEVEL.freeCells.map((cellValue, index) => (
            <div
              key={index}
              aria-label={`Free cell ${index + 1}, empty`}
              className="flex aspect-[3/4] w-[42px] items-center justify-center rounded-[var(--md-radius-md)] border-2 border-dashed border-[var(--md-slot-border)] bg-[var(--md-slot-fill)] min-[375px]:w-[44px] min-[420px]:w-[50px]"
            >
              {cellValue !== null && <Card value={cellValue} exposed />}
            </div>
          ))}
        </div>

        {/* Right: Hint, Rewind, Boosters (disabled for now) */}
        <div className="flex items-center gap-[var(--md-space-1)]">
          <IconButton
            aria-label="Hint"
            disabled
            className="text-[var(--md-text-muted)]"
          >
            <Lightbulb className="h-5 w-5" />
          </IconButton>
          <IconButton
            aria-label="Rewind"
            disabled
            className="text-[var(--md-text-muted)]"
          >
            <RotateCcw className="h-5 w-5" />
          </IconButton>
          <IconButton
            aria-label="Boosters"
            disabled
            className="text-[var(--md-text-muted)]"
          >
            <Zap className="h-5 w-5" />
          </IconButton>
        </div>
      </footer>
    </div>
  );
}
