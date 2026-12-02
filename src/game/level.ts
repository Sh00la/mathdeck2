// Pure UI-free backward level generator for Mathdeck
import { createRng } from './rng';
import { satisfiesRule } from './rules';
import { solve, type SolverResult } from './solver';
import type { Card, CardValue, GameState, TargetRule } from './types';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export type AllowedTargetKind =
  | 'SUM_EQ'
  | 'MULTIPLE_OF'
  | 'PRIME'
  | 'SQUARE'
  | 'EVEN'
  | 'ODD';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  columns: number;
  cardsPerColumnRange: [number, number];
  stockSize: number;
  allowedTargets: AllowedTargetKind[];
  allowedCardValues: CardValue[];
  slack: number;
  targetTotalCards: number;
}

export const DIFFICULTY_PRESETS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    columns: 6,
    cardsPerColumnRange: [1, 3],
    stockSize: 3,
    allowedTargets: ['SUM_EQ', 'EVEN', 'ODD'],
    allowedCardValues: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    slack: 4,
    targetTotalCards: 14,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    columns: 6,
    cardsPerColumnRange: [2, 4],
    stockSize: 5,
    allowedTargets: ['SUM_EQ', 'EVEN', 'ODD', 'MULTIPLE_OF'],
    allowedCardValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    slack: 3,
    targetTotalCards: 22,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    columns: 6,
    cardsPerColumnRange: [3, 5],
    stockSize: 7,
    allowedTargets: ['SUM_EQ', 'MULTIPLE_OF', 'PRIME', 'SQUARE', 'EVEN', 'ODD'],
    allowedCardValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    slack: 2,
    targetTotalCards: 30,
  },
};

export interface GeneratedLevel {
  state: GameState;
  par: number;
  solverResult: SolverResult;
  seedUsed: number;
  difficulty: DifficultyConfig;
}

function pickRandom<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function shuffleInPlace<T>(rng: () => number, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function chooseTargets(
  rng: () => number,
  difficulty: DifficultyConfig
): TargetRule[] {
  const allowed = difficulty.allowedTargets;
  const maxVal =
    difficulty.allowedCardValues[difficulty.allowedCardValues.length - 1];
  const targets: TargetRule[] = [];
  const usedDescriptions = new Set<string>();

  const makeCandidate = (kind: AllowedTargetKind): TargetRule => {
    switch (kind) {
      case 'SUM_EQ': {
        const minSum = 6;
        const maxSum = Math.min(20, maxVal * 2);
        const value = minSum + Math.floor(rng() * (maxSum - minSum + 1));
        return { type: 'SUM_EQ', value };
      }
      case 'MULTIPLE_OF': {
        const divisors = [3, 4, 5, 6];
        return { type: 'MULTIPLE_OF', value: pickRandom(rng, divisors) };
      }
      case 'PRIME':
        return { type: 'PRIME' };
      case 'SQUARE':
        return { type: 'SQUARE' };
      case 'EVEN':
        return { type: 'EVEN' };
      case 'ODD':
        return { type: 'ODD' };
    }
  };

  const ruleKey = (r: TargetRule): string => {
    if (r.type === 'SUM_EQ' || r.type === 'MULTIPLE_OF') {
      return `${r.type}:${r.value}`;
    }
    return r.type;
  };

  const tryAdd = (kind: AllowedTargetKind): boolean => {
    for (let attempt = 0; attempt < 16; attempt++) {
      const rule = makeCandidate(kind);
      const key = ruleKey(rule);
      if (!usedDescriptions.has(key)) {
        usedDescriptions.add(key);
        targets.push(rule);
        return true;
      }
    }
    return false;
  };

  // Ensure preset signature rules appear prominently while avoiding parity-only
  // combinatorial explosion on large Hard boards.
  if (difficulty.id === 'easy') {
    tryAdd('SUM_EQ');
    tryAdd(rng() < 0.5 ? 'EVEN' : 'ODD');
    tryAdd('SUM_EQ');
  } else if (difficulty.id === 'medium') {
    tryAdd('MULTIPLE_OF');
    tryAdd('SUM_EQ');
    tryAdd(rng() < 0.65 ? (rng() < 0.5 ? 'EVEN' : 'ODD') : 'SUM_EQ');
  } else {
    // Hard: feature PRIME and SQUARE + SUM_EQ / MULTIPLE_OF (keeps search crisp)
    tryAdd(rng() < 0.5 ? 'PRIME' : 'SQUARE');
    tryAdd(usedDescriptions.has('PRIME') ? 'SQUARE' : 'PRIME');
    tryAdd(rng() < 0.5 ? 'MULTIPLE_OF' : 'SUM_EQ');
  }

  let safety = 0;
  while (targets.length < 3 && safety < 32) {
    safety++;
    tryAdd(pickRandom(rng, allowed));
  }

  return targets;
}

function makeGroupForRule(
  rng: () => number,
  rule: TargetRule,
  size: 1 | 2 | 3,
  allowedValues: CardValue[]
): CardValue[] | null {
  const maxAttempt = 80;
  for (let i = 0; i < maxAttempt; i++) {
    const group: CardValue[] = [];
    let sum = 0;
    for (let k = 0; k < size; k++) {
      const val = pickRandom(rng, allowedValues);
      group.push(val);
      sum += val;
    }
    if (satisfiesRule(rule, sum)) {
      return group;
    }
  }
  return null;
}

function buildBackwardCandidate(
  seed: number,
  difficulty: DifficultyConfig
): Omit<GameState, 'movesLeft' | 'par'> {
  const rng = createRng(seed);
  const targets = chooseTargets(rng, difficulty);

  const [minCol, maxCol] = difficulty.cardsPerColumnRange;
  const numCols = difficulty.columns;

  // Target column card count = targetTotalCards - stockSize - 1 (waste), with slight +-1 variety
  const hasWaste = difficulty.stockSize > 0;
  const stockPlusWaste = difficulty.stockSize + (hasWaste ? 1 : 0);
  const jitter = Math.floor(rng() * 3) - 1; // -1, 0, or +1
  const desiredColCards = Math.max(
    numCols * minCol,
    Math.min(
      numCols * maxCol,
      difficulty.targetTotalCards + jitter - stockPlusWaste
    )
  );

  // Build column height budgets within cardsPerColumnRange
  const colBudgets = new Array<number>(numCols).fill(minCol);
  let assignedColCards = numCols * minCol;
  while (assignedColCards < desiredColCards) {
    const candidates: number[] = [];
    for (let c = 0; c < numCols; c++) {
      if (colBudgets[c] < maxCol) candidates.push(c);
    }
    if (candidates.length === 0) break;
    const pickedCol = pickRandom(rng, candidates);
    colBudgets[pickedCol]++;
    assignedColCards++;
  }

  const totalCards = assignedColCards + stockPlusWaste;

  // Partition totalCards into groups of size 1..3 (varied 2 and 3, occasional 1)
  const groupSizes: Array<1 | 2 | 3> = [];
  let remaining = totalCards;
  while (remaining > 0) {
    if (remaining === 1) {
      groupSizes.push(1);
      remaining -= 1;
    } else if (remaining === 2) {
      groupSizes.push(2);
      remaining -= 2;
    } else if (remaining === 4) {
      groupSizes.push(2, 2);
      remaining -= 4;
    } else {
      const r = rng();
      const pick: 1 | 2 | 3 = r < 0.48 ? 3 : r < 0.9 ? 2 : 1;
      groupSizes.push(pick);
      remaining -= pick;
    }
  }

  // Create card value groups satisfying chosen targets
  const groups: CardValue[][] = [];
  for (const size of groupSizes) {
    const startRuleIdx = Math.floor(rng() * targets.length);
    let created: CardValue[] | null = null;
    for (let offset = 0; offset < targets.length; offset++) {
      const rule = targets[(startRuleIdx + offset) % targets.length];
      created = makeGroupForRule(rng, rule, size, difficulty.allowedCardValues);
      if (created) break;
    }
    if (!created) {
      // Fallback: pick any rule that accepts a 1-3 card group
      for (const rule of targets) {
        for (const fallbackSize of [2, 3, 1] as const) {
          created = makeGroupForRule(
            rng,
            rule,
            fallbackSize,
            difficulty.allowedCardValues
          );
          if (created) break;
        }
        if (created) break;
      }
    }
    if (created) {
      groups.push(created);
    }
  }

  // Lay groups out backwards into columns and stock+waste so clearing groups
  // in forward order G_0, G_1, ... remains valid without intra-group column blocking.
  const columns: Card[][] = Array.from({ length: numCols }, () => []);
  const stockPool: Card[] = [];
  const colRemaining = [...colBudgets];
  let cardIdCounter = 0;

  const makeCard = (value: CardValue): Card => ({
    id: `card-${seed}-${cardIdCounter++}`,
    value,
  });

  // Decide which groups contribute 1 card to stock+waste
  let stockQuota = stockPlusWaste;
  const groupOrder = groups.map((g, idx) => ({ g, idx }));

  for (let gi = 0; gi < groupOrder.length; gi++) {
    const values = [...groupOrder[gi].g];
    const groupsLeft = groupOrder.length - gi;

    // Assign at most 1 card from this group to stock/waste when quota remains
    // (or more only if column slots are exhausted)
    const totalColRem = colRemaining.reduce((a, b) => a + b, 0);
    let putInStockCount = 0;
    if (stockQuota > 0 && values.length > 0) {
      const mustPut = Math.max(0, values.length - totalColRem);
      if (mustPut > 0) {
        putInStockCount = Math.min(stockQuota, mustPut);
      } else if (stockQuota >= groupsLeft || rng() < stockQuota / groupsLeft) {
        putInStockCount = 1;
      }
    }

    for (let s = 0; s < putInStockCount; s++) {
      const v = values.pop()!;
      stockPool.push(makeCard(v));
      stockQuota--;
    }

    // Place remaining values of this group into distinct columns (prepend so earlier
    // forward-order groups sit closer to the exposed bottom of each column).
    const availableCols: number[] = [];
    for (let c = 0; c < numCols; c++) {
      if (colRemaining[c] > 0) availableCols.push(c);
    }
    shuffleInPlace(rng, availableCols);
    // Prefer columns with larger remaining budget first so heights balance naturally
    availableCols.sort((a, b) => colRemaining[b] - colRemaining[a]);

    for (let vi = 0; vi < values.length; vi++) {
      const val = values[vi];
      let targetCol = availableCols[vi];
      if (targetCol === undefined) {
        // Fallback to any column with remaining capacity
        const fallback = colRemaining.findIndex((r) => r > 0);
        if (fallback !== -1) {
          targetCol = fallback;
        } else {
          stockPool.push(makeCard(val));
          continue;
        }
      }
      columns[targetCol].unshift(makeCard(val));
      colRemaining[targetCol]--;
    }
  }

  const waste = stockPool.length > 0 ? stockPool[0] : null;
  const stock = stockPool.length > 1 ? stockPool.slice(1) : [];

  return {
    levelNumber: 1,
    columns,
    stock,
    waste,
    freeCells: [null, null],
    selection: [],
    targets,
    movesUsed: 0,
    streak: 0,
    rewindUsed: false,
    history: [],
    status: 'playing',
  };
}

export function generateLevel(
  seed: number,
  difficulty: DifficultyConfig = DIFFICULTY_PRESETS.easy
): GeneratedLevel {
  const maxAttempts = 64;
  for (let offset = 0; offset < maxAttempts; offset++) {
    const attemptSeed = seed + offset;
    const candidate = buildBackwardCandidate(attemptSeed, difficulty);
    const solverResult = solve(candidate, {
      maxNodes: 200000,
      maxTimeMs: 1500,
    });

    if (
      solverResult.solvable === true &&
      solverResult.parMoves !== null &&
      solverResult.parMoves > 0
    ) {
      const par = solverResult.parMoves;
      const movesLeft = par + difficulty.slack;
      return {
        state: {
          ...candidate,
          par,
          movesLeft,
        },
        par,
        solverResult,
        seedUsed: attemptSeed,
        difficulty,
      };
    }
  }

  // Should virtually never reach here because backward layout guarantees solvability;
  // fallback uses a wider limit on the base seed.
  const fallbackCandidate = buildBackwardCandidate(seed, difficulty);
  const fallbackSolve = solve(fallbackCandidate, {
    maxNodes: 400000,
    maxTimeMs: 2500,
  });
  const par = fallbackSolve.parMoves ?? 10;
  return {
    state: {
      ...fallbackCandidate,
      par,
      movesLeft: par + difficulty.slack,
    },
    par,
    solverResult: fallbackSolve,
    seedUsed: seed,
    difficulty,
  };
}

export function createSeededRng(seed: number) {
  return createRng(seed);
}
