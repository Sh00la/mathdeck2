import type { GameState } from './types';

export type TutorialSpotlightTarget =
  | `card:${string}`
  | `target:${number}`
  | 'target-row'
  | 'stock'
  | 'free-cell-0'
  | 'momentum'
  | 'hint'
  | 'rewind'
  | 'none';

export interface TutorialStep {
  id: string;
  kind: 'info' | 'action';
  spotlight: TutorialSpotlightTarget;
  showHand: boolean;
  caption: string;
  isComplete?: (state: GameState) => boolean;
}

export interface TutorialLesson {
  id: 1 | 2 | 3 | 4 | 5;
  title: string;
  summary: string;
  completionMessage: string;
  createInitialState: () => GameState;
  steps: TutorialStep[];
}

export const TUTORIAL_LESSONS: readonly TutorialLesson[] = [
  {
    id: 1,
    title: 'Pick a card',
    summary: 'Select a card and match it to a Target.',
    completionMessage: 'Nice! Tap a card, then tap a matching Target to clear it.',
    createInitialState: () => ({
      levelNumber: 1,
      columns: [
        [{ id: 't1-a', value: 7 }],
        [{ id: 't1-b', value: 7 }],
        [],
        [],
        [],
        [],
      ],
      stock: [],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'SUM_EQ', value: 7 }],
      movesLeft: 4,
      movesUsed: 0,
      par: 2,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    }),
    steps: [
      {
        id: 'l1-pick-first',
        kind: 'action',
        spotlight: 'card:t1-a',
        showHand: true,
        caption: 'Tap the 7 card to select it.',
        isComplete: (state) => state.selection.includes('t1-a'),
      },
      {
        id: 'l1-tap-target-1',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Now tap the = 7 target to clear that card.',
        isComplete: (state) => state.movesUsed >= 1,
      },
      {
        id: 'l1-pick-second',
        kind: 'action',
        spotlight: 'card:t1-b',
        showHand: true,
        caption: 'One more card left! Tap the remaining 7.',
        isComplete: (state) => state.selection.includes('t1-b'),
      },
      {
        id: 'l1-tap-target-2',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Tap = 7 again to clear the board!',
        isComplete: (state) => state.status === 'won',
      },
    ],
  },
  {
    id: 2,
    title: 'Add them up',
    summary: 'Select up to 3 cards to reach a Target sum.',
    completionMessage: 'Well done! You can combine 1, 2, or 3 exposed cards in one move.',
    createInitialState: () => ({
      levelNumber: 2,
      columns: [
        [],
        [{ id: 't2-4', value: 4 }],
        [],
        [],
        [{ id: 't2-6', value: 6 }],
        [],
      ],
      stock: [],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'SUM_EQ', value: 10 }],
      movesLeft: 3,
      movesUsed: 0,
      par: 1,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    }),
    steps: [
      {
        id: 'l2-pick-4',
        kind: 'action',
        spotlight: 'card:t2-4',
        showHand: true,
        caption: 'Tap 4 first. You can select up to 3 cards at once.',
        isComplete: (state) => state.selection.includes('t2-4'),
      },
      {
        id: 'l2-pick-6',
        kind: 'action',
        spotlight: 'card:t2-6',
        showHand: true,
        caption: 'Now tap 6 so your selected cards add up to 10.',
        isComplete: (state) => state.selection.includes('t2-6'),
      },
      {
        id: 'l2-submit-10',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: '4 + 6 = 10! Tap the = 10 target to clear both cards.',
        isComplete: (state) => state.status === 'won',
      },
    ],
  },
  {
    id: 3,
    title: 'Rules change',
    summary: 'Different Targets accept different kinds of sums.',
    completionMessage: 'Got it! Check each Target rule—many sums can satisfy rules like even or prime.',
    createInitialState: () => ({
      levelNumber: 3,
      columns: [
        [],
        [{ id: 't3-8', value: 8 }],
        [],
        [],
        [{ id: 't3-5', value: 5 }],
        [],
      ],
      stock: [],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'EVEN' }, { type: 'PRIME' }],
      movesLeft: 4,
      movesUsed: 0,
      par: 2,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    }),
    steps: [
      {
        id: 'l3-intro-rules',
        kind: 'info',
        spotlight: 'target-row',
        showHand: false,
        caption:
          'Targets can be math rules, not just exact numbers. "even" takes 2, 4, 6, 8… and "prime" takes 2, 3, 5, 7, 11…',
      },
      {
        id: 'l3-pick-8',
        kind: 'action',
        spotlight: 'card:t3-8',
        showHand: true,
        caption: '8 is an even number. Tap 8 to select it.',
        isComplete: (state) => state.selection.includes('t3-8'),
      },
      {
        id: 'l3-submit-even',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Now tap the "even" target to clear 8.',
        isComplete: (state) => state.movesUsed >= 1,
      },
      {
        id: 'l3-pick-5',
        kind: 'action',
        spotlight: 'card:t3-5',
        showHand: true,
        caption: '5 is a prime number. Tap 5 to select it.',
        isComplete: (state) => state.selection.includes('t3-5'),
      },
      {
        id: 'l3-submit-prime',
        kind: 'action',
        spotlight: 'target:1',
        showHand: true,
        caption: 'Tap the "prime" target to finish!',
        isComplete: (state) => state.status === 'won',
      },
    ],
  },
  {
    id: 4,
    title: 'Stock and Free Cell',
    summary: 'Draw from Stock and park a blocking card in a Free Cell.',
    completionMessage: 'Smooth! Drawing from Stock and parking in Free Cells costs 1 move each.',
    createInitialState: () => ({
      levelNumber: 4,
      columns: [
        [
          { id: 't4-6', value: 6 },
          { id: 't4-4', value: 4 },
        ],
        [{ id: 't4-9', value: 9 }],
        [],
        [],
        [],
        [],
      ],
      stock: [{ id: 't4-1', value: 1 }],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'SUM_EQ', value: 10 }],
      movesLeft: 6,
      movesUsed: 0,
      par: 4,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    }),
    steps: [
      {
        id: 'l4-draw-stock',
        kind: 'action',
        spotlight: 'stock',
        showHand: true,
        caption: 'No sum of 10 is open yet. Tap Stock to draw a card.',
        isComplete: (state) => state.waste?.id === 't4-1',
      },
      {
        id: 'l4-pick-9',
        kind: 'action',
        spotlight: 'card:t4-9',
        showHand: true,
        caption: 'You drew 1! Tap 9 first.',
        isComplete: (state) => state.selection.includes('t4-9'),
      },
      {
        id: 'l4-pick-1',
        kind: 'action',
        spotlight: 'card:t4-1',
        showHand: true,
        caption: 'Now tap 1 in the Waste slot to make 10.',
        isComplete: (state) => state.selection.includes('t4-1'),
      },
      {
        id: 'l4-submit-9-1',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Tap = 10 to clear 9 and 1.',
        isComplete: (state) => state.movesUsed >= 2 && !state.waste,
      },
      {
        id: 'l4-pick-4',
        kind: 'action',
        spotlight: 'card:t4-4',
        showHand: true,
        caption: '6 is trapped underneath 4! Tap 4 to select it.',
        isComplete: (state) => state.selection.includes('t4-4'),
      },
      {
        id: 'l4-park-4',
        kind: 'action',
        spotlight: 'free-cell-0',
        showHand: true,
        caption: 'Tap an empty Free Cell to park 4 out of the way.',
        isComplete: (state) => state.freeCells[0]?.id === 't4-4',
      },
      {
        id: 'l4-pick-6',
        kind: 'action',
        spotlight: 'card:t4-6',
        showHand: true,
        caption: '6 is now uncovered! Tap 6.',
        isComplete: (state) => state.selection.includes('t4-6'),
      },
      {
        id: 'l4-pick-parked-4',
        kind: 'action',
        spotlight: 'card:t4-4',
        showHand: true,
        caption: 'Cards in Free Cells stay playable. Tap 4 in the Free Cell.',
        isComplete: (state) => state.selection.includes('t4-4'),
      },
      {
        id: 'l4-submit-6-4',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Tap = 10 to clear the board!',
        isComplete: (state) => state.status === 'won',
      },
    ],
  },
  {
    id: 5,
    title: 'Momentum and Rewind',
    summary: 'Chain 3 clears for +1 Move, and meet Hint and Rewind.',
    completionMessage: 'You are ready! Good luck out there.',
    createInitialState: () => ({
      levelNumber: 5,
      columns: [
        [{ id: 't5-a', value: 5 }],
        [{ id: 't5-b', value: 8 }],
        [{ id: 't5-c', value: 5 }],
        [{ id: 't5-d', value: 8 }],
        [],
        [],
      ],
      stock: [],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [
        { type: 'SUM_EQ', value: 5 },
        { type: 'SUM_EQ', value: 8 },
      ],
      movesLeft: 5,
      movesUsed: 0,
      par: 4,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    }),
    steps: [
      {
        id: 'l5-intro-momentum',
        kind: 'info',
        spotlight: 'momentum',
        showHand: false,
        caption:
          'Clear 3 times in a row without a mistake to fill the Momentum meter and earn +1 bonus move!',
      },
      {
        id: 'l5-c1-pick',
        kind: 'action',
        spotlight: 'card:t5-a',
        showHand: true,
        caption: 'Clear 1 of 3: tap 5.',
        isComplete: (state) => state.selection.includes('t5-a'),
      },
      {
        id: 'l5-c1-target',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Tap = 5.',
        isComplete: (state) => state.movesUsed >= 1,
      },
      {
        id: 'l5-c2-pick',
        kind: 'action',
        spotlight: 'card:t5-b',
        showHand: true,
        caption: 'Clear 2 of 3: tap 8.',
        isComplete: (state) => state.selection.includes('t5-b'),
      },
      {
        id: 'l5-c2-target',
        kind: 'action',
        spotlight: 'target:1',
        showHand: true,
        caption: 'Tap = 8.',
        isComplete: (state) => state.movesUsed >= 2,
      },
      {
        id: 'l5-c3-pick',
        kind: 'action',
        spotlight: 'card:t5-c',
        showHand: true,
        caption: 'Clear 3 of 3: tap the next 5 to trigger Momentum!',
        isComplete: (state) => state.selection.includes('t5-c'),
      },
      {
        id: 'l5-c3-target',
        kind: 'action',
        spotlight: 'target:0',
        showHand: true,
        caption: 'Tap = 5 to earn +1 Move!',
        isComplete: (state) => state.movesUsed >= 3,
      },
      {
        id: 'l5-momentum-earned',
        kind: 'info',
        spotlight: 'momentum',
        showHand: false,
        caption: 'Momentum triggered! Three straight clears gave you +1 bonus move.',
      },
      {
        id: 'l5-hint-intro',
        kind: 'info',
        spotlight: 'hint',
        showHand: true,
        caption:
          'Ever feel stuck? Tap Hint anytime to highlight a winning next move.',
      },
      {
        id: 'l5-rewind-intro',
        kind: 'info',
        spotlight: 'rewind',
        showHand: true,
        caption:
          'Made a wrong turn? You get 1 free Rewind per level to undo up to 5 moves.',
      },
      {
        id: 'l5-c4-pick',
        kind: 'action',
        spotlight: 'card:t5-d',
        showHand: true,
        caption: 'Now tap the final 8 to wrap up!',
        isComplete: (state) => state.selection.includes('t5-d'),
      },
      {
        id: 'l5-c4-target',
        kind: 'action',
        spotlight: 'target:1',
        showHand: true,
        caption: 'Tap = 8 to finish your training!',
        isComplete: (state) => state.status === 'won',
      },
    ],
  },
];
