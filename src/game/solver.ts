// Pure UI-free optimal solver for Mathdeck (A* with admissible heuristic & transposition table)
import {
  canSatisfyWithWild,
  isDeadEnd as isDrawParkDeadEnd,
} from './rules';
import type { Card, GameState, TargetRule } from './types';

export type Solvability = boolean | 'unknown';

export type SolverMove =
  | { type: 'clear'; cardIds: string[]; targetIndex: number }
  | { type: 'draw' }
  | { type: 'park'; cardId: string; cellIndex: 0 | 1 };

export interface SolverLimits {
  maxNodes?: number;
  maxTimeMs?: number;
}

export interface SolverResult {
  solvable: Solvability;
  parMoves: number | null;
  solutionMoves: SolverMove[];
  nodesVisited: number;
  elapsedMs: number;
}

interface SearchState {
  columns: Card[][];
  stock: Card[];
  waste: Card | null;
  freeCells: [Card | null, Card | null];
  totalCards: number;
}

interface HeapNode {
  state: SearchState;
  g: number;
  f: number;
  parentIndex: number;
  move: SolverMove | null;
}

class MinHeap {
  private items: number[] = [];
  private nodes: HeapNode[];

  constructor(nodes: HeapNode[]) {
    this.nodes = nodes;
  }

  get size(): number {
    return this.items.length;
  }

  push(nodeIdx: number): void {
    this.items.push(nodeIdx);
    this.bubbleUp(this.items.length - 1);
  }

  pop(): number {
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private compare(aIdx: number, bIdx: number): number {
    const a = this.nodes[aIdx];
    const b = this.nodes[bIdx];
    if (a.f !== b.f) return a.f - b.f;
    // Prefer fewer cards remaining (larger clears), then deeper g
    if (a.state.totalCards !== b.state.totalCards) {
      return a.state.totalCards - b.state.totalCards;
    }
    return b.g - a.g;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.compare(this.items[index], this.items[parent]) < 0) {
        const tmp = this.items[index];
        this.items[index] = this.items[parent];
        this.items[parent] = tmp;
        index = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(index: number): void {
    const length = this.items.length;
    while (true) {
      const left = (index << 1) + 1;
      const right = left + 1;
      let smallest = index;

      if (left < length && this.compare(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }
      if (right < length && this.compare(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }
      if (smallest === index) break;

      const tmp = this.items[index];
      this.items[index] = this.items[smallest];
      this.items[smallest] = tmp;
      index = smallest;
    }
  }
}

function encodeCardKey(c: Card): string {
  if (c.kind === 'wild') return 'W';
  if (c.kind === 'locked') return `L${c.keyId ?? ''}:${c.value}`;
  if (c.kind === 'key') return `K${c.keyId ?? ''}:${c.value}`;
  return String(c.value);
}

function canonicalKey(state: SearchState): string {
  // Columns are order-independent stacks; sorting non-empty column card sequences
  // deduplicates symmetric boards safely while preserving stack order within each column.
  const colKeys: string[] = [];
  for (let i = 0; i < state.columns.length; i++) {
    const col = state.columns[i];
    if (col.length > 0) {
      colKeys.push(col.map(encodeCardKey).join(','));
    }
  }
  colKeys.sort();

  const stockKey = state.stock.map(encodeCardKey).join(',');
  const wasteKey = state.waste ? encodeCardKey(state.waste) : '';

  const fc0 = state.freeCells[0] ? encodeCardKey(state.freeCells[0]) : '';
  const fc1 = state.freeCells[1] ? encodeCardKey(state.freeCells[1]) : '';
  const fcKey = fc0 <= fc1 ? `${fc0},${fc1}` : `${fc1},${fc0}`;

  return `${colKeys.join('|')}#${stockKey}#${wasteKey}#${fcKey}`;
}

function heuristic(state: SearchState): number {
  if (state.totalCards === 0) return 0;
  return Math.ceil(state.totalCards / 3) + state.stock.length;
}

function findMatchingTargetIndex(
  targets: TargetRule[],
  fixedSum: number,
  wildCount: number
): number {
  for (let i = 0; i < targets.length; i++) {
    if (canSatisfyWithWild(fixedSum, wildCount, targets[i])) return i;
  }
  return -1;
}

interface ExposedRef {
  card: Card;
  zone: 'col' | 'waste' | 'fc';
  index: number;
}

function getExposedRefs(state: SearchState): ExposedRef[] {
  const refs: ExposedRef[] = [];
  for (let i = 0; i < state.columns.length; i++) {
    const col = state.columns[i];
    if (col.length > 0) {
      const top = col[col.length - 1];
      if (top.kind !== 'locked') {
        refs.push({ card: top, zone: 'col', index: i });
      }
    }
  }
  if (state.waste && state.waste.kind !== 'locked') {
    refs.push({ card: state.waste, zone: 'waste', index: 0 });
  }
  for (let i = 0; i < 2; i++) {
    const cell = state.freeCells[i];
    if (cell && cell.kind !== 'locked') {
      refs.push({ card: cell, zone: 'fc', index: i });
    }
  }
  return refs;
}

function applyClear(state: SearchState, chosen: ExposedRef[]): SearchState {
  const nextColumns = state.columns.slice();
  let nextStock = state.stock;
  let nextWaste = state.waste;
  let fc0 = state.freeCells[0];
  let fc1 = state.freeCells[1];

  const unlockedKeyIds = new Set<string>();
  for (let i = 0; i < chosen.length; i++) {
    const ref = chosen[i];
    if (ref.card.kind === 'key' && ref.card.keyId) {
      unlockedKeyIds.add(ref.card.keyId);
    }
    if (ref.zone === 'col') {
      nextColumns[ref.index] = nextColumns[ref.index].slice(0, -1);
    } else if (ref.zone === 'waste') {
      nextWaste = null;
    } else if (ref.index === 0) {
      fc0 = null;
    } else {
      fc1 = null;
    }
  }

  if (unlockedKeyIds.size > 0) {
    const maybeUnlock = (c: Card): Card =>
      c.kind === 'locked' && c.keyId && unlockedKeyIds.has(c.keyId)
        ? { ...c, kind: 'normal' }
        : c;

    for (let i = 0; i < nextColumns.length; i++) {
      const col = nextColumns[i];
      if (col.some((c) => c.kind === 'locked' && c.keyId && unlockedKeyIds.has(c.keyId))) {
        nextColumns[i] = col.map(maybeUnlock);
      }
    }
    if (nextStock.some((c) => c.kind === 'locked' && c.keyId && unlockedKeyIds.has(c.keyId))) {
      nextStock = nextStock.map(maybeUnlock);
    }
    if (nextWaste) nextWaste = maybeUnlock(nextWaste);
    if (fc0) fc0 = maybeUnlock(fc0);
    if (fc1) fc1 = maybeUnlock(fc1);
  }

  return {
    columns: nextColumns,
    stock: nextStock,
    waste: nextWaste,
    freeCells: [fc0, fc1],
    totalCards: state.totalCards - chosen.length,
  };
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function solve(
  level: Pick<GameState, 'columns' | 'stock' | 'waste' | 'freeCells' | 'targets'>,
  limits: SolverLimits = {}
): SolverResult {
  const maxNodes = limits.maxNodes ?? 200000;
  const maxTimeMs = limits.maxTimeMs ?? 1500;
  const startTime = nowMs();

  let totalCards = 0;
  for (const col of level.columns) totalCards += col.length;
  totalCards += level.stock.length;
  if (level.waste) totalCards += 1;
  if (level.freeCells[0]) totalCards += 1;
  if (level.freeCells[1]) totalCards += 1;

  const initialState: SearchState = {
    columns: level.columns.map((col) => [...col]),
    stock: [...level.stock],
    waste: level.waste,
    freeCells: [level.freeCells[0], level.freeCells[1]],
    totalCards,
  };

  if (totalCards === 0) {
    return {
      solvable: true,
      parMoves: 0,
      solutionMoves: [],
      nodesVisited: 1,
      elapsedMs: nowMs() - startTime,
    };
  }

  const allNodes: HeapNode[] = [
    {
      state: initialState,
      g: 0,
      f: heuristic(initialState),
      parentIndex: -1,
      move: null,
    },
  ];

  const heap = new MinHeap(allNodes);
  heap.push(0);

  const bestG = new Map<string, number>();
  bestG.set(canonicalKey(initialState), 0);

  let nodesVisited = 0;

  while (heap.size > 0) {
    if (nodesVisited >= maxNodes) {
      return {
        solvable: 'unknown',
        parMoves: null,
        solutionMoves: [],
        nodesVisited,
        elapsedMs: nowMs() - startTime,
      };
    }

    if ((nodesVisited & 511) === 0 && nowMs() - startTime >= maxTimeMs) {
      return {
        solvable: 'unknown',
        parMoves: null,
        solutionMoves: [],
        nodesVisited,
        elapsedMs: nowMs() - startTime,
      };
    }

    const curIdx = heap.pop();
    const curNode = allNodes[curIdx];
    const curKey = canonicalKey(curNode.state);
    const recordedG = bestG.get(curKey);
    if (recordedG !== undefined && curNode.g > recordedG) {
      continue;
    }

    nodesVisited++;

    if (curNode.state.totalCards === 0) {
      const solutionMoves: SolverMove[] = [];
      let traceIdx = curIdx;
      while (traceIdx !== -1) {
        const n = allNodes[traceIdx];
        if (n.move) solutionMoves.push(n.move);
        traceIdx = n.parentIndex;
      }
      solutionMoves.reverse();
      return {
        solvable: true,
        parMoves: curNode.g,
        solutionMoves,
        nodesVisited,
        elapsedMs: nowMs() - startTime,
      };
    }

    const nextG = curNode.g + 1;
    const enqueue = (nextState: SearchState, move: SolverMove) => {
      const key = canonicalKey(nextState);
      const prevG = bestG.get(key);
      if (prevG !== undefined && prevG <= nextG) return;
      bestG.set(key, nextG);
      const nextNodeIdx = allNodes.length;
      allNodes.push({
        state: nextState,
        g: nextG,
        f: nextG + heuristic(nextState),
        parentIndex: curIdx,
        move,
      });
      heap.push(nextNodeIdx);
    };

    const exposed = getExposedRefs(curNode.state);
    const expLen = exposed.length;

    // 1. Clear moves (1, 2, or 3 exposed selectable cards)
    for (let i = 0; i < expLen; i++) {
      const r1 = exposed[i];
      const v1 = r1.card.kind === 'wild' ? 0 : r1.card.value;
      const w1 = r1.card.kind === 'wild' ? 1 : 0;
      const t1 = findMatchingTargetIndex(level.targets, v1, w1);
      if (t1 !== -1) {
        const nextState = applyClear(curNode.state, [r1]);
        enqueue(nextState, {
          type: 'clear',
          cardIds: [r1.card.id],
          targetIndex: t1,
        });
      }

      for (let j = i + 1; j < expLen; j++) {
        const r2 = exposed[j];
        const v2 = v1 + (r2.card.kind === 'wild' ? 0 : r2.card.value);
        const w2 = w1 + (r2.card.kind === 'wild' ? 1 : 0);
        const t2 = findMatchingTargetIndex(level.targets, v2, w2);
        if (t2 !== -1) {
          const nextState = applyClear(curNode.state, [r1, r2]);
          enqueue(nextState, {
            type: 'clear',
            cardIds: [r1.card.id, r2.card.id],
            targetIndex: t2,
          });
        }

        for (let k = j + 1; k < expLen; k++) {
          const r3 = exposed[k];
          const v3 = v2 + (r3.card.kind === 'wild' ? 0 : r3.card.value);
          const w3 = w2 + (r3.card.kind === 'wild' ? 1 : 0);
          const t3 = findMatchingTargetIndex(level.targets, v3, w3);
          if (t3 !== -1) {
            const nextState = applyClear(curNode.state, [r1, r2, r3]);
            enqueue(nextState, {
              type: 'clear',
              cardIds: [r1.card.id, r2.card.id, r3.card.id],
              targetIndex: t3,
            });
          }
        }
      }
    }

    // 2. Draw from stock (1 move)
    if (curNode.state.stock.length > 0) {
      const [topCard, ...restStock] = curNode.state.stock;
      const nextStock = curNode.state.waste
        ? [...restStock, curNode.state.waste]
        : restStock;
      enqueue(
        {
          columns: curNode.state.columns,
          stock: nextStock,
          waste: topCard,
          freeCells: curNode.state.freeCells,
          totalCards: curNode.state.totalCards,
        },
        { type: 'draw' }
      );
    }

    // 3. Park an exposed column/waste card into first empty free cell (1 move)
    const emptyCellIdx =
      curNode.state.freeCells[0] === null
        ? 0
        : curNode.state.freeCells[1] === null
          ? 1
          : -1;

    if (emptyCellIdx !== -1) {
      for (let i = 0; i < expLen; i++) {
        const ref = exposed[i];
        if (ref.zone === 'fc') continue;
        // Avoid pointless parking of a singleton waste card when stock is empty and
        // no card is covered,? Actually keeping it general is cheap and safe for optimality.
        const nextColumns =
          ref.zone === 'col'
            ? curNode.state.columns.map((c, idx) =>
                idx === ref.index ? c.slice(0, -1) : c
              )
            : curNode.state.columns;
        const nextWaste = ref.zone === 'waste' ? null : curNode.state.waste;
        const nextFC: [Card | null, Card | null] = [
          curNode.state.freeCells[0],
          curNode.state.freeCells[1],
        ];
        nextFC[emptyCellIdx] = ref.card;
        enqueue(
          {
            columns: nextColumns,
            stock: curNode.state.stock,
            waste: nextWaste,
            freeCells: nextFC,
            totalCards: curNode.state.totalCards,
          },
          { type: 'park', cardId: ref.card.id, cellIndex: emptyCellIdx as 0 | 1 }
        );
      }
    }
  }

  return {
    solvable: false,
    parMoves: null,
    solutionMoves: [],
    nodesVisited,
    elapsedMs: nowMs() - startTime,
  };
}

export interface HintResult {
  found: boolean;
  move: SolverMove | null;
  solvable: Solvability;
}

export function getOptimalHint(
  state: GameState,
  limits: SolverLimits = {}
): HintResult {
  if (state.status !== 'playing') {
    return { found: false, move: null, solvable: false };
  }
  const result = solve(state, limits);
  if (result.solvable === true && result.solutionMoves.length > 0) {
    return {
      found: true,
      move: result.solutionMoves[0],
      solvable: true,
    };
  }
  return {
    found: false,
    move: null,
    solvable: result.solvable,
  };
}

export function detectDeadEnd(state: GameState): boolean {
  if (state.status !== 'playing' || state.movesLeft <= 0) return false;
  if (isDrawParkDeadEnd(state)) return true;
  const bounded = solve(state, { maxNodes: 600, maxTimeMs: 20 });
  return bounded.solvable === false;
}
