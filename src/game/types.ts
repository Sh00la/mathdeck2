// Pure UI-free game types for Mathdeck (Stage 1 placeholder)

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
