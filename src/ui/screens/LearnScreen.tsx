import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Play,
} from 'lucide-react';
import { playSfx } from '../../audio';
import { describeRule } from '../../game/rules';
import { TUTORIAL_LESSONS } from '../../game/tutorial';
import type { CardKind, CardValue, TargetRule } from '../../game/types';
import { loadSave, SAVE_CHANGED_EVENT } from '../../state/save';
import { Card, IconButton, Panel, TargetCard } from '../components';

export interface LearnScreenProps {
  onBackHome: () => void;
  onStartLesson: (lessonIndex: number) => void;
}

interface TargetGuideItem {
  title: string;
  rule: TargetRule;
  explanation: string;
  exampleCards: Array<{ value: CardValue; kind?: CardKind; keyId?: string }>;
  exampleSumLabel: string;
}

const TARGET_GUIDE_ITEMS: readonly TargetGuideItem[] = [
  {
    title: 'Exact Sum',
    rule: { type: 'SUM_EQ', value: 10 },
    explanation: 'Selected cards must add up to the exact target number.',
    exampleCards: [{ value: 4 }, { value: 6 }],
    exampleSumLabel: '4 + 6 = 10',
  },
  {
    title: 'Multiple Of',
    rule: { type: 'MULTIPLE_OF', value: 3 },
    explanation: 'Sum must be a positive multiple of the number (3, 6, 9, 12…).',
    exampleCards: [{ value: 4 }, { value: 5 }],
    exampleSumLabel: '4 + 5 = 9',
  },
  {
    title: 'Prime',
    rule: { type: 'PRIME' },
    explanation: 'Sum must be a prime number (2, 3, 5, 7, 11, 13, 17, 19…).',
    exampleCards: [{ value: 2 }, { value: 5 }],
    exampleSumLabel: '2 + 5 = 7',
  },
  {
    title: 'Square',
    rule: { type: 'SQUARE' },
    explanation: 'Sum must be a perfect square (1, 4, 9, 16, 25, 36).',
    exampleCards: [{ value: 7 }, { value: 9 }],
    exampleSumLabel: '7 + 9 = 16',
  },
  {
    title: 'Even',
    rule: { type: 'EVEN' },
    explanation: 'Any positive even sum works (2, 4, 6, 8, 10…).',
    exampleCards: [{ value: 3 }, { value: 5 }],
    exampleSumLabel: '3 + 5 = 8',
  },
  {
    title: 'Odd',
    rule: { type: 'ODD' },
    explanation: 'Any positive odd sum works (1, 3, 5, 7, 9…).',
    exampleCards: [{ value: 4 }, { value: 5 }],
    exampleSumLabel: '4 + 5 = 9',
  },
  {
    title: 'Between Range',
    rule: { type: 'BETWEEN', min: 8, max: 12 },
    explanation: 'Sum must land between both numbers, inclusive.',
    exampleCards: [{ value: 3 }, { value: 7 }],
    exampleSumLabel: '3 + 7 = 10',
  },
  {
    title: 'Greater Than',
    rule: { type: 'GREATER_THAN', value: 15 },
    explanation: 'Sum must be strictly higher than the shown number.',
    exampleCards: [{ value: 8 }, { value: 9 }],
    exampleSumLabel: '8 + 9 = 17',
  },
  {
    title: 'Less Than',
    rule: { type: 'LESS_THAN', value: 8 },
    explanation: 'Sum must be positive and strictly lower than the shown number.',
    exampleCards: [{ value: 2 }, { value: 4 }],
    exampleSumLabel: '2 + 4 = 6',
  },
  {
    title: 'Divisor Of',
    rule: { type: 'DIVISOR_OF', value: 24 },
    explanation: 'Sum must divide evenly into the target (for 24: 1, 2, 3, 4, 6, 8, 12, 24).',
    exampleCards: [{ value: 2 }, { value: 4 }],
    exampleSumLabel: '2 + 4 = 6',
  },
  {
    title: 'Algebra',
    rule: { type: 'ALGEBRA', offset: 3, rhs: 10 },
    explanation: 'Solve for x. Your selected cards must sum to the value of x.',
    exampleCards: [{ value: 3 }, { value: 4 }],
    exampleSumLabel: 'x = 7 (3 + 4)',
  },
];

export function LearnScreen({
  onBackHome,
  onStartLesson,
}: LearnScreenProps) {
  const [completedLessons, setCompletedLessons] = useState<number[]>(
    () => loadSave().learn.completedLessons
  );
  const rulesSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const sync = () => {
      setCompletedLessons(loadSave().learn.completedLessons);
    };
    window.addEventListener('focus', sync);
    window.addEventListener(SAVE_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener('focus', sync);
      window.removeEventListener(SAVE_CHANGED_EVENT, sync);
    };
  }, []);

  const completedSet = new Set(completedLessons);

  return (
    <div className="flex min-h-dvh w-full flex-col gap-[var(--md-space-4)] px-[var(--md-space-4)] py-[var(--md-space-6)]">
      {/* Header */}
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
              Learn
            </h1>
            <p className="text-xs font-semibold tabular-nums text-[var(--md-text-muted)]">
              {completedLessons.length} / {TUTORIAL_LESSONS.length} lessons completed
            </p>
          </div>
        </div>
      </header>

      <main className="flex flex-col gap-[var(--md-space-6)] pb-[var(--md-space-8)]">
        {/* Interactive Lessons List */}
        <section aria-label="Interactive lessons" className="flex flex-col gap-[var(--md-space-2)]">
          <h2 className="font-display text-base font-bold text-[var(--md-text)]">
            Interactive Lessons
          </h2>

          <div className="flex flex-col gap-[var(--md-space-2)]">
            {TUTORIAL_LESSONS.map((lesson, idx) => {
              const isDone = completedSet.has(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    playSfx('tap');
                    onStartLesson(idx);
                  }}
                  className="group w-full cursor-pointer rounded-[var(--md-radius-md)] text-left transition-transform duration-150 active:scale-[0.985] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)]"
                >
                  <Panel
                    raised
                    className="flex min-h-[44px] items-center justify-between gap-[var(--md-space-3)] px-[var(--md-space-4)] py-[var(--md-space-3)]"
                  >
                    <div className="flex min-w-0 items-center gap-[var(--md-space-3)]">
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold tabular-nums ${
                          isDone
                            ? 'bg-[var(--md-mint)] text-[var(--md-ink-on-accent)]'
                            : 'bg-[var(--md-surface)] text-[var(--md-text)] border border-[var(--md-hairline-strong)]'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          lesson.id
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-base leading-snug font-bold text-[var(--md-text)]">
                          {lesson.title}
                        </p>
                        <p className="text-xs leading-snug font-medium text-[var(--md-text-muted)]">
                          {lesson.summary}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--md-surface)] text-[var(--md-text-muted)] group-hover:text-[var(--md-text)]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    </span>
                  </Panel>
                </button>
              );
            })}

            {/* Jump entry for Rules at a glance */}
            <button
              type="button"
              onClick={() => {
                playSfx('tap');
                rulesSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group w-full cursor-pointer rounded-[var(--md-radius-md)] text-left transition-transform duration-150 active:scale-[0.985] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)]"
            >
              <Panel
                raised
                className="flex min-h-[44px] items-center justify-between gap-[var(--md-space-3)] border-[var(--md-violet)] px-[var(--md-space-4)] py-[var(--md-space-3)]"
              >
                <div className="flex min-w-0 items-center gap-[var(--md-space-3)]">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-violet)] text-[var(--md-ink-on-violet)]"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-base leading-snug font-bold text-[var(--md-text)]">
                      Rules at a glance
                    </p>
                    <p className="text-xs leading-snug font-medium text-[var(--md-text-muted)]">
                      Illustrated guide to all target rules and special cards
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--md-text-muted)]"
                  aria-hidden="true"
                />
              </Panel>
            </button>
          </div>
        </section>

        {/* Rules at a Glance Reference */}
        <section
          ref={rulesSectionRef}
          aria-label="Rules at a glance"
          className="flex flex-col gap-[var(--md-space-4)]"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--md-text)]">
              Rules at a glance
            </h2>
            <p className="text-xs font-medium text-[var(--md-text-muted)]">
              Special cards and every target rule you will encounter
            </p>
          </div>

          {/* Special Cards */}
          <Panel
            raised
            className="flex flex-col gap-[var(--md-space-4)] p-[var(--md-space-4)]"
          >
            <h3 className="font-display text-sm font-bold text-[var(--md-text)]">
              Card Types & Value Tiers
            </h3>

            <div className="grid grid-cols-3 gap-[var(--md-space-3)] text-center">
              <div className="flex flex-col items-center gap-[var(--md-space-2)]">
                <div className="w-12">
                  <Card value={3} exposed />
                </div>
                <p className="text-xs font-semibold text-[var(--md-text-muted)] tabular-nums">
                  1–4 · Circle
                </p>
              </div>
              <div className="flex flex-col items-center gap-[var(--md-space-2)]">
                <div className="w-12">
                  <Card value={7} exposed />
                </div>
                <p className="text-xs font-semibold text-[var(--md-text-muted)] tabular-nums">
                  5–8 · Triangle
                </p>
              </div>
              <div className="flex flex-col items-center gap-[var(--md-space-2)]">
                <div className="w-12">
                  <Card value={11} exposed />
                </div>
                <p className="text-xs font-semibold text-[var(--md-text-muted)] tabular-nums">
                  9–13 · Square
                </p>
              </div>
            </div>

            <div className="h-px bg-[var(--md-hairline)]" />

            <div className="flex flex-col gap-[var(--md-space-3)]">
              <div className="flex items-center gap-[var(--md-space-3)]">
                <div className="w-12 shrink-0">
                  <Card value={1} kind="wild" exposed />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--md-text)]">
                    Wild Card
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--md-text-muted)]">
                    Takes any value from 1 to 13 that makes your sum satisfy the Target (picks the smallest match).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-[var(--md-space-3)]">
                <div className="w-12 shrink-0">
                  <Card value={5} kind="key" keyId="gold" exposed />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--md-text)]">
                    Key Card
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--md-text-muted)]">
                    Plays like a normal card. Clearing it unlocks every matching Locked card on the board.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-[var(--md-space-3)]">
                <div className="w-12 shrink-0">
                  <Card value={8} kind="locked" keyId="gold" exposed />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--md-text)]">
                    Locked Card
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--md-text-muted)]">
                    Cannot be selected or parked until you clear the matching Key card.
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          {/* Target Rule Examples */}
          <div className="flex flex-col gap-[var(--md-space-2)]">
            {TARGET_GUIDE_ITEMS.map((item) => (
              <Panel
                key={item.title}
                raised
                className="flex flex-col gap-[var(--md-space-3)] p-[var(--md-space-4)]"
              >
                <div className="flex items-center justify-between gap-[var(--md-space-3)]">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-sm font-bold text-[var(--md-text)]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--md-text-muted)]">
                      {item.explanation}
                    </p>
                  </div>
                  <div className="w-28 shrink-0">
                    <TargetCard label={describeRule(item.rule)} />
                  </div>
                </div>

                <div className="flex items-center gap-[var(--md-space-2)] border-t border-[var(--md-hairline)] pt-[var(--md-space-2)]">
                  {item.exampleCards.map((c, idx) => (
                    <div key={idx} className="w-9 shrink-0">
                      <Card
                        value={c.value}
                        kind={c.kind}
                        keyId={c.keyId}
                        exposed
                      />
                    </div>
                  ))}
                  <span className="ml-1 font-display text-xs font-bold tabular-nums text-[var(--md-mint)]">
                    {item.exampleSumLabel}
                  </span>
                </div>
              </Panel>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
