// Pure UI-free target & game rules module
import type {
  Card,
  CardValue,
  GameSnapshot,
  GameState,
  SubmitResult,
  TargetRule,
} from './types';

function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  const limit = Math.floor(Math.sqrt(n));
  for (let i = 3; i <= limit; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

function isPerfectSquare(n: number): boolean {
  if (!Number.isInteger(n) || n < 1) return false;
  const root = Math.round(Math.sqrt(n));
  return root * root === n;
}

export function satisfiesRule(rule: TargetRule, sum: number): boolean {
  if (!Number.isInteger(sum)) return false;
  switch (rule.type) {
    case 'SUM_EQ':
      return sum === rule.value;
    case 'MULTIPLE_OF':
      return rule.value > 0 && sum > 0 && sum % rule.value === 0;
    case 'PRIME':
      return isPrime(sum);
    case 'SQUARE':
      return isPerfectSquare(sum);
    case 'EVEN':
      return sum > 0 && sum % 2 === 0;
    case 'ODD':
      return sum > 0 && sum % 2 === 1;
    case 'BETWEEN':
      return sum >= rule.min && sum <= rule.max;
    case 'GREATER_THAN':
      return sum > rule.value;
    case 'LESS_THAN':
      return sum > 0 && sum < rule.value;
    case 'DIVISOR_OF':
      return sum > 0 && rule.value > 0 && rule.value % sum === 0;
    case 'ALGEBRA':
      return sum === rule.rhs - rule.offset;
  }
}

export function describeRule(rule: TargetRule): string {
  switch (rule.type) {
    case 'SUM_EQ':
      return `= ${rule.value}`;
    case 'MULTIPLE_OF':
      return `multiple of ${rule.value}`;
    case 'PRIME':
      return 'prime';
    case 'SQUARE':
      return 'square';
    case 'EVEN':
      return 'even';
    case 'ODD':
      return 'odd';
    case 'BETWEEN':
      return `${rule.min}–${rule.max}`;
    case 'GREATER_THAN':
      return `> ${rule.value}`;
    case 'LESS_THAN':
      return `< ${rule.value}`;
    case 'DIVISOR_OF':
      return `divides ${rule.value}`;
    case 'ALGEBRA':
      return rule.offset >= 0
        ? `x + ${rule.offset} = ${rule.rhs}`
        : `x - ${Math.abs(rule.offset)} = ${rule.rhs}`;
  }
}

export function resolveWildValues(
  fixedSum: number,
  wildCount: number,
  rule: TargetRule
): CardValue[] | null {
  if (wildCount === 0) {
    return satisfiesRule(rule, fixedSum) ? [] : null;
  }
  if (wildCount === 1) {
    for (let v = 1; v <= 13; v++) {
      if (satisfiesRule(rule, fixedSum + v)) {
        return [v as CardValue];
      }
    }
    return null;
  }
  if (wildCount === 2) {
    for (let total = 2; total <= 26; total++) {
      if (!satisfiesRule(rule, fixedSum + total)) continue;
      const w1 = Math.max(1, total - 13);
      const w2 = total - w1;
      return [w1 as CardValue, w2 as CardValue];
    }
    return null;
  }
  if (wildCount === 3) {
    for (let total = 3; total <= 39; total++) {
      if (!satisfiesRule(rule, fixedSum + total)) continue;
      const w1 = Math.max(1, total - 26);
      const rem = total - w1;
      const w2 = Math.max(1, rem - 13);
      const w3 = rem - w2;
      return [w1 as CardValue, w2 as CardValue, w3 as CardValue];
    }
    return null;
  }
  return null;
}

export function canSatisfyWithWild(
  fixedSum: number,
  wildCount: number,
  rule: TargetRule
): boolean {
  if (wildCount === 0) return satisfiesRule(rule, fixedSum);
  const minWild = wildCount;
  const maxWild = wildCount * 13;
  for (let total = minWild; total <= maxWild; total++) {
    if (satisfiesRule(rule, fixedSum + total)) return true;
  }
  return false;
}

export function checkTargetRule(sum: number, rule: TargetRule): boolean {
  return satisfiesRule(rule, sum);
}

export function calculateStars(movesUsed: number, par: number): 1 | 2 | 3 {
  if (movesUsed <= par) return 3;
  if (movesUsed <= par + 2) return 2;
  return 1;
}

function takeSnapshot(state: GameState): GameSnapshot {
  return {
    columns: state.columns.map((col) => [...col]),
    stock: [...state.stock],
    waste: state.waste,
    freeCells: [state.freeCells[0], state.freeCells[1]],
    movesLeft: state.movesLeft,
    movesUsed: state.movesUsed,
    streak: state.streak,
  };
}

export function getExposedCards(state: GameState): Card[] {
  const exposed: Card[] = [];
  for (const col of state.columns) {
    if (col.length > 0) {
      const top = col[col.length - 1];
      if (top.kind !== 'locked') exposed.push(top);
    }
  }
  if (state.waste && state.waste.kind !== 'locked') {
    exposed.push(state.waste);
  }
  for (const cell of state.freeCells) {
    if (cell && cell.kind !== 'locked') {
      exposed.push(cell);
    }
  }
  return exposed;
}

export function isCardExposed(state: GameState, cardId: string): boolean {
  return getExposedCards(state).some((card) => card.id === cardId);
}

export function isCardInFreeCell(state: GameState, cardId: string): boolean {
  return state.freeCells.some((cell) => cell?.id === cardId);
}

export function canParkSelectedCard(state: GameState): boolean {
  if (state.status !== 'playing' || state.movesLeft <= 0) return false;
  if (state.selection.length !== 1) return false;
  const cardId = state.selection[0];
  if (!isCardExposed(state, cardId)) return false;
  if (isCardInFreeCell(state, cardId)) return false;
  return state.freeCells.some((cell) => cell === null);
}

export function getSelectedCards(state: GameState): Card[] {
  const exposedById = new Map(getExposedCards(state).map((c) => [c.id, c]));
  const result: Card[] = [];
  for (const id of state.selection) {
    const card = exposedById.get(id);
    if (card) result.push(card);
  }
  return result;
}

export function getSelectionStats(state: GameState): {
  fixedSum: number;
  wildCount: number;
} {
  let fixedSum = 0;
  let wildCount = 0;
  for (const card of getSelectedCards(state)) {
    if (card.kind === 'wild') {
      wildCount++;
    } else {
      fixedSum += card.value;
    }
  }
  return { fixedSum, wildCount };
}

export function getSelectedSum(state: GameState): number {
  return getSelectionStats(state).fixedSum;
}

export function selectCard(state: GameState, cardId: string): GameState {
  if (state.status !== 'playing') return state;
  if (!isCardExposed(state, cardId)) return state;
  if (state.selection.includes(cardId)) return state;
  if (state.selection.length >= 3) return state;
  return {
    ...state,
    selection: [...state.selection, cardId],
  };
}

export function deselectCard(state: GameState, cardId: string): GameState {
  if (!state.selection.includes(cardId)) return state;
  return {
    ...state,
    selection: state.selection.filter((id) => id !== cardId),
  };
}

function isBoardCleared(
  columns: Card[][],
  stock: Card[],
  waste: Card | null,
  freeCells: [Card | null, Card | null]
): boolean {
  return (
    columns.every((col) => col.length === 0) &&
    stock.length === 0 &&
    waste === null &&
    freeCells.every((cell) => cell === null)
  );
}

export function submitToTarget(
  state: GameState,
  targetIndex: number
): SubmitResult {
  if (state.status !== 'playing' || state.movesLeft <= 0) {
    return {
      state,
      accepted: false,
      momentumTriggered: false,
      unlockedCardIds: [],
    };
  }
  const target = state.targets[targetIndex];
  if (!target || state.selection.length === 0) {
    return {
      state,
      accepted: false,
      momentumTriggered: false,
      unlockedCardIds: [],
    };
  }

  const selectedCards = getSelectedCards(state);
  if (selectedCards.length !== state.selection.length) {
    return {
      accepted: false,
      momentumTriggered: false,
      unlockedCardIds: [],
      state: state.streak === 0 ? state : { ...state, streak: 0 },
    };
  }

  let fixedSum = 0;
  let wildCount = 0;
  for (const card of selectedCards) {
    if (card.kind === 'locked') {
      return {
        accepted: false,
        momentumTriggered: false,
        unlockedCardIds: [],
        state: state.streak === 0 ? state : { ...state, streak: 0 },
      };
    }
    if (card.kind === 'wild') wildCount++;
    else fixedSum += card.value;
  }

  if (resolveWildValues(fixedSum, wildCount, target) === null) {
    return {
      accepted: false,
      momentumTriggered: false,
      unlockedCardIds: [],
      state: state.streak === 0 ? state : { ...state, streak: 0 },
    };
  }

  const snapshot = takeSnapshot(state);
  const selectedSet = new Set(state.selection);

  const unlockedKeyIds = new Set<string>();
  for (const card of selectedCards) {
    if (card.kind === 'key' && card.keyId) {
      unlockedKeyIds.add(card.keyId);
    }
  }

  const unlockedCardIds: string[] = [];
  const maybeUnlock = (card: Card): Card => {
    if (
      unlockedKeyIds.size > 0 &&
      card.kind === 'locked' &&
      card.keyId &&
      unlockedKeyIds.has(card.keyId)
    ) {
      unlockedCardIds.push(card.id);
      return { ...card, kind: 'normal' };
    }
    return card;
  };

  const nextColumns = state.columns.map((col) => {
    const trimmed =
      col.length > 0 && selectedSet.has(col[col.length - 1].id)
        ? col.slice(0, -1)
        : col;
    return unlockedKeyIds.size > 0 ? trimmed.map(maybeUnlock) : trimmed;
  });

  const nextStock =
    unlockedKeyIds.size > 0 ? state.stock.map(maybeUnlock) : state.stock;

  const rawNextWaste =
    state.waste && selectedSet.has(state.waste.id) ? null : state.waste;
  const nextWaste = rawNextWaste ? maybeUnlock(rawNextWaste) : null;

  const rawFc0 =
    state.freeCells[0] && selectedSet.has(state.freeCells[0].id)
      ? null
      : state.freeCells[0];
  const rawFc1 =
    state.freeCells[1] && selectedSet.has(state.freeCells[1].id)
      ? null
      : state.freeCells[1];
  const nextFreeCells: [Card | null, Card | null] = [
    rawFc0 ? maybeUnlock(rawFc0) : null,
    rawFc1 ? maybeUnlock(rawFc1) : null,
  ];

  const rawStreak = state.streak + 1;
  const momentumTriggered = rawStreak >= 3;
  const nextStreak = momentumTriggered ? 0 : rawStreak;
  const bonusMoves = momentumTriggered ? 1 : 0;

  const nextMovesLeft = Math.max(0, state.movesLeft - 1 + bonusMoves);
  const nextMovesUsed = state.movesUsed + 1;

  const cleared = isBoardCleared(
    nextColumns,
    nextStock,
    nextWaste,
    nextFreeCells
  );
  const nextStatus = cleared
    ? 'won'
    : nextMovesLeft <= 0
      ? 'lost'
      : 'playing';

  return {
    accepted: true,
    momentumTriggered,
    unlockedCardIds,
    state: {
      ...state,
      columns: nextColumns,
      stock: nextStock,
      waste: nextWaste,
      freeCells: nextFreeCells,
      selection: [],
      movesLeft: nextMovesLeft,
      movesUsed: nextMovesUsed,
      streak: nextStreak,
      history: [...state.history, snapshot].slice(-5),
      status: nextStatus,
    },
  };
}

export function drawFromStock(state: GameState): GameState {
  if (state.status !== 'playing' || state.movesLeft <= 0) return state;
  if (state.stock.length === 0) return state;

  const snapshot = takeSnapshot(state);
  const [topCard, ...restStock] = state.stock;
  const nextStock = state.waste ? [...restStock, state.waste] : restStock;
  const removedWasteId = state.waste?.id;
  const nextSelection = removedWasteId
    ? state.selection.filter((id) => id !== removedWasteId)
    : state.selection;

  const nextMovesLeft = Math.max(0, state.movesLeft - 1);
  const nextStatus = nextMovesLeft <= 0 ? 'lost' : 'playing';

  return {
    ...state,
    stock: nextStock,
    waste: topCard,
    selection: nextSelection,
    movesLeft: nextMovesLeft,
    movesUsed: state.movesUsed + 1,
    history: [...state.history, snapshot].slice(-5),
    status: nextStatus,
  };
}

export function parkToFreeCell(
  state: GameState,
  cellIndex: 0 | 1
): { state: GameState; parked: boolean } {
  if (state.status !== 'playing' || state.movesLeft <= 0) {
    return { state, parked: false };
  }
  if (state.freeCells[cellIndex] !== null) {
    return { state, parked: false };
  }
  if (state.selection.length !== 1) {
    return { state, parked: false };
  }

  const cardId = state.selection[0];
  if (isCardInFreeCell(state, cardId)) {
    return { state, parked: false };
  }

  let parkedCard: Card | null = null;
  const nextColumns = state.columns.map((col) => {
    if (col.length > 0 && col[col.length - 1].id === cardId) {
      parkedCard = col[col.length - 1];
      return col.slice(0, -1);
    }
    return col;
  });

  let nextWaste = state.waste;
  if (!parkedCard && state.waste && state.waste.id === cardId) {
    parkedCard = state.waste;
    nextWaste = null;
  }

  if (!parkedCard || (parkedCard as Card).kind === 'locked') {
    return { state, parked: false };
  }

  const snapshot = takeSnapshot(state);
  const nextFreeCells: [Card | null, Card | null] = [
    state.freeCells[0],
    state.freeCells[1],
  ];
  nextFreeCells[cellIndex] = parkedCard;

  const nextMovesLeft = Math.max(0, state.movesLeft - 1);
  const nextStatus = nextMovesLeft <= 0 ? 'lost' : 'playing';

  return {
    parked: true,
    state: {
      ...state,
      columns: nextColumns,
      waste: nextWaste,
      freeCells: nextFreeCells,
      selection: [],
      movesLeft: nextMovesLeft,
      movesUsed: state.movesUsed + 1,
      history: [...state.history, snapshot].slice(-5),
      status: nextStatus,
    },
  };
}

export function rewindMoves(
  state: GameState,
  steps = 5,
  allowExtra = false
): GameState {
  if ((!allowExtra && state.rewindUsed) || state.history.length === 0) {
    return state;
  }

  const actualSteps = Math.min(steps, state.history.length);
  const targetIndex = state.history.length - actualSteps;
  const snapshot = state.history[targetIndex];

  return {
    ...state,
    columns: snapshot.columns.map((col) => [...col]),
    stock: [...snapshot.stock],
    waste: snapshot.waste,
    freeCells: [snapshot.freeCells[0], snapshot.freeCells[1]],
    movesLeft: snapshot.movesLeft,
    movesUsed: snapshot.movesUsed,
    streak: snapshot.streak,
    selection: [],
    rewindUsed: true,
    history: state.history.slice(0, targetIndex),
    status: 'playing',
  };
}

export function addBonusMoves(state: GameState, amount = 3): GameState {
  if (amount <= 0 || state.status === 'won') return state;
  const nextMoves = state.movesLeft + Math.floor(amount);
  return {
    ...state,
    movesLeft: nextMoves,
    status: nextMoves > 0 ? 'playing' : state.status,
  };
}

export function canClearAnyTarget(state: GameState): boolean {
  if (state.movesLeft <= 0) return false;
  const exposed = getExposedCards(state);
  const n = exposed.length;
  if (n === 0) return false;

  const isWild = (c: Card) => (c.kind === 'wild' ? 1 : 0);
  const valOf = (c: Card) => (c.kind === 'wild' ? 0 : c.value);

  for (let i = 0; i < n; i++) {
    const s1 = valOf(exposed[i]);
    const w1 = isWild(exposed[i]);
    if (state.targets.some((t) => canSatisfyWithWild(s1, w1, t))) return true;
    for (let j = i + 1; j < n; j++) {
      const s2 = s1 + valOf(exposed[j]);
      const w2 = w1 + isWild(exposed[j]);
      if (state.targets.some((t) => canSatisfyWithWild(s2, w2, t))) return true;
      for (let k = j + 1; k < n; k++) {
        const s3 = s2 + valOf(exposed[k]);
        const w3 = w2 + isWild(exposed[k]);
        if (state.targets.some((t) => canSatisfyWithWild(s3, w3, t))) {
          return true;
        }
      }
    }
  }
  return false;
}

function encodeCardKey(c: Card): string {
  if (c.kind === 'wild') return 'W';
  if (c.kind === 'locked') return `L${c.keyId ?? ''}:${c.value}`;
  if (c.kind === 'key') return `K${c.keyId ?? ''}:${c.value}`;
  return String(c.value);
}

export function isDeadEnd(state: GameState): boolean {
  if (state.status !== 'playing' || state.movesLeft <= 0) return false;
  if (canClearAnyTarget(state)) return false;
  if (state.movesLeft <= 1) return true;

  // Bounded BFS over draw & park actions within movesLeft - 1 moves
  // to check if any sequence of draws or parks can create a valid clear.
  const queue: GameState[] = [{ ...state, selection: [], history: [] }];
  const visited = new Set<string>();
  const MAX_VISITED = 400;

  const stateKey = (s: GameState) =>
    `${s.columns.map((c) => c.map(encodeCardKey).join(',')).join('|')}#${s.stock.map(encodeCardKey).join(',')}#${s.waste ? encodeCardKey(s.waste) : ''}#${s.freeCells.map((f) => (f ? encodeCardKey(f) : '')).join(',')}`;

  visited.add(stateKey(queue[0]));

  while (queue.length > 0 && visited.size < MAX_VISITED) {
    const cur = queue.shift()!;
    if (cur.movesLeft <= 1) continue;

    // Try draw
    if (cur.stock.length > 0) {
      const drawn = drawFromStock(cur);
      if (canClearAnyTarget(drawn)) return false;
      if (drawn.movesLeft > 1) {
        const key = stateKey(drawn);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(drawn);
        }
      }
    }

    // Try parking each selectable column/waste card into first available empty free cell
    const emptyCellIdx =
      cur.freeCells[0] === null ? 0 : cur.freeCells[1] === null ? 1 : -1;
    if (emptyCellIdx !== -1) {
      const parkCandidates: string[] = [];
      for (const col of cur.columns) {
        if (col.length > 0) {
          const top = col[col.length - 1];
          if (top.kind !== 'locked') parkCandidates.push(top.id);
        }
      }
      if (cur.waste && cur.waste.kind !== 'locked') {
        parkCandidates.push(cur.waste.id);
      }

      for (const id of parkCandidates) {
        const { state: parked, parked: ok } = parkToFreeCell(
          { ...cur, selection: [id] },
          emptyCellIdx as 0 | 1
        );
        if (!ok) continue;
        if (canClearAnyTarget(parked)) return false;
        if (parked.movesLeft > 1) {
          const key = stateKey(parked);
          if (!visited.has(key)) {
            visited.add(key);
            queue.push(parked);
          }
        }
      }
    }
  }

  // If search budget ran out before exhausting draw/park space, do not falsely claim dead end
  if (queue.length > 0) return false;

  return true;
}

export function createSampleLevelState(): GameState {
  const columnValues: CardValue[][] = [
    [9, 4, 2, 8],
    [5, 7, 1],
    [13, 6, 3, 10],
    [2, 11, 4],
    [8, 5, 12],
    [1, 9, 6, 7],
  ];

  const stockValues: CardValue[] = [3, 6, 11, 2, 9, 4, 8, 1];

  return {
    levelNumber: 1,
    columns: columnValues.map((col, colIdx) =>
      col.map((value, cardIdx) => ({
        id: `col-${colIdx}-${cardIdx}`,
        value,
      }))
    ),
    stock: stockValues.map((value, idx) => ({
      id: `stock-${idx}`,
      value,
    })),
    waste: { id: 'waste-0', value: 5 },
    freeCells: [null, null],
    selection: [],
    targets: [
      { type: 'SUM_EQ', value: 10 },
      { type: 'MULTIPLE_OF', value: 3 },
      { type: 'PRIME' },
    ],
    movesLeft: 20,
    movesUsed: 0,
    par: 12,
    streak: 0,
    rewindUsed: false,
    history: [],
    status: 'playing',
  };
}
