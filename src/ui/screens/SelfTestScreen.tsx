import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  DIFFICULTY_PRESETS,
  generateLevel,
  type DifficultyId,
} from '../../game/level';
import {
  calculateStars,
  createSampleLevelState,
  describeRule,
  deselectCard,
  drawFromStock,
  isCardExposed,
  parkToFreeCell,
  resolveWildValues,
  rewindMoves,
  satisfiesRule,
  selectCard,
  submitToTarget,
} from '../../game/rules';
import { detectDeadEnd, getOptimalHint, solve } from '../../game/solver';
import {
  QUEST_WORLDS,
  getQuestDifficultyConfig,
  getQuestLevelSeed,
  getWorldCompletedCount,
  getWorldStars,
  isLevelUnlocked,
  isWorldUnlocked,
  type QuestSave,
} from '../../game/worlds';
import {
  buildDailyShareText,
  createDefaultDailySave,
  generateDailyLevel,
  getDailyDifficultyConfig,
  getEffectiveStreak,
  getPuzzleNumber,
  getRecentDailyCalendar,
  getUtcDateKey,
  recordDailyScoredAttempt,
} from '../../game/daily';
import {
  TUTORIAL_LESSONS,
} from '../../game/tutorial';
import type { GameState } from '../../game/types';
import { GameProvider, useGame } from '../../state/gameStore';
import {
  SAVE_KEY,
  calculateCoinReward,
  loadSave,
  markCoachMarkSeen,
  markLessonCompleted,
  markTutorialCompleted,
  migrate,
  recordDailyResult,
  recordLevelWin,
  recordQuestLevelWin,
  resetProgress,
} from '../../state/save';
import { SettingsProvider } from '../../state/settingsStore';
import {
  CoachMarkModal,
  DailyResultScreen,
  LoseScreen,
  TutorialOverlay,
  WinScreen,
} from '../components';
import { DailyScreen } from './DailyScreen';
import { GameBoard } from './GameScreen';
import { LearnScreen } from './LearnScreen';

interface TestCaseResult {
  name: string;
  passed: boolean;
  detail: string;
}

function runSelfTests(): TestCaseResult[] {
  const results: TestCaseResult[] = [];

  const check = (name: string, passed: boolean, detail = '') => {
    results.push({ name, passed, detail });
  };

  // 1. SUM_EQ 10
  const sumEq10 = { type: 'SUM_EQ', value: 10 } as const;
  check(
    'SUM_EQ 10 accepts 4 + 6 and rejects 4 + 5',
    satisfiesRule(sumEq10, 4 + 6) === true &&
      satisfiesRule(sumEq10, 4 + 5) === false,
    `4+6=${satisfiesRule(sumEq10, 10)}, 4+5=${satisfiesRule(sumEq10, 9)}`
  );

  // 2. MULTIPLE_OF 3
  const mult3 = { type: 'MULTIPLE_OF', value: 3 } as const;
  check(
    'MULTIPLE_OF 3 accepts 9 and rejects 10',
    satisfiesRule(mult3, 9) === true && satisfiesRule(mult3, 10) === false,
    `9=${satisfiesRule(mult3, 9)}, 10=${satisfiesRule(mult3, 10)}`
  );

  // 3. PRIME
  const primeRule = { type: 'PRIME' } as const;
  const primes = [2, 3, 5, 7, 11, 13];
  const nonPrimes = [1, 4, 9];
  const primesPass =
    primes.every((n) => satisfiesRule(primeRule, n)) &&
    nonPrimes.every((n) => !satisfiesRule(primeRule, n));
  check(
    'PRIME accepts 2,3,5,7,11,13 and rejects 1,4,9',
    primesPass,
    `primes=${primes.map((n) => satisfiesRule(primeRule, n)).join(',')}`
  );

  // 4. SQUARE
  const squareRule = { type: 'SQUARE' } as const;
  const squaresPass =
    [4, 9, 16].every((n) => satisfiesRule(squareRule, n)) &&
    satisfiesRule(squareRule, 8) === false;
  check(
    'SQUARE accepts 4,9,16 and rejects 8',
    squaresPass,
    `4=${satisfiesRule(squareRule, 4)}, 9=${satisfiesRule(squareRule, 9)}, 16=${satisfiesRule(squareRule, 16)}, 8=${satisfiesRule(squareRule, 8)}`
  );

  // 5. EVEN and ODD on 1..26
  const evenRule = { type: 'EVEN' } as const;
  const oddRule = { type: 'ODD' } as const;
  let evenOddPass = true;
  for (let n = 1; n <= 26; n++) {
    const expectedEven = n % 2 === 0;
    if (satisfiesRule(evenRule, n) !== expectedEven) evenOddPass = false;
    if (satisfiesRule(oddRule, n) !== !expectedEven) evenOddPass = false;
  }
  check('EVEN and ODD on 1..26', evenOddPass, 'Checked integers 1 through 26');

  // 6. describeRule labels
  const labelsPass =
    describeRule({ type: 'SUM_EQ', value: 10 }) === '= 10' &&
    describeRule({ type: 'MULTIPLE_OF', value: 3 }) === 'multiple of 3' &&
    describeRule({ type: 'PRIME' }) === 'prime' &&
    describeRule({ type: 'SQUARE' }) === 'square' &&
    describeRule({ type: 'EVEN' }) === 'even' &&
    describeRule({ type: 'ODD' }) === 'odd';
  check('describeRule returns expected target labels', labelsPass);

  // 7. Covered card cannot be selected
  const baseState = createSampleLevelState();
  const coveredCardId = baseState.columns[0][0].id;
  const afterCovered = selectCard(baseState, coveredCardId);
  check(
    'Covered card cannot be selected',
    afterCovered.selection.length === 0,
    `selection length=${afterCovered.selection.length}`
  );

  // 8. Selecting a 4th card is refused
  let s3 = selectCard(baseState, baseState.columns[0][3].id); // 8
  s3 = selectCard(s3, baseState.columns[1][2].id); // 1
  s3 = selectCard(s3, baseState.columns[3][2].id); // 4
  const s4 = selectCard(s3, baseState.columns[4][2].id); // 12
  check(
    'Selecting a 4th card is refused (max 3)',
    s3.selection.length === 3 && s4.selection.length === 3,
    `after 3=${s3.selection.length}, after 4th=${s4.selection.length}`
  );

  // 9. Deselecting works
  const sDeselected = deselectCard(s3, baseState.columns[1][2].id);
  check(
    'Deselecting a selected card removes it from selection',
    sDeselected.selection.length === 2,
    `selection length=${sDeselected.selection.length}`
  );

  // 10. Rejected submit does not reduce moves and resets streak
  const sWithStreak: GameState = { ...s3, streak: 2 };
  const rejected = submitToTarget(sWithStreak, 0);
  check(
    'Rejected submit keeps moves, keeps selection, and resets streak',
    rejected.accepted === false &&
      rejected.state.movesLeft === s3.movesLeft &&
      rejected.state.selection.length === 3 &&
      rejected.state.streak === 0,
    `accepted=${rejected.accepted}, moves=${rejected.state.movesLeft}, streak=${rejected.state.streak}`
  );

  // 11. Clear reduces moves by exactly 1 and exposes next card
  const sClearSelect = selectCard(baseState, baseState.columns[2][3].id); // 10
  const nextCardUnderneathId = baseState.columns[2][2].id;
  const cleared = submitToTarget(sClearSelect, 0);
  check(
    'Clear reduces moves by exactly 1 and exposes next card',
    cleared.accepted === true &&
      cleared.state.movesLeft === baseState.movesLeft - 1 &&
      cleared.state.selection.length === 0 &&
      cleared.state.columns[2].length === 3 &&
      isCardExposed(cleared.state, nextCardUnderneathId),
    `moves=${cleared.state.movesLeft}, col2 len=${cleared.state.columns[2].length}`
  );

  // 12. Drawing costs 1 move & empty stock+waste draw does nothing
  const selectedWaste = selectCard({ ...baseState, streak: 2 }, 'waste-0');
  const afterDraw = drawFromStock(selectedWaste);
  const emptyStockWaste: GameState = {
    ...baseState,
    stock: [],
    waste: null,
  };
  const afterEmptyDraw = drawFromStock(emptyStockWaste);
  check(
    'Drawing costs 1 move; empty stock + waste does nothing',
    afterDraw.waste?.id === 'stock-0' &&
      afterDraw.stock[afterDraw.stock.length - 1]?.id === 'waste-0' &&
      afterDraw.movesLeft === baseState.movesLeft - 1 &&
      afterDraw.selection.length === 0 &&
      afterDraw.streak === 2 &&
      afterEmptyDraw.movesLeft === emptyStockWaste.movesLeft,
    `moves=${afterDraw.movesLeft}, emptyMoves=${afterEmptyDraw.movesLeft}`
  );

  // 13. Parking costs 1 move and free-cell card is selectable
  const forPark = selectCard({ ...baseState, streak: 2 }, baseState.columns[0][3].id);
  const { state: afterPark, parked } = parkToFreeCell(forPark, 0);
  check(
    'Parking costs 1 move and parked card remains selectable',
    parked &&
      afterPark.freeCells[0]?.id === baseState.columns[0][3].id &&
      afterPark.movesLeft === baseState.movesLeft - 1 &&
      afterPark.streak === 2 &&
      isCardExposed(afterPark, baseState.columns[0][3].id),
    `parked=${parked}, moves=${afterPark.movesLeft}`
  );

  // 14. Full free-cell set refuses a third park
  const park2Selected = selectCard(afterPark, afterPark.columns[1][2].id);
  const { state: afterPark2, parked: parked2 } = parkToFreeCell(park2Selected, 1);
  const park3Selected = selectCard(afterPark2, afterPark2.columns[2][3].id);
  const { state: afterPark3OnCell0, parked: parked3a } = parkToFreeCell(park3Selected, 0);
  const { state: afterPark3OnCell1, parked: parked3b } = parkToFreeCell(park3Selected, 1);
  check(
    'Full free-cell set refuses a third park',
    parked2 &&
      !parked3a &&
      !parked3b &&
      afterPark3OnCell0.movesLeft === afterPark2.movesLeft &&
      afterPark3OnCell1.movesLeft === afterPark2.movesLeft,
    `parked2=${parked2}, thirdA=${parked3a}, thirdB=${parked3b}`
  );

  // 15. Momentum grants +1 move on 3rd consecutive clear and resets streak
  let streakState: GameState = {
    ...baseState,
    movesLeft: 10,
    streak: 0,
  };
  const c1 = submitToTarget(selectCard(streakState, streakState.columns[2][3].id), 0); // 10 -> = 10
  const c2 = submitToTarget(selectCard(c1.state, c1.state.columns[2][2].id), 1); // 3 -> multiple of 3
  const c3 = submitToTarget(selectCard(c2.state, c2.state.columns[2][1].id), 1); // 6 -> multiple of 3 (3rd clear!)
  check(
    'Momentum grants +1 move on 3rd consecutive clear and resets streak',
    c1.accepted &&
      c1.state.streak === 1 &&
      c1.state.movesLeft === 9 &&
      c2.accepted &&
      c2.state.streak === 2 &&
      c2.state.movesLeft === 8 &&
      c3.accepted &&
      c3.momentumTriggered &&
      c3.state.movesLeft === 8 &&
      c3.state.streak === 0 &&
      c3.state.status === 'playing',
    `after3Moves=${c3.state.movesLeft} (expected 8), streak=${c3.state.streak}`
  );

  // 16. Win is detected ONLY when every zone (columns, stock, waste, freeCells) is empty
  const stillStock: GameState = {
    ...baseState,
    columns: [[{ id: 'last', value: 10 }], [], [], [], [], []],
    stock: [{ id: 's1', value: 5 }],
    waste: null,
    freeCells: [null, null],
  };
  const notWonWithStock = submitToTarget(selectCard(stillStock, 'last'), 0);
  const stillFreeCell: GameState = {
    ...stillStock,
    stock: [],
    freeCells: [{ id: 'fc', value: 2 }, null],
  };
  const notWonWithFreeCell = submitToTarget(selectCard(stillFreeCell, 'last'), 0);
  const allEmptyExceptLast: GameState = {
    ...baseState,
    columns: [[{ id: 'last', value: 10 }], [], [], [], [], []],
    stock: [],
    waste: null,
    freeCells: [null, null],
    movesUsed: 11,
    par: 12,
  };
  const wonRes = submitToTarget(selectCard(allEmptyExceptLast, 'last'), 0);
  check(
    'Win is detected only when every zone is empty & star thresholds work',
    notWonWithStock.state.status === 'playing' &&
      notWonWithFreeCell.state.status === 'playing' &&
      wonRes.state.status === 'won' &&
      calculateStars(12, 12) === 3 &&
      calculateStars(14, 12) === 2 &&
      calculateStars(15, 12) === 1,
    `withStock=${notWonWithStock.state.status}, withFC=${notWonWithFreeCell.state.status}, allEmpty=${wonRes.state.status}`
  );

  // 17. Lose triggers at 0 moves when board is not empty
  const oneMoveLeft: GameState = {
    ...baseState,
    movesLeft: 1,
    streak: 0,
  };
  const lostByDraw = drawFromStock(oneMoveLeft);
  const lostByClear = submitToTarget(
    selectCard(oneMoveLeft, oneMoveLeft.columns[2][3].id),
    0
  );
  check(
    'Lose triggers at 0 moves when board is not empty',
    lostByDraw.movesLeft === 0 &&
      lostByDraw.status === 'lost' &&
      lostByClear.state.movesLeft === 0 &&
      lostByClear.state.status === 'lost',
    `drawStatus=${lostByDraw.status}, clearStatus=${lostByClear.state.status}`
  );

  // 18. Rewind restores exact earlier state (deep-equal), capped at 5 moves, once per level
  const serializeBoard = (s: GameState) =>
    JSON.stringify({
      columns: s.columns,
      stock: s.stock,
      waste: s.waste,
      freeCells: s.freeCells,
      movesLeft: s.movesLeft,
      movesUsed: s.movesUsed,
      streak: s.streak,
      selection: [],
    });

  // Make 2 moves first, capture reference state, then make 5 diverse moves (clear, draw, park, draw, draw)
  const preFive1 = drawFromStock(baseState);
  const preFive2 = submitToTarget(selectCard(preFive1, preFive1.columns[2][3].id), 0).state;
  const expectedSnapshotJson = serializeBoard(preFive2);

  let afterFive = drawFromStock(preFive2); // 1
  afterFive = parkToFreeCell(selectCard(afterFive, afterFive.columns[0][3].id), 0).state; // 2
  afterFive = submitToTarget(selectCard(afterFive, afterFive.columns[2][2].id), 1).state; // 3 (streak -> 2)
  afterFive = drawFromStock(afterFive); // 4
  afterFive = drawFromStock(selectCard(afterFive, afterFive.waste!.id)); // 5 (with selection active)

  const rewoundState = rewindMoves(afterFive, 5);
  const secondRewind = rewindMoves(rewoundState, 5);
  check(
    'Rewind restores exact state from 5 moves ago (deep-equal) and locks afterwards',
    afterFive.history.length === 5 &&
      serializeBoard(rewoundState) === expectedSnapshotJson &&
      rewoundState.selection.length === 0 &&
      rewoundState.rewindUsed === true &&
      secondRewind === rewoundState,
    `historyLen=${afterFive.history.length}, deepEqual=${serializeBoard(rewoundState) === expectedSnapshotJson}, locked=${rewoundState.rewindUsed}`
  );

  // 19. Dead-end detector flags lost states and does not flag solvable states; Hint finds next move
  const deadNoMove: GameState = {
    ...baseState,
    columns: [[{ id: 'd1', value: 2 }], [], [], [], [], []],
    stock: [],
    waste: null,
    freeCells: [null, null],
    targets: [{ type: 'ODD' }],
    movesLeft: 4,
  };
  const deadEvenWithOneClear: GameState = {
    ...baseState,
    columns: [[{ id: 'd-odd', value: 3 }], [{ id: 'd-even', value: 2 }], [], [], [], []],
    stock: [],
    waste: null,
    freeCells: [null, null],
    targets: [{ type: 'ODD' }],
    movesLeft: 5,
  };
  const solvableGen = generateLevel(1, DIFFICULTY_PRESETS.easy).state;
  const solvableHint = getOptimalHint(solvableGen);
  const deadHint = getOptimalHint(deadNoMove);
  check(
    'Dead-end detector flags lost states & spares solvable ones; Hint returns optimal move',
    detectDeadEnd(deadNoMove) === true &&
      detectDeadEnd(deadEvenWithOneClear) === true &&
      detectDeadEnd(baseState) === false &&
      detectDeadEnd(solvableGen) === false &&
      solvableHint.found === true &&
      solvableHint.move !== null &&
      deadHint.found === false,
    `dead1=${detectDeadEnd(deadNoMove)}, dead2=${detectDeadEnd(deadEvenWithOneClear)}, solvable=${detectDeadEnd(solvableGen)}, hintFound=${solvableHint.found}`
  );

  // 20. Solver limits return unknown & unsolvable returns false
  const unsolvableRes = solve(deadNoMove);
  const limitedRes = solve(baseState, { maxNodes: 3 });
  check(
    'Solver detects unsolvable (false) and respects node limit (unknown)',
    unsolvableRes.solvable === false && limitedRes.solvable === 'unknown',
    `unsolvable=${String(unsolvableRes.solvable)}, limited=${String(limitedRes.solvable)}`
  );

  // 21. Wild card picks smallest working value (1..13) and clears via submitToTarget
  const wildMinBetween = resolveWildValues(4, 1, { type: 'BETWEEN', min: 8, max: 12 });
  const wildMinPrime = resolveWildValues(0, 1, { type: 'PRIME' });
  const wildSumEq = resolveWildValues(5, 1, { type: 'SUM_EQ', value: 10 });
  const wildImpossible = resolveWildValues(12, 1, { type: 'LESS_THAN', value: 10 });
  const wildState: GameState = {
    ...baseState,
    columns: [
      [{ id: 'w1', value: 1, kind: 'wild' }],
      [{ id: 'n4', value: 4 }],
      [],
      [],
      [],
      [],
    ],
    stock: [],
    waste: null,
    freeCells: [null, null],
    targets: [{ type: 'BETWEEN', min: 8, max: 12 }],
  };
  const wildCleared = submitToTarget(
    selectCard(selectCard(wildState, 'w1'), 'n4'),
    0
  );
  const wildSolveRes = solve(wildState);
  check(
    'Wild picks smallest working value (1..13) and solver resolves Wild',
    wildMinBetween?.[0] === 4 &&
      wildMinPrime?.[0] === 2 &&
      wildSumEq?.[0] === 5 &&
      wildImpossible === null &&
      wildCleared.accepted &&
      wildCleared.state.status === 'won' &&
      wildSolveRes.solvable === true &&
      wildSolveRes.parMoves === 1,
    `between=${wildMinBetween?.[0]}, prime=${wildMinPrime?.[0]}, sumEq=${wildSumEq?.[0]}, par=${wildSolveRes.parMoves}`
  );

  // 22. Locked card cannot be selected/parked until its matching Key clears
  const lockKeyState: GameState = {
    ...baseState,
    columns: [
      [{ id: 'k-gold', value: 6, kind: 'key', keyId: 'gold' }],
      [{ id: 'k-mint', value: 3, kind: 'key', keyId: 'mint' }],
      [{ id: 'l-gold', value: 4, kind: 'locked', keyId: 'gold' }],
      [{ id: 'l-mint', value: 7, kind: 'locked', keyId: 'mint' }],
      [],
      [],
    ],
    stock: [],
    waste: null,
    freeCells: [null, null],
    targets: [{ type: 'GREATER_THAN', value: 2 }],
  };
  const trySelectLocked = selectCard(lockKeyState, 'l-gold');
  const tryParkLocked = parkToFreeCell({ ...lockKeyState, selection: ['l-gold'] }, 0);
  const clearMintKey = submitToTarget(selectCard(lockKeyState, 'k-mint'), 0);
  const stillLockedGold = selectCard(clearMintKey.state, 'l-gold');
  const clearGoldKey = submitToTarget(selectCard(clearMintKey.state, 'k-gold'), 0);
  const unlockedGoldSelectable = selectCard(clearGoldKey.state, 'l-gold');
  const lockSolverRes = solve(lockKeyState);
  check(
    'Locked card cannot be selected/parked until its matching Key clears',
    trySelectLocked.selection.length === 0 &&
      !tryParkLocked.parked &&
      clearMintKey.accepted &&
      clearMintKey.unlockedCardIds.includes('l-mint') &&
      stillLockedGold.selection.length === 0 &&
      clearGoldKey.accepted &&
      clearGoldKey.unlockedCardIds.includes('l-gold') &&
      unlockedGoldSelectable.selection.includes('l-gold') &&
      lockSolverRes.solvable === true,
    `unlockedOnMint=${clearMintKey.unlockedCardIds.join(',')}, unlockedOnGold=${clearGoldKey.unlockedCardIds.join(',')}, solverSolvable=${lockSolverRes.solvable}`
  );

  // 23. New v2 Target rules accept/reject accurately and format short labels
  const rBetween = { type: 'BETWEEN', min: 8, max: 12 } as const;
  const rGt = { type: 'GREATER_THAN', value: 10 } as const;
  const rLt = { type: 'LESS_THAN', value: 7 } as const;
  const rDiv = { type: 'DIVISOR_OF', value: 24 } as const;
  const rAlg = { type: 'ALGEBRA', offset: 3, rhs: 10 } as const; // x = 7
  const v2RulesPass =
    satisfiesRule(rBetween, 8) &&
    satisfiesRule(rBetween, 12) &&
    !satisfiesRule(rBetween, 7) &&
    !satisfiesRule(rBetween, 13) &&
    satisfiesRule(rGt, 11) &&
    !satisfiesRule(rGt, 10) &&
    satisfiesRule(rLt, 6) &&
    !satisfiesRule(rLt, 7) &&
    satisfiesRule(rDiv, 6) &&
    satisfiesRule(rDiv, 8) &&
    !satisfiesRule(rDiv, 5) &&
    satisfiesRule(rAlg, 7) &&
    !satisfiesRule(rAlg, 10) &&
    describeRule(rBetween) === '8–12' &&
    describeRule(rGt) === '> 10' &&
    describeRule(rLt) === '< 7' &&
    describeRule(rDiv) === 'divides 24' &&
    describeRule(rAlg) === 'x + 3 = 10';
  check('v2 rules (BETWEEN, GREATER_THAN, LESS_THAN, DIVISOR_OF, ALGEBRA) work', v2RulesPass);

  // 24-26. Generate 50 levels per preset (seeds 1..50)
  for (const presetId of ['easy', 'medium', 'hard'] as DifficultyId[]) {
    const preset = DIFFICULTY_PRESETS[presetId];
    let allSolvable = true;
    let allDeterministic = true;
    let maxGenMs = 0;
    let totalSolverMs = 0;
    let minPar = Infinity;
    let maxPar = 0;
    let specialsSeen = 0;

    for (let s = 1; s <= 50; s++) {
      const t0 = performance.now();
      const g1 = generateLevel(s, preset);
      const genMs = performance.now() - t0;
      if (genMs > maxGenMs) maxGenMs = genMs;
      totalSolverMs += g1.solverResult.elapsedMs;

      if (
        g1.solverResult.solvable !== true ||
        g1.solverResult.parMoves === null ||
        g1.par <= 0 ||
        g1.par !== g1.solverResult.parMoves ||
        g1.state.movesLeft !== g1.par + preset.slack
      ) {
        allSolvable = false;
      }
      if (g1.par < minPar) minPar = g1.par;
      if (g1.par > maxPar) maxPar = g1.par;

      const cards = [
        ...g1.state.columns.flat(),
        ...g1.state.stock,
        ...(g1.state.waste ? [g1.state.waste] : []),
      ];
      specialsSeen += cards.filter((c) => c.kind && c.kind !== 'normal').length;

      // Verify determinism on representative seeds (all 50 on easy/medium, 10 on hard to avoid double-running 50)
      if (presetId !== 'hard' || s <= 10) {
        const g2 = generateLevel(s, preset);
        if (JSON.stringify(g1.state) !== JSON.stringify(g2.state)) {
          allDeterministic = false;
        }
      }
    }

    const avgSolverMs = totalSolverMs / 50;
    const expectsSpecials =
      preset.specialCards?.allowWild || preset.specialCards?.allowLockedAndKey;
    check(
      `${preset.label}: 50 levels (seeds 1..50) solvable===true, par===parMoves, deterministic`,
      allSolvable &&
        allDeterministic &&
        maxGenMs < 3000 &&
        (!expectsSpecials || specialsSeen > 0),
      `avgSolver=${avgSolverMs.toFixed(2)} ms, maxGen=${maxGenMs.toFixed(1)} ms, par=${minPar}..${maxPar}, specials=${specialsSeen}`
    );
  }

  // 27. Coin reward & New best save persistence
  const coins3Par = calculateCoinReward(3, 12, 12);
  const coins3BeatPar = calculateCoinReward(3, 11, 12);
  const coins2 = calculateCoinReward(2, 13, 12);
  const coins1 = calculateCoinReward(1, 16, 12);

  let saveBackup: string | null = null;
  let savePass = false;
  let saveDetail = '';
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const first = recordLevelWin('easy:999', 15, coins1);
    const worse = recordLevelWin('easy:999', 16, coins1);
    const better = recordLevelWin('easy:999', 12, coins3Par);
    const reloaded = loadSave();
    savePass =
      coins3Par === 30 &&
      coins3BeatPar === 35 &&
      coins2 === 20 &&
      coins1 === 10 &&
      first.isNewBest === false &&
      first.save.coins === 10 &&
      worse.isNewBest === false &&
      worse.save.bestMoves['easy:999'] === 15 &&
      better.isNewBest === true &&
      better.save.bestMoves['easy:999'] === 12 &&
      reloaded.coins === 50;
    saveDetail = `coins=[${coins3Par},${coins3BeatPar},${coins2},${coins1}], total=${reloaded.coins}, newBest=${better.isNewBest}`;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Coin reward (10/star + 5 beat par) and New best! save persistence work',
    savePass,
    saveDetail
  );

  // 28. Quest campaign worlds, deterministic seeds, unlock thresholds, & save migration/reset
  const all10WorldsOk =
    QUEST_WORLDS.length === 10 &&
    QUEST_WORLDS[0].name === 'Warm-Up Valley' &&
    QUEST_WORLDS[9].name === 'The Grand Mathdeck' &&
    getQuestLevelSeed(1, 1) === 1001 &&
    getQuestLevelSeed(10, 30) === 10030;

  const mockQuest19: QuestSave = { 1: {} };
  for (let l = 1; l <= 19; l++) {
    mockQuest19[1][l] = { stars: 3, bestMoves: 8 };
  }
  const lockedAt19 = !isWorldUnlocked(mockQuest19, 2);
  const mockQuest20: QuestSave = {
    1: { ...mockQuest19[1], 20: { stars: 2, bestMoves: 10 } },
  };
  const unlockedAt20 =
    isWorldUnlocked(mockQuest20, 2) &&
    isLevelUnlocked(mockQuest20, 2, 1) &&
    !isLevelUnlocked(mockQuest20, 2, 2) &&
    getWorldCompletedCount(mockQuest20, 1) === 20 &&
    getWorldStars(mockQuest20, 1) === 19 * 3 + 2;

  let questSaveOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.setItem(SAVE_KEY, '{corrupted json!!!');
    const recovered = loadSave();
    const migrated = migrate({ coins: 42, soundEnabled: false });
    localStorage.removeItem(SAVE_KEY);
    const qWin1 = recordQuestLevelWin(1, 1, 2, 10, 20);
    const qWin2 = recordQuestLevelWin(1, 1, 3, 8, 35);
    const afterReset = resetProgress();
    questSaveOk =
      recovered.version === 1 &&
      recovered.coins === 0 &&
      migrated.version === 1 &&
      migrated.coins === 42 &&
      migrated.settings.muted === true &&
      qWin1.save.quest[1]?.[1]?.stars === 2 &&
      qWin2.isNewBest === true &&
      qWin2.save.quest[1]?.[1]?.stars === 3 &&
      qWin2.save.quest[1]?.[1]?.bestMoves === 8 &&
      qWin2.save.coins === 55 &&
      afterReset.coins === 0 &&
      Object.keys(afterReset.quest).length === 0;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }

  check(
    'Quest campaign: 10 worlds, seeds=w*1000+n, 20-level world unlock, migrate & reset',
    all10WorldsOk && lockedAt19 && unlockedAt20 && questSaveOk,
    `worlds=${QUEST_WORLDS.length}, locked19=${lockedAt19}, unlocked20=${unlockedAt20}, save=${questSaveOk}`
  );

  // 29. Quest level generation across all 10 worlds (level 1, 15, and 30 boss)
  let questGenOk = true;
  let maxQuestGenMs = 0;
  for (const world of QUEST_WORLDS) {
    for (const lvl of [1, 15, 30]) {
      const cfg = getQuestDifficultyConfig(world.worldIndex, lvl);
      const t0 = performance.now();
      const gen = generateLevel(getQuestLevelSeed(world.worldIndex, lvl), cfg);
      const elapsed = performance.now() - t0;
      if (elapsed > maxQuestGenMs) maxQuestGenMs = elapsed;
      const expectedTargets = lvl === 30 ? world.bossTargetCount : world.baseTargetCount;
      if (
        gen.solverResult.solvable !== true ||
        gen.par <= 0 ||
        gen.state.targets.length !== expectedTargets
      ) {
        questGenOk = false;
      }
    }
  }
  check(
    'Quest generator: 30 sample levels (W1..W10 lvls 1/15/30 boss) solvable with expected targets',
    questGenOk,
    `maxGen=${maxQuestGenMs.toFixed(1)} ms`
  );

  // 30. Tutorial 5 hand-made boards are solvable & Lesson 4/5 mechanics behave as designed
  let tutorialBoardsOk = TUTORIAL_LESSONS.length === 5;
  const parList: number[] = [];
  for (const lesson of TUTORIAL_LESSONS) {
    const initial = lesson.createInitialState();
    const res = solve(initial);
    if (res.solvable !== true || !res.parMoves || res.parMoves <= 0) {
      tutorialBoardsOk = false;
    }
    parList.push(res.parMoves ?? -1);
  }
  // Verify Lesson 4 path: draw -> clear 9+1 -> park 4 -> clear 6+4 = won
  let l4 = TUTORIAL_LESSONS[3].createInitialState();
  l4 = drawFromStock(l4);
  l4 = submitToTarget(selectCard(selectCard(l4, 't4-9'), 't4-1'), 0).state;
  l4 = parkToFreeCell(selectCard(l4, 't4-4'), 0).state;
  l4 = submitToTarget(selectCard(selectCard(l4, 't4-6'), 't4-4'), 0).state;
  const l4PlayOk = l4.status === 'won' && l4.movesUsed === 4;

  // Verify Lesson 5 triggers momentum on 3rd clear
  let l5 = TUTORIAL_LESSONS[4].createInitialState();
  l5 = submitToTarget(selectCard(l5, 't5-a'), 0).state;
  l5 = submitToTarget(selectCard(l5, 't5-b'), 1).state;
  const l5Third = submitToTarget(selectCard(l5, 't5-c'), 0);
  const l5Fourth = submitToTarget(selectCard(l5Third.state, 't5-d'), 1);
  const l5PlayOk =
    l5Third.momentumTriggered === true &&
    l5Third.state.movesLeft === 3 &&
    l5Fourth.state.status === 'won';

  check(
    'Tutorial: 5 hand-made boards solvable; Lesson 4 needs draw+park; Lesson 5 triggers Momentum',
    tutorialBoardsOk && l4PlayOk && l5PlayOk,
    `pars=[${parList.join(',')}], l4Won=${l4PlayOk}, l5Momentum=${l5PlayOk}`
  );

  // 31. Learn progress & coach-mark persistence
  let learnSaveOk = false;
  let learnDetail = '';
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const fresh = migrate({});
    const afterL1 = markLessonCompleted(1);
    const afterCoach = markCoachMarkSeen('wild');
    const afterSkip = markTutorialCompleted();
    const reloaded = loadSave();
    learnSaveOk =
      fresh.learn.tutorialCompleted === false &&
      fresh.learn.completedLessons.length === 0 &&
      afterL1.learn.completedLessons.includes(1) &&
      afterCoach.learn.seenCoachMarks.includes('wild') &&
      afterSkip.learn.tutorialCompleted === true &&
      reloaded.learn.tutorialCompleted === true &&
      reloaded.learn.completedLessons.includes(1) &&
      reloaded.learn.seenCoachMarks.includes('wild');
    learnDetail = `completed=${reloaded.learn.completedLessons.join(',')}, seen=${reloaded.learn.seenCoachMarks.join(',')}, done=${reloaded.learn.tutorialCompleted}`;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Learn progress: tutorialCompleted, completedLessons, and seenCoachMarks persist',
    learnSaveOk,
    learnDetail
  );

  // 32. Daily Deck: same date produces identical board; two different dates differ; weekday rotation & puzzle number
  const dDec1 = 20261201; // Tue -> Easy, #1
  const dDec2 = 20261202; // Wed -> Medium, #2
  const dDec4 = 20261204; // Fri -> Hard
  const dDec6 = 20261206; // Sun -> Sunday Mixed with specials
  const genA1 = generateDailyLevel(dDec1);
  const genA2 = generateDailyLevel(dDec1);
  const genB = generateDailyLevel(dDec2);
  const genFri = generateDailyLevel(dDec4);
  const genSun = generateDailyLevel(dDec6);
  const sundayCards = [
    ...genSun.state.columns.flat(),
    ...genSun.state.stock,
    ...(genSun.state.waste ? [genSun.state.waste] : []),
  ];
  const dailyBoardsOk =
    getUtcDateKey(new Date(Date.UTC(2026, 11, 1, 23, 59))) === 20261201 &&
    getPuzzleNumber(dDec1) === 1 &&
    getPuzzleNumber(dDec2) === 2 &&
    getDailyDifficultyConfig(dDec1).id === 'easy' &&
    getDailyDifficultyConfig(dDec2).id === 'medium' &&
    getDailyDifficultyConfig(dDec4).id === 'hard' &&
    getDailyDifficultyConfig(dDec6).label === 'Sunday Mixed' &&
    JSON.stringify(genA1.state) === JSON.stringify(genA2.state) &&
    JSON.stringify(genA1.state) !== JSON.stringify(genB.state) &&
    genA1.solverResult.solvable === true &&
    genFri.solverResult.solvable === true &&
    genSun.solverResult.solvable === true &&
    sundayCards.some((c) => c.kind && c.kind !== 'normal');
  check(
    'Daily Deck: identical date yields identical board, different dates differ, weekday rotation + Sun specials',
    dailyBoardsOk,
    `p1=${getPuzzleNumber(dDec1)}, p2=${getPuzzleNumber(dDec2)}, same=${JSON.stringify(genA1.state) === JSON.stringify(genA2.state)}, sunSpecials=${sundayCards.filter((c) => c.kind && c.kind !== 'normal').length}`
  );

  // 33. Daily Deck streak logic: missed day, same-day repeat, month change, streak freeze, & spoiler-free share text
  const makeDailyResult = (dateKey: number, won = true) => ({
    dateKey,
    puzzleNumber: getPuzzleNumber(dateKey),
    scoredAttempted: true,
    won,
    stars: (won ? 3 : 0) as 0 | 1 | 2 | 3,
    movesUsed: 10,
    par: 10,
    bestStreak: 3,
    cardsCleared: 14,
    actionLog: [
      'draw',
      'clear',
      'park',
      'reject',
      'clear',
      'clear',
      'draw',
      'clear',
      'clear',
    ] as const,
  });

  // Month boundary: 2026-12-31 -> 2027-01-01 (consecutive +1 streak)
  let dailyState = createDefaultDailySave();
  dailyState = recordDailyScoredAttempt(dailyState, {
    ...makeDailyResult(20261231),
    actionLog: [...makeDailyResult(20261231).actionLog],
  }).nextDaily;
  dailyState = recordDailyScoredAttempt(dailyState, {
    ...makeDailyResult(20270101),
    actionLog: [...makeDailyResult(20270101).actionLog],
  }).nextDaily;
  const monthRollOk =
    dailyState.currentStreak === 2 && dailyState.longestStreak === 2;

  // Same-day repeat: second attempt on 2027-01-01 is ignored
  const repeatAttempt = recordDailyScoredAttempt(dailyState, {
    ...makeDailyResult(20270101),
    stars: 1,
    movesUsed: 18,
    actionLog: ['clear'],
  });
  const sameDayRepeatOk =
    repeatAttempt.countedAsFirstScored === false &&
    repeatAttempt.nextDaily.currentStreak === 2 &&
    repeatAttempt.nextDaily.results['20270101']?.stars === 3;

  // Missed day without freeze resets effective streak to 0 and completion restarts streak at 1
  const effectiveAfterMiss = getEffectiveStreak(dailyState, 20270103); // missed 20270102
  const afterMissedComplete = recordDailyScoredAttempt(dailyState, {
    ...makeDailyResult(20270103),
    actionLog: [...makeDailyResult(20270103).actionLog],
  }).nextDaily;
  const missedResetOk =
    effectiveAfterMiss === 0 &&
    afterMissedComplete.currentStreak === 1 &&
    afterMissedComplete.longestStreak === 2;

  // Streak Freeze preserves streak over 1 missed day and consumes 1 freeze
  const withFreeze = { ...dailyState, streakFreezes: 1 };
  const effectiveWithFreeze = getEffectiveStreak(withFreeze, 20270103);
  const afterFreezeWin = recordDailyScoredAttempt(withFreeze, {
    ...makeDailyResult(20270103),
    actionLog: [...makeDailyResult(20270103).actionLog],
  }).nextDaily;
  const freezeOk =
    effectiveWithFreeze === 2 &&
    afterFreezeWin.currentStreak === 3 &&
    afterFreezeWin.streakFreezes === 0 &&
    afterFreezeWin.freezeUsedDates.includes(20270102);

  // Share text format & default streakFreezes === 0 in save
  const shareText = buildDailyShareText({
    puzzleNumber: 2,
    stars: 3,
    movesUsed: 10,
    par: 10,
    actionLog: ['clear', 'draw', 'park', 'reject', 'clear', 'clear', 'draw', 'clear', 'clear'],
    gameUrl: 'https://mathdeck.app',
  });
  const shareLines = shareText.split('\n');
  const shareOk =
    shareLines[0] === 'Mathdeck Daily #2' &&
    shareLines[1] === '⭐⭐⭐ 10/10' &&
    shareLines[2] === '🟩⬜🟦🟥🟩🟩⬜🟩' &&
    shareLines[3] === '🟩' &&
    shareLines[4] === 'https://mathdeck.app';

  let dailySaveOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const freshSave = migrate({});
    const first = recordDailyResult(
      { ...makeDailyResult(20261202), actionLog: ['clear', 'draw'] },
      30
    );
    const second = recordDailyResult(
      { ...makeDailyResult(20261202), stars: 1, movesUsed: 19, actionLog: ['clear'] },
      10
    );
    const cal14 = getRecentDailyCalendar(loadSave().daily, 20261202, 14);
    dailySaveOk =
      freshSave.daily.streakFreezes === 0 &&
      first.countedAsFirstScored === true &&
      first.save.coins === 30 &&
      second.countedAsFirstScored === false &&
      second.save.coins === 30 &&
      cal14.length === 14;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }

  check(
    'Daily Deck: streak handles month change, same-day repeat, missed day, freeze, share grid, and save',
    monthRollOk && sameDayRepeatOk && missedResetOk && freezeOk && shareOk && dailySaveOk,
    `month=${monthRollOk}, repeat=${sameDayRepeatOk}, miss=${missedResetOk}, freeze=${freezeOk}, share=${shareOk}, save=${dailySaveOk}`
  );

  return results;
}

function runDeadEndEscapeDomTest(): TestCaseResult {
  const base = createSampleLevelState();
  const deadPreMove: GameState = {
    ...base,
    columns: [[{ id: 'd1', value: 2 }], [], [], [], [], []],
    stock: [{ id: 'd2', value: 4 }],
    waste: null,
    freeCells: [null, null],
    targets: [{ type: 'ODD' }],
    movesLeft: 5,
  };
  const deadWithHistory = drawFromStock(deadPreMove);

  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);

  let latestState: GameState | null = null;
  function StateProbe() {
    const { state } = useGame();
    latestState = state;
    return null;
  }

  const serializeBoard = (s: GameState) =>
    JSON.stringify({
      columns: s.columns,
      stock: s.stock,
      waste: s.waste,
      freeCells: s.freeCells,
      movesLeft: s.movesLeft,
      movesUsed: s.movesUsed,
      streak: s.streak,
    });

  try {
    flushSync(() => {
      root.render(
        <GameProvider initialGame={deadWithHistory}>
          <StateProbe />
          <GameBoard onBack={() => {}} />
        </GameProvider>
      );
    });

    const modalShown =
      container.textContent?.includes('No winning path from here') ?? false;
    const beforeState = latestState as GameState | null;
    const beforeJson = beforeState ? serializeBoard(beforeState) : '';

    flushSync(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });

    const backdrop = container.querySelector('[aria-hidden="true"].fixed.inset-0');
    if (backdrop instanceof HTMLElement) {
      flushSync(() => {
        backdrop.click();
      });
    }

    const afterState = latestState as GameState | null;
    const afterJson = afterState ? serializeBoard(afterState) : '';
    const stillOpen =
      container.textContent?.includes('No winning path from here') ?? false;

    const passed =
      modalShown &&
      stillOpen &&
      beforeState !== null &&
      afterState !== null &&
      afterState.rewindUsed === false &&
      afterJson === beforeJson;

    return {
      name: 'Dead-end modal + Esc / backdrop tap leaves rewindUsed false and board unchanged',
      passed,
      detail: `modalShown=${modalShown}, stillOpen=${stillOpen}, rewindUsed=${String(afterState?.rewindUsed)}, boardUnchanged=${afterJson === beforeJson}`,
    };
  } finally {
    root.unmount();
    container.remove();
  }
}

function runEndScreensDomTest(): TestCaseResult {
  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    flushSync(() => {
      root.render(
        <WinScreen
          open
          levelNumber={2}
          stars={3}
          movesUsed={11}
          par={12}
          bestStreak={4}
          cardsCleared={14}
          coinsAwarded={35}
          isNewBest
          onNextLevel={() => {}}
          onReplay={() => {}}
          onHome={() => {}}
        />
      );
    });

    const winText = container.textContent ?? '';
    const winOk =
      winText.includes('Level Complete!') &&
      winText.includes('Perfect!') &&
      winText.includes('New best!') &&
      winText.includes('11 / 12') &&
      winText.includes('Moves used / Par') &&
      winText.includes('Best streak') &&
      winText.includes('Cards cleared') &&
      winText.includes('Next Level') &&
      winText.includes('Replay');

    flushSync(() => {
      root.render(
        <LoseScreen
          open
          cardsRemaining={5}
          canRewind
          onRetry={() => {}}
          onRewind={() => {}}
          onHome={() => {}}
        />
      );
    });
    flushSync(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });
    const loseWithRewindText = container.textContent ?? '';
    const loseRewindOk =
      loseWithRewindText.includes('So close!') &&
      loseWithRewindText.includes('Cards remaining') &&
      loseWithRewindText.includes('5') &&
      loseWithRewindText.includes('Retry') &&
      loseWithRewindText.includes('Rewind 5') &&
      loseWithRewindText.includes('Home');

    flushSync(() => {
      root.render(
        <LoseScreen
          open
          cardsRemaining={3}
          canRewind={false}
          onRetry={() => {}}
          onRewind={() => {}}
          onHome={() => {}}
        />
      );
    });
    const loseNoRewindText = container.textContent ?? '';
    const loseNoRewindOk =
      loseNoRewindText.includes('So close!') &&
      !loseNoRewindText.includes('Rewind 5');

    return {
      name: 'WinScreen & LoseScreen render stats, New best ribbon, conditional Rewind 5, and ignore Esc',
      passed: winOk && loseRewindOk && loseNoRewindOk,
      detail: `win=${winOk}, loseWithRewind=${loseRewindOk}, loseNoRewind=${loseNoRewindOk}`,
    };
  } finally {
    root.unmount();
    container.remove();
  }
}

function runLearnAndCoachMarkDomTest(): TestCaseResult {
  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <LearnScreen onBackHome={() => {}} onStartLesson={() => {}} />
        </SettingsProvider>
      );
    });
    const learnText = container.textContent ?? '';
    const learnOk =
      learnText.includes('Pick a card') &&
      learnText.includes('Add them up') &&
      learnText.includes('Rules change') &&
      learnText.includes('Stock and Free Cell') &&
      learnText.includes('Momentum and Rewind') &&
      learnText.includes('Rules at a glance') &&
      learnText.includes('Wild Card') &&
      learnText.includes('Locked Card') &&
      learnText.includes('x + 3 = 10');

    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <TutorialOverlay
            lessonNumber={1}
            totalLessons={5}
            lessonTitle="Pick a card"
            caption="Tap the 7 card to select it."
            spotlightRect={new DOMRect(40, 120, 60, 80)}
            showHand
            allowSpotlightTap
            showNextButton
            nextLabel="Next"
            skipLabel="Skip"
            onNext={() => {}}
            onSkip={() => {}}
          />
        </SettingsProvider>
      );
    });
    const overlayText = container.textContent ?? '';
    const overlayOk =
      overlayText.includes('Lesson 1 of 5') &&
      overlayText.includes('Tap the 7 card to select it.') &&
      overlayText.includes('Skip') &&
      overlayText.includes('Next');

    let coachOk = true;
    for (const [mech, expectedTitle] of [
      ['wild', 'Wild Cards'],
      ['lockedKey', 'Locked & Key Cards'],
      ['algebra', 'Algebra Targets'],
    ] as const) {
      flushSync(() => {
        root.render(
          <SettingsProvider syncAudio={false}>
            <CoachMarkModal mechanic={mech} onDismiss={() => {}} />
          </SettingsProvider>
        );
      });
      if (!(container.textContent ?? '').includes(expectedTitle)) {
        coachOk = false;
      }
    }

    return {
      name: 'LearnScreen, TutorialOverlay, and CoachMarkModal render lessons, rules, and mechanic cards',
      passed: learnOk && overlayOk && coachOk,
      detail: `learn=${learnOk}, overlay=${overlayOk}, coach=${coachOk}`,
    };
  } finally {
    root.unmount();
    container.remove();
  }
}

function runDailyDomTest(): TestCaseResult {
  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <DailyScreen onBackHome={() => {}} onPlayDaily={() => {}} />
        </SettingsProvider>
      );
    });
    const dailyText = container.textContent ?? '';
    const dailyScreenOk =
      dailyText.includes('Daily Deck') &&
      dailyText.includes('Current streak') &&
      dailyText.includes('Longest streak') &&
      dailyText.includes('Last 14 days') &&
      (container.querySelector('[aria-label="14-day daily streak calendar"]')?.children.length ?? 0) === 14;

    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <DailyResultScreen
            open
            result={{
              dateKey: 20261202,
              puzzleNumber: 2,
              scoredAttempted: true,
              won: true,
              stars: 3,
              movesUsed: 9,
              par: 10,
              bestStreak: 3,
              cardsCleared: 14,
              actionLog: ['clear', 'draw', 'park', 'reject', 'clear'],
            }}
            subtitle="Wed · Medium"
            coinsAwarded={35}
            animateReveal={false}
            onPractice={() => {}}
            onClose={() => {}}
            onHome={() => {}}
          />
        </SettingsProvider>
      );
    });
    const resText = container.textContent ?? '';
    const resultOk =
      resText.includes('Mathdeck Daily #2') &&
      resText.includes('9 / 10') &&
      resText.includes('Share Result') &&
      resText.includes('Practise Board');

    return {
      name: 'DailyScreen & DailyResultScreen render 14-day calendar, streak, and spoiler-free result',
      passed: dailyScreenOk && resultOk,
      detail: `dailyScreen=${dailyScreenOk}, result=${resultOk}`,
    };
  } finally {
    root.unmount();
    container.remove();
  }
}

export function SelfTestScreen() {
  const syncResults = useMemo(() => runSelfTests(), []);
  const [domResults, setDomResults] = useState<TestCaseResult[]>([]);

  useEffect(() => {
    setDomResults([
      runDeadEndEscapeDomTest(),
      runEndScreensDomTest(),
      runLearnAndCoachMarkDomTest(),
      runDailyDomTest(),
    ]);
  }, []);

  const results = [...syncResults, ...domResults];
  const passedCount = results.filter((r) => r.passed).length;
  const allPassed = passedCount === results.length;

  return (
    <div className="min-h-dvh w-full bg-[var(--md-bg-top)] px-[var(--md-space-4)] py-[var(--md-space-6)] text-[var(--md-text)]">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-[var(--md-space-4)]">
        <header className="flex items-center justify-between border-b border-[var(--md-hairline)] pb-[var(--md-space-3)]">
          <h1 className="font-display text-2xl font-bold">Mathdeck Self-Test</h1>
          <span
            className={`rounded-[var(--md-radius-sm)] px-[var(--md-space-2)] py-[var(--md-space-1)] font-display text-sm font-bold tabular-nums text-[var(--md-ink-on-accent)] ${
              allPassed ? 'bg-[var(--md-mint)]' : 'bg-[var(--md-danger)]'
            }`}
          >
            {passedCount}/{results.length} {allPassed ? 'PASS' : 'FAIL'}
          </span>
        </header>

        <ul className="flex flex-col gap-[var(--md-space-2)]">
          {results.map((item) => (
            <li
              key={item.name}
              className="flex items-start justify-between gap-[var(--md-space-3)] rounded-[var(--md-radius-sm)] border border-[var(--md-hairline)] bg-[var(--md-surface)] px-[var(--md-space-3)] py-[var(--md-space-2)]"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--md-text)]">
                  {item.name}
                </p>
                {item.detail && (
                  <p className="mt-[2px] text-xs text-[var(--md-text-muted)]">
                    {item.detail}
                  </p>
                )}
              </div>
              <span
                className={`shrink-0 rounded-[var(--md-radius-sm)] px-[var(--md-space-2)] py-[2px] font-display text-xs font-bold text-[var(--md-ink-on-accent)] ${
                  item.passed ? 'bg-[var(--md-mint)]' : 'bg-[var(--md-danger)]'
                }`}
              >
                {item.passed ? 'PASS' : 'FAIL'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
