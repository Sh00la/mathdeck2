// Pure UI-free game types for Mathdeck

export type CardValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  id: string;
  value: CardValue;
}

export type TargetRule =
  | { type: 'SUM_EQ'; value: number }
  | { type: 'MULTIPLE_OF'; value: number }
  | { type: 'PRIME' }
  | { type: 'SQUARE' }
  | { type: 'EVEN' }
  | { type: 'ODD' };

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
}
