// Pure UI-free backward level generator for Mathdeck
import { createRng } from './rng';
import { satisfiesRule } from './rules';
import { solve, type SolverResult } from './solver';
import type {
  Card,
  CardKind,
  CardValue,
  GameState,
  TargetRule,
} from './types';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export type AllowedTargetKind =
  | 'SUM_EQ'
  | 'MULTIPLE_OF'
  | 'PRIME'
  | 'SQUARE'
  | 'EVEN'
  | 'ODD'
  | 'BETWEEN'
  | 'GREATER_THAN'
  | 'LESS_THAN'
  | 'DIVISOR_OF'
  | 'ALGEBRA';

export interface SpecialCardConfig {
  allowWild?: boolean;
  maxWild?: number;
  allowLockedAndKey?: boolean;
  maxLockPairs?: number;
}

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
  specialCards?: SpecialCardConfig;
  targetCount?: number;
  allowedMultiples?: readonly number[];
  featuredTargets?: AllowedTargetKind[];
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
    specialCards: {
      allowWild: false,
      maxWild: 0,
      allowLockedAndKey: false,
      maxLockPairs: 0,
    },
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    columns: 6,
    cardsPerColumnRange: [2, 4],
    stockSize: 5,
    allowedTargets: [
      'SUM_EQ',
      'EVEN',
      'ODD',
      'MULTIPLE_OF',
      'BETWEEN',
      'GREATER_THAN',
      'LESS_THAN',
      'ALGEBRA',
    ],
    allowedCardValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    slack: 3,
    targetTotalCards: 22,
    specialCards: {
      allowWild: true,
      maxWild: 1,
      allowLockedAndKey: true,
      maxLockPairs: 1,
    },
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    columns: 6,
    cardsPerColumnRange: [3, 5],
    stockSize: 7,
    allowedTargets: [
      'SUM_EQ',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'EVEN',
      'ODD',
      'BETWEEN',
      'GREATER_THAN',
      'LESS_THAN',
      'DIVISOR_OF',
      'ALGEBRA',
    ],
    allowedCardValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    slack: 2,
    targetTotalCards: 30,
    specialCards: {
      allowWild: true,
      maxWild: 2,
      allowLockedAndKey: true,
      maxLockPairs: 2,
    },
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

const KEY_GROUP_IDS = ['gold', 'mint', 'coral'] as const;

function chooseTargets(
  rng: () => number,
  difficulty: DifficultyConfig
): TargetRule[] {
  const allowed = difficulty.allowedTargets;
  const allowedSet = new Set(allowed);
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
        const divisors =
          difficulty.allowedMultiples && difficulty.allowedMultiples.length > 0
            ? difficulty.allowedMultiples
            : [3, 4, 5, 6];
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
      case 'BETWEEN': {
        const min = 7 + Math.floor(rng() * 7); // 7..13
        const width = 3 + Math.floor(rng() * 2); // 3..4
        return { type: 'BETWEEN', min, max: Math.min(20, min + width) };
      }
      case 'GREATER_THAN': {
        const threshold = Math.min(maxVal * 2 - 2, 14 + Math.floor(rng() * 6)); // 14..19
        return { type: 'GREATER_THAN', value: threshold };
      }
      case 'LESS_THAN': {
        const threshold = 6 + Math.floor(rng() * 4); // 6..9
        return { type: 'LESS_THAN', value: threshold };
      }
      case 'DIVISOR_OF': {
        const bases = [12, 18, 20, 24, 30, 36];
        return { type: 'DIVISOR_OF', value: pickRandom(rng, bases) };
      }
      case 'ALGEBRA': {
        const targetSum = 6 + Math.floor(rng() * Math.max(4, Math.min(12, maxVal)));
        const offsets =
          targetSum <= 5 ? [1, 2, 3, 4, 5] : [-3, -2, -1, 1, 2, 3, 4, 5];
        const offset = pickRandom(rng, offsets);
        return { type: 'ALGEBRA', offset, rhs: targetSum + offset };
      }
    }
  };

  const ruleKey = (r: TargetRule): string => {
    switch (r.type) {
      case 'SUM_EQ':
      case 'MULTIPLE_OF':
      case 'GREATER_THAN':
      case 'LESS_THAN':
      case 'DIVISOR_OF':
        return `${r.type}:${r.value}`;
      case 'BETWEEN':
        return `BETWEEN:${r.min}-${r.max}`;
      case 'ALGEBRA':
        return `ALGEBRA:${r.rhs - r.offset}`;
      default:
        return r.type;
    }
  };

  const tryAdd = (kind: AllowedTargetKind): boolean => {
    if (!allowedSet.has(kind)) return false;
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

  const desiredTargets = Math.max(1, difficulty.targetCount ?? 3);

  const v2Pool = allowed.filter(
    (k) =>
      k === 'BETWEEN' ||
      k === 'GREATER_THAN' ||
      k === 'LESS_THAN' ||
      k === 'DIVISOR_OF' ||
      k === 'ALGEBRA'
  );

  if (difficulty.featuredTargets && difficulty.featuredTargets.length > 0) {
    for (const featured of difficulty.featuredTargets) {
      if (targets.length >= desiredTargets) break;
      tryAdd(featured);
    }
  }

  if (difficulty.id === 'easy') {
    if (targets.length < desiredTargets) tryAdd('SUM_EQ');
    if (targets.length < desiredTargets) tryAdd(rng() < 0.5 ? 'EVEN' : 'ODD');
    if (targets.length < desiredTargets && v2Pool.length > 0 && rng() < 0.5) {
      tryAdd(pickRandom(rng, v2Pool));
    }
    if (targets.length < desiredTargets) tryAdd('SUM_EQ');
  } else if (difficulty.id === 'medium') {
    if (targets.length < desiredTargets) tryAdd('MULTIPLE_OF');
    if (targets.length < desiredTargets) {
      if (v2Pool.length > 0) {
        tryAdd(pickRandom(rng, v2Pool));
      } else {
        tryAdd('SUM_EQ');
      }
    }
    if (targets.length < desiredTargets) {
      tryAdd(rng() < 0.5 ? 'SUM_EQ' : rng() < 0.5 ? 'EVEN' : 'ODD');
    }
  } else {
    // Hard: feature PRIME / SQUARE + crisp v2 rule + SUM_EQ / MULTIPLE_OF / DIVISOR_OF
    if (targets.length < desiredTargets) {
      tryAdd(rng() < 0.5 ? 'PRIME' : 'SQUARE');
    }
    if (targets.length < desiredTargets) {
      if (v2Pool.length > 0) {
        const crispV2 = v2Pool.filter((k) => k !== 'GREATER_THAN');
        tryAdd(pickRandom(rng, crispV2.length > 0 ? crispV2 : v2Pool));
      } else {
        tryAdd(usedDescriptions.has('PRIME') ? 'SQUARE' : 'PRIME');
      }
    }
    if (targets.length < desiredTargets) {
      const thirdCandidates: AllowedTargetKind[] = [
        'DIVISOR_OF',
        'BETWEEN',
        'ALGEBRA',
        'MULTIPLE_OF',
        'SUM_EQ',
      ].filter((k) => allowedSet.has(k as AllowedTargetKind)) as AllowedTargetKind[];
      if (thirdCandidates.length > 0) {
        tryAdd(pickRandom(rng, thirdCandidates));
      }
    }
  }

  let safety = 0;
  // Avoid stacking broad parity/inequality rules on Hard to keep solver fast
  const crispAllowed =
    difficulty.id === 'hard'
      ? allowed.filter((k) => k !== 'EVEN' && k !== 'ODD' && k !== 'GREATER_THAN')
      : allowed;
  const fallbackPool = crispAllowed.length > 0 ? crispAllowed : allowed;

  while (targets.length < desiredTargets && safety < 48) {
    safety++;
    tryAdd(pickRandom(rng, fallbackPool));
  }

  return targets;
}

function makeGroupForRule(
  rng: () => number,
  rule: TargetRule,
  size: 1 | 2 | 3,
  allowedValues: CardValue[]
): CardValue[] | null {
  const maxAttempt = 100;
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

interface PlannedSlot {
  value: CardValue;
  kind: CardKind;
  keyId?: string;
}

function buildBackwardCandidate(
  seed: number,
  difficulty: DifficultyConfig
): Omit<GameState, 'movesLeft' | 'par'> {
  const rng = createRng(seed);
  const targets = chooseTargets(rng, difficulty);

  const [minCol, maxCol] = difficulty.cardsPerColumnRange;
  const numCols = difficulty.columns;

  const hasWaste = difficulty.stockSize > 0;
  const stockPlusWaste = difficulty.stockSize + (hasWaste ? 1 : 0);
  const jitter = Math.floor(rng() * 3) - 1;
  const desiredColCards = Math.max(
    numCols * minCol,
    Math.min(
      numCols * maxCol,
      difficulty.targetTotalCards + jitter - stockPlusWaste
    )
  );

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

  const groups: PlannedSlot[][] = [];
  for (const size of groupSizes) {
    const startRuleIdx = Math.floor(rng() * targets.length);
    let created: CardValue[] | null = null;
    for (let offset = 0; offset < targets.length; offset++) {
      const rule = targets[(startRuleIdx + offset) % targets.length];
      created = makeGroupForRule(rng, rule, size, difficulty.allowedCardValues);
      if (created) break;
    }
    if (!created) {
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
      groups.push(created.map((value) => ({ value, kind: 'normal' })));
    }
  }

  // Assign Key + Locked pairs strictly respecting forward solution order (key in earlier group, lock in later group)
  const special = difficulty.specialCards;
  if (special?.allowLockedAndKey && groups.length >= 4) {
    const maxPairs = Math.min(
      special.maxLockPairs ?? 1,
      Math.floor(groups.length / 3),
      KEY_GROUP_IDS.length
    );
    const pairCount =
      maxPairs > 1 && rng() < 0.45 ? 2 : maxPairs >= 1 ? 1 : 0;

    const usedKeyGroupIndices = new Set<number>();
    const split = Math.max(1, Math.floor(groups.length / 2));

    for (let p = 0; p < pairCount; p++) {
      const keyId = KEY_GROUP_IDS[p];
      const earlyCandidates: number[] = [];
      for (let gIdx = 0; gIdx < split; gIdx++) {
        if (!usedKeyGroupIndices.has(gIdx) && groups[gIdx].some((s) => s.kind === 'normal')) {
          earlyCandidates.push(gIdx);
        }
      }
      if (earlyCandidates.length === 0) break;
      const keyGroupIdx = pickRandom(rng, earlyCandidates);
      usedKeyGroupIndices.add(keyGroupIdx);

      const keySlot = groups[keyGroupIdx].find((s) => s.kind === 'normal');
      if (!keySlot) continue;

      const lateNormalSlots: PlannedSlot[] = [];
      for (let gIdx = keyGroupIdx + 1; gIdx < groups.length; gIdx++) {
        for (const slot of groups[gIdx]) {
          if (slot.kind === 'normal') {
            lateNormalSlots.push(slot);
          }
        }
      }
      if (lateNormalSlots.length === 0) continue;

      keySlot.kind = 'key';
      keySlot.keyId = keyId;

      const lockTargetCount =
        lateNormalSlots.length >= 2 && rng() < 0.35 ? 2 : 1;
      shuffleInPlace(rng, lateNormalSlots);
      for (let l = 0; l < lockTargetCount; l++) {
        lateNormalSlots[l].kind = 'locked';
        lateNormalSlots[l].keyId = keyId;
      }
    }
  }

  // Assign Wild cards on remaining normal slots (wild keeps every group >= 1..13 solvable)
  if (special?.allowWild) {
    const maxWild = special.maxWild ?? 1;
    const wildCount =
      maxWild > 1 && rng() < 0.4 ? 2 : maxWild >= 1 ? 1 : 0;
    const normalSlots: PlannedSlot[] = [];
    for (const grp of groups) {
      for (const slot of grp) {
        if (slot.kind === 'normal') normalSlots.push(slot);
      }
    }
    shuffleInPlace(rng, normalSlots);
    for (let w = 0; w < Math.min(wildCount, normalSlots.length); w++) {
      normalSlots[w].kind = 'wild';
      normalSlots[w].value = 1;
    }
  }

  // Lay groups out backwards into columns and stock+waste so clearing groups
  // in forward order G_0, G_1, ... remains valid without intra-group column blocking.
  const columns: Card[][] = Array.from({ length: numCols }, () => []);
  const stockPool: Card[] = [];
  const colRemaining = [...colBudgets];
  let cardIdCounter = 0;

  const makeCard = (slot: PlannedSlot): Card => ({
    id: `card-${seed}-${cardIdCounter++}`,
    value: slot.value,
    ...(slot.kind !== 'normal' ? { kind: slot.kind } : {}),
    ...(slot.keyId ? { keyId: slot.keyId } : {}),
  });

  let stockQuota = stockPlusWaste;
  const groupOrder = groups.map((g, idx) => ({ g, idx }));

  for (let gi = 0; gi < groupOrder.length; gi++) {
    const slots = [...groupOrder[gi].g];
    const groupsLeft = groupOrder.length - gi;

    const totalColRem = colRemaining.reduce((a, b) => a + b, 0);
    let putInStockCount = 0;
    if (stockQuota > 0 && slots.length > 0) {
      const mustPut = Math.max(0, slots.length - totalColRem);
      if (mustPut > 0) {
        putInStockCount = Math.min(stockQuota, mustPut);
      } else if (stockQuota >= groupsLeft || rng() < stockQuota / groupsLeft) {
        putInStockCount = 1;
      }
    }

    for (let s = 0; s < putInStockCount; s++) {
      const slot = slots.pop()!;
      stockPool.push(makeCard(slot));
      stockQuota--;
    }

    const availableCols: number[] = [];
    for (let c = 0; c < numCols; c++) {
      if (colRemaining[c] > 0) availableCols.push(c);
    }
    shuffleInPlace(rng, availableCols);
    availableCols.sort((a, b) => colRemaining[b] - colRemaining[a]);

    for (let vi = 0; vi < slots.length; vi++) {
      const slot = slots[vi];
      let targetCol = availableCols[vi];
      if (targetCol === undefined) {
        const fallback = colRemaining.findIndex((r) => r > 0);
        if (fallback !== -1) {
          targetCol = fallback;
        } else {
          stockPool.push(makeCard(slot));
          continue;
        }
      }
      columns[targetCol].unshift(makeCard(slot));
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
  const maxAttempts = 512;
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

  throw new Error(
    `Could not generate a solvable level for preset "${difficulty.id}" starting at seed ${seed} within ${maxAttempts} attempts.`
  );
}

export function createSeededRng(seed: number) {
  return createRng(seed);
}
