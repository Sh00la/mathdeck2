// Pure UI-free game types for Mathdeck

export type CardValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export type CardKind = 'normal' | 'wild' | 'locked' | 'key';

export interface Card {
  id: string;
  value: CardValue;
  kind?: CardKind;
  keyId?: string;
}

export type TargetRule =
  | { type: 'SUM_EQ'; value: number }
  | { type: 'MULTIPLE_OF'; value: number }
  | { type: 'PRIME' }
  | { type: 'SQUARE' }
  | { type: 'EVEN' }
  | { type: 'ODD' }
  | { type: 'BETWEEN'; min: number; max: number }
  | { type: 'GREATER_THAN'; value: number }
  | { type: 'LESS_THAN'; value: number }
  | { type: 'DIVISOR_OF'; value: number }
  | { type: 'ALGEBRA'; offset: number; rhs: number };

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GameSnapshot {
  columns: Card[][];
  stock: Card[];
  waste: Card | null;
  freeCells: [Card | null, Card | null];
  movesLeft: number;
  movesUsed: number;
  streak: number;
}

export interface GameState {
  levelNumber: number;
  columns: Card[][];
  stock: Card[];
  waste: Card | null;
  freeCells: [Card | null, Card | null];
  selection: string[];
  targets: TargetRule[];
  movesLeft: number;
  movesUsed: number;
  par: number;
  streak: number;
  rewindUsed: boolean;
  history: GameSnapshot[];
  status: GameStatus;
}

export interface SubmitResult {
  state: GameState;
  accepted: boolean;
  momentumTriggered: boolean;
  unlockedCardIds: string[];
}
