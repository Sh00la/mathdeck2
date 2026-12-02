// Pure UI-free rules for Pair Rush (60-second 4x3 grid speed mode)
import { createRng } from './rng';

export const PAIR_RUSH_COLS = 4;
export const PAIR_RUSH_ROWS = 3;
export const PAIR_RUSH_GRID_SIZE = PAIR_RUSH_COLS * PAIR_RUSH_ROWS;
export const PAIR_RUSH_DURATION_MS = 60_000;
export const PAIR_RUSH_MAX_MULTIPLIER = 5;
export const PAIR_RUSH_TARGET_CHANGE_EVERY = 5;
export const PAIR_RUSH_CHAIN_TIME_BONUS_EVERY = 5;
export const PAIR_RUSH_TIME_BONUS_MS = 2000;
export const PAIR_RUSH_BASE_POINTS = 10;

const MIN_TARGET = 8;
const MAX_TARGET = 18;
const MIN_TILE_VALUE = 1;
const MAX_TILE_VALUE = 13;

export interface PairRushTile {
  id: string;
  value: number;
}

export interface PairRushState {
  tiles: PairRushTile[];
  target: number;
  selectedIndex: number | null;
  score: number;
  clears: number;
  chain: number;
  multiplier: number;
  bestChain: number;
  bestMultiplier: number;
  nextTileSeq: number;
  regenerations: number;
}

export type PairRushMoveOutcome =
  | 'ignored'
  | 'selected'
  | 'deselected'
  | 'matched'
  | 'mismatch';

export interface PairRushMoveResult {
  state: PairRushState;
  outcome: PairRushMoveOutcome;
  pointsAwarded: number;
  timeBonusMs: number;
  targetChanged: boolean;
  regenerated: boolean;
  newChain: number;
  matchedIndices: [number, number] | null;
  rejectedIndices: [number, number] | null;
  newTileIds: string[];
}

export function hasValidPair(
  tiles: readonly PairRushTile[],
  target: number
): boolean {
  for (let i = 0; i < tiles.length; i++) {
    const a = tiles[i].value;
    for (let j = i + 1; j < tiles.length; j++) {
      if (a + tiles[j].value === target) {
        return true;
      }
    }
  }
  return false;
}

export function findValidPairIndices(
  tiles: readonly PairRushTile[],
  target: number
): [number, number] | null {
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      if (tiles[i].value + tiles[j].value === target) {
        return [i, j];
      }
    }
  }
  return null;
}

function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pickRandomTileValue(rng: () => number, target: number): number {
  // Prefer values that can actually pair with another 1..13 tile to hit target
  const maxUseful = Math.min(MAX_TILE_VALUE, Math.max(2, target - 1));
  const minUseful = Math.max(MIN_TILE_VALUE, target - MAX_TILE_VALUE);
  if (minUseful <= maxUseful && rng() < 0.85) {
    return randomInt(rng, minUseful, maxUseful);
  }
  return randomInt(rng, MIN_TILE_VALUE, MAX_TILE_VALUE);
}

export function pickNextPairRushTarget(
  rng: () => number,
  previousTarget?: number
): number {
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = randomInt(rng, MIN_TARGET, MAX_TARGET);
    if (candidate !== previousTarget) {
      return candidate;
    }
  }
  return previousTarget === 14 ? 12 : 14;
}

function generateValidGrid(
  target: number,
  rng: () => number,
  startSeq: number
): { tiles: PairRushTile[]; nextTileSeq: number } {
  let seq = startSeq;
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate: PairRushTile[] = [];
    for (let i = 0; i < PAIR_RUSH_GRID_SIZE; i++) {
      candidate.push({
        id: `pr-${seq++}`,
        value: pickRandomTileValue(rng, target),
      });
    }
    if (hasValidPair(candidate, target)) {
      return { tiles: candidate, nextTileSeq: seq };
    }
  }

  // Guaranteed fallback: inject one valid pair into two distinct positions
  const fallback: PairRushTile[] = [];
  for (let i = 0; i < PAIR_RUSH_GRID_SIZE; i++) {
    fallback.push({
      id: `pr-${seq++}`,
      value: pickRandomTileValue(rng, target),
    });
  }
  const minA = Math.max(MIN_TILE_VALUE, target - MAX_TILE_VALUE);
  const maxA = Math.min(MAX_TILE_VALUE, target - MIN_TILE_VALUE);
  const valA = randomInt(rng, minA, maxA);
  const valB = target - valA;
  const idxA = randomInt(rng, 0, PAIR_RUSH_GRID_SIZE - 1);
  let idxB = randomInt(rng, 0, PAIR_RUSH_GRID_SIZE - 2);
  if (idxB >= idxA) idxB += 1;
  fallback[idxA] = { id: `pr-${seq++}`, value: valA };
  fallback[idxB] = { id: `pr-${seq++}`, value: valB };
  return { tiles: fallback, nextTileSeq: seq };
}

export function createPairRushState(
  seed: number = Date.now(),
  initialTarget?: number
): PairRushState {
  const rng = createRng(seed);
  const target = initialTarget ?? 14;
  const { tiles, nextTileSeq } = generateValidGrid(target, rng, 1);

  return {
    tiles,
    target,
    selectedIndex: null,
    score: 0,
    clears: 0,
    chain: 0,
    multiplier: 1,
    bestChain: 0,
    bestMultiplier: 1,
    nextTileSeq,
    regenerations: 0,
  };
}

function refillGridAfterMatch(
  tiles: readonly PairRushTile[],
  idxA: number,
  idxB: number,
  target: number,
  rng: () => number,
  startSeq: number
): { tiles: PairRushTile[]; nextTileSeq: number; newTileIds: string[] } {
  const clearedSet = new Set([idxA, idxB]);
  const next = new Array<PairRushTile>(PAIR_RUSH_GRID_SIZE);
  const newTileIds: string[] = [];
  let seq = startSeq;

  // Drop remaining tiles downward per column and spawn fresh tiles at top
  for (let col = 0; col < PAIR_RUSH_COLS; col++) {
    const survivors: PairRushTile[] = [];
    for (let row = 0; row < PAIR_RUSH_ROWS; row++) {
      const idx = row * PAIR_RUSH_COLS + col;
      if (!clearedSet.has(idx)) {
        survivors.push(tiles[idx]);
      }
    }
    const missingCount = PAIR_RUSH_ROWS - survivors.length;
    const spawned: PairRushTile[] = [];
    for (let m = 0; m < missingCount; m++) {
      const id = `pr-${seq++}`;
      newTileIds.push(id);
      spawned.push({
        id,
        value: pickRandomTileValue(rng, target),
      });
    }
    const colTiles = [...spawned, ...survivors];
    for (let row = 0; row < PAIR_RUSH_ROWS; row++) {
      next[row * PAIR_RUSH_COLS + col] = colTiles[row];
    }
  }

  return { tiles: next, nextTileSeq: seq, newTileIds };
}

export function selectPairRushTile(
  state: PairRushState,
  index: number,
  rng: () => number = Math.random
): PairRushMoveResult {
  if (index < 0 || index >= state.tiles.length) {
    return {
      state,
      outcome: 'ignored',
      pointsAwarded: 0,
      timeBonusMs: 0,
      targetChanged: false,
      regenerated: false,
      newChain: state.chain,
      matchedIndices: null,
      rejectedIndices: null,
      newTileIds: [],
    };
  }

  if (state.selectedIndex === null) {
    return {
      state: {
        ...state,
        selectedIndex: index,
      },
      outcome: 'selected',
      pointsAwarded: 0,
      timeBonusMs: 0,
      targetChanged: false,
      regenerated: false,
      newChain: state.chain,
      matchedIndices: null,
      rejectedIndices: null,
      newTileIds: [],
    };
  }

  if (state.selectedIndex === index) {
    return {
      state: {
        ...state,
        selectedIndex: null,
      },
      outcome: 'deselected',
      pointsAwarded: 0,
      timeBonusMs: 0,
      targetChanged: false,
      regenerated: false,
      newChain: state.chain,
      matchedIndices: null,
      rejectedIndices: null,
      newTileIds: [],
    };
  }

  const firstIdx = state.selectedIndex;
  const secondIdx = index;
  const sum = state.tiles[firstIdx].value + state.tiles[secondIdx].value;

  if (sum !== state.target) {
    return {
      state: {
        ...state,
        selectedIndex: null,
        chain: 0,
        multiplier: 1,
      },
      outcome: 'mismatch',
      pointsAwarded: 0,
      timeBonusMs: 0,
      targetChanged: false,
      regenerated: false,
      newChain: 0,
      matchedIndices: null,
      rejectedIndices: [firstIdx, secondIdx],
      newTileIds: [],
    };
  }

  // Valid pair cleared
  const pointsAwarded = PAIR_RUSH_BASE_POINTS * state.multiplier;
  const nextClears = state.clears + 1;
  const nextChain = state.chain + 1;
  const nextMultiplier = Math.min(PAIR_RUSH_MAX_MULTIPLIER, nextChain + 1);
  const timeBonusMs =
    nextChain % PAIR_RUSH_CHAIN_TIME_BONUS_EVERY === 0
      ? PAIR_RUSH_TIME_BONUS_MS
      : 0;

  const targetChanged = nextClears % PAIR_RUSH_TARGET_CHANGE_EVERY === 0;
  const nextTarget = targetChanged
    ? pickNextPairRushTarget(rng, state.target)
    : state.target;

  const refilled = refillGridAfterMatch(
    state.tiles,
    firstIdx,
    secondIdx,
    nextTarget,
    rng,
    state.nextTileSeq
  );

  let nextTiles = refilled.tiles;
  let nextSeq = refilled.nextTileSeq;
  let newTileIds = refilled.newTileIds;
  let regenerated = false;

  if (!hasValidPair(nextTiles, nextTarget)) {
    const regen = generateValidGrid(nextTarget, rng, nextSeq);
    nextTiles = regen.tiles;
    nextSeq = regen.nextTileSeq;
    newTileIds = nextTiles.map((t) => t.id);
    regenerated = true;
  }

  return {
    state: {
      tiles: nextTiles,
      target: nextTarget,
      selectedIndex: null,
      score: state.score + pointsAwarded,
      clears: nextClears,
      chain: nextChain,
      multiplier: nextMultiplier,
      bestChain: Math.max(state.bestChain, nextChain),
      bestMultiplier: Math.max(state.bestMultiplier, state.multiplier),
      nextTileSeq: nextSeq,
      regenerations: state.regenerations + (regenerated ? 1 : 0),
    },
    outcome: 'matched',
    pointsAwarded,
    timeBonusMs,
    targetChanged,
    regenerated,
    newChain: nextChain,
    matchedIndices: [firstIdx, secondIdx],
    rejectedIndices: null,
    newTileIds,
  };
}
