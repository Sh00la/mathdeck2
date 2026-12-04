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
import {
  PAIR_RUSH_GRID_SIZE,
  createPairRushState,
  findValidPairIndices,
  hasValidPair,
  selectPairRushTile,
} from '../../game/pairrush';
import {
  BOOSTER_PRICES,
  IS_DEMO,
  REWARDED_AD_CONFIG,
} from '../../config/economy';
import { evaluateInterstitialEligibility } from '../../services/ads';
import { createRng } from '../../game/rng';
import type { GameState } from '../../game/types';
import { GameProvider, useGame } from '../../state/gameStore';
import {
  SAVE_KEY,
  applyShopProductPurchase,
  calculateCoinReward,
  getProDailyHintsRemaining,
  getShopRewardedRemainingToday,
  grantCoins,
  loadSave,
  markCoachMarkSeen,
  markLessonCompleted,
  markTutorialCompleted,
  migrate,
  purchaseStreakFreeze,
  recordDailyResult,
  recordInterstitialShown,
  recordLevelWin,
  recordPairRushScore,
  recordQuestLevelWin,
  recordShopRewardedWatch,
  recordZenLevelCompleted,
  recordZenLevelPlayed,
  resetProgress,
  spendCoins,
  updateSavedSettings,
} from '../../state/save';
import { applyThemeTokens } from '../../theme';
import { SettingsProvider } from '../../state/settingsStore';
import {
  Card,
  CoachMarkModal,
  DailyResultScreen,
  FairPlayModal,
  LoseScreen,
  Modal,
  SettingsPanelContent,
  TargetCard,
  TutorialOverlay,
  WinScreen,
  ZenWinPanel,
} from '../components';
import { DailyScreen } from './DailyScreen';
import { GameBoard } from './GameScreen';
import { HomeScreen } from './HomeScreen';
import { LearnScreen } from './LearnScreen';
import { PairRushScreen } from './PairRushScreen';
import { ShopScreen } from './ShopScreen';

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

  // 33b. Daily scoring rule: loss does NOT consume scored attempt; loss then win gives streak 1; 2nd win ignored
  const lossResult = makeDailyResult(20261205, false);
  const afterLossPure = recordDailyScoredAttempt(createDefaultDailySave(), {
    ...lossResult,
    actionLog: ['draw', 'reject'],
  });
  const afterLossThenWinPure = recordDailyScoredAttempt(afterLossPure.nextDaily, {
    ...makeDailyResult(20261205, true),
    actionLog: ['clear'],
  });
  const afterSecondWinPure = recordDailyScoredAttempt(afterLossThenWinPure.nextDaily, {
    ...makeDailyResult(20261205, true),
    stars: 1,
    movesUsed: 19,
    actionLog: ['clear'],
  });
  const lossThenWinPureOk =
    afterLossPure.countedAsFirstScored === false &&
    afterLossPure.nextDaily.currentStreak === 0 &&
    afterLossPure.nextDaily.results['20261205'] === undefined &&
    afterLossThenWinPure.countedAsFirstScored === true &&
    afterLossThenWinPure.nextDaily.currentStreak === 1 &&
    afterLossThenWinPure.nextDaily.longestStreak === 1 &&
    afterLossThenWinPure.nextDaily.results['20261205']?.won === true &&
    afterLossThenWinPure.nextDaily.results['20261205']?.scoredAttempted === true &&
    afterSecondWinPure.countedAsFirstScored === false &&
    afterSecondWinPure.nextDaily.currentStreak === 1 &&
    afterSecondWinPure.nextDaily.results['20261205']?.stars === 3;

  // Extending existing streak after a loss on the next day
  const day1Win = recordDailyScoredAttempt(createDefaultDailySave(), {
    ...makeDailyResult(20261207, true),
    actionLog: ['clear'],
  }).nextDaily;
  const day2Loss = recordDailyScoredAttempt(day1Win, {
    ...makeDailyResult(20261208, false),
    actionLog: ['draw'],
  });
  const day2RetryWin = recordDailyScoredAttempt(day2Loss.nextDaily, {
    ...makeDailyResult(20261208, true),
    actionLog: ['clear'],
  });
  const streakExtendAfterLossOk =
    day2Loss.countedAsFirstScored === false &&
    day2Loss.nextDaily.currentStreak === 1 &&
    day2RetryWin.countedAsFirstScored === true &&
    day2RetryWin.nextDaily.currentStreak === 2;

  let lossThenWinSaveOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const lossSave = recordDailyResult(
      { ...makeDailyResult(20261206, false), actionLog: ['draw'] },
      0
    );
    const winSave = recordDailyResult(
      { ...makeDailyResult(20261206, true), actionLog: ['clear'] },
      30
    );
    const repeatWinSave = recordDailyResult(
      { ...makeDailyResult(20261206, true), stars: 1, actionLog: ['clear'] },
      10
    );
    lossThenWinSaveOk =
      lossSave.countedAsFirstScored === false &&
      lossSave.save.coins === 0 &&
      lossSave.save.daily.currentStreak === 0 &&
      lossSave.save.daily.results['20261206'] === undefined &&
      winSave.countedAsFirstScored === true &&
      winSave.save.coins === 30 &&
      winSave.save.daily.currentStreak === 1 &&
      winSave.save.daily.results['20261206']?.won === true &&
      repeatWinSave.countedAsFirstScored === false &&
      repeatWinSave.save.coins === 30 &&
      repeatWinSave.save.daily.currentStreak === 1;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }

  check(
    'Daily scoring rule: loss then win on same day counts with streak 1; second win does not count',
    lossThenWinPureOk && streakExtendAfterLossOk && lossThenWinSaveOk,
    `pure=${lossThenWinPureOk}, extendAfterLoss=${streakExtendAfterLossOk}, save=${lossThenWinSaveOk}`
  );

  // 34. Pair Rush: valid pair ALWAYS exists after init, every refill, and every target rotation; scoring & +2s on 5th chain
  let pairRushInvariantOk = true;
  let totalSimulatedClears = 0;
  let targetRotationsSeen = 0;
  let timeBonusesSeen = 0;

  for (let seed = 1; seed <= 5; seed++) {
    const rng = createRng(seed * 997);
    let pr = createPairRushState(seed * 997);
    if (pr.tiles.length !== PAIR_RUSH_GRID_SIZE || !hasValidPair(pr.tiles, pr.target)) {
      pairRushInvariantOk = false;
    }

    for (let step = 0; step < 30; step++) {
      const pair = findValidPairIndices(pr.tiles, pr.target);
      if (!pair) {
        pairRushInvariantOk = false;
        break;
      }
      const r1 = selectPairRushTile(pr, pair[0], rng);
      const r2 = selectPairRushTile(r1.state, pair[1], rng);
      pr = r2.state;
      totalSimulatedClears++;
      if (r2.targetChanged) targetRotationsSeen++;
      if (r2.timeBonusMs === 2000) timeBonusesSeen++;

      if (
        r2.outcome !== 'matched' ||
        pr.tiles.length !== PAIR_RUSH_GRID_SIZE ||
        !hasValidPair(pr.tiles, pr.target)
      ) {
        pairRushInvariantOk = false;
        break;
      }
    }
  }

  // Exact chain & mismatch score check
  const chainRng = createRng(12345);
  let cs = createPairRushState(12345);
  const scoredPoints: number[] = [];
  const bonuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    const pair = findValidPairIndices(cs.tiles, cs.target)!;
    const step1 = selectPairRushTile(cs, pair[0], chainRng);
    const step2 = selectPairRushTile(step1.state, pair[1], chainRng);
    cs = step2.state;
    scoredPoints.push(step2.pointsAwarded);
    bonuses.push(step2.timeBonusMs);
  }
  // Find a deliberate mismatch pair
  let mismatchIdxA = 0;
  let mismatchIdxB = -1;
  for (let j = 1; j < cs.tiles.length; j++) {
    if (cs.tiles[mismatchIdxA].value + cs.tiles[j].value !== cs.target) {
      mismatchIdxB = j;
      break;
    }
  }
  const mm1 = selectPairRushTile(cs, mismatchIdxA, chainRng);
  const mm2 = selectPairRushTile(mm1.state, mismatchIdxB, chainRng);

  const scoringOk =
    scoredPoints.join(',') === '10,20,30,40,50,50' &&
    bonuses.join(',') === '0,0,0,0,2000,0' &&
    cs.score === 200 &&
    cs.multiplier === 5 &&
    mm2.outcome === 'mismatch' &&
    mm2.state.chain === 0 &&
    mm2.state.multiplier === 1;

  check(
    'Pair Rush: valid pair invariant holds after every refill & target shift; multiplier 1..5, +2s on 5th chain, reset on mismatch',
    pairRushInvariantOk &&
      scoringOk &&
      totalSimulatedClears === 150 &&
      targetRotationsSeen > 0 &&
      timeBonusesSeen > 0,
    `clears=${totalSimulatedClears}, targetShifts=${targetRotationsSeen}, +2s=${timeBonusesSeen}, scoring=${scoringOk}`
  );

  // 35. Zen & Pair Rush save persistence + migrate + reset
  let zenPrSaveOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const freshMigrated = migrate({});
    recordZenLevelPlayed(777, 'medium');
    const afterZenWin = recordZenLevelCompleted(777, 'medium');
    const prFirst = recordPairRushScore(140);
    const prLower = recordPairRushScore(90);
    const prHigher = recordPairRushScore(210);
    const afterReset = resetProgress();
    zenPrSaveOk =
      freshMigrated.zen.totalCompleted === 0 &&
      freshMigrated.pairRush.bestScore === 0 &&
      afterZenWin.zen.lastSeed?.seed === 777 &&
      afterZenWin.zen.lastSeed?.presetId === 'medium' &&
      afterZenWin.zen.totalCompleted === 1 &&
      prFirst.isNewBest === true &&
      prLower.isNewBest === false &&
      prLower.save.pairRush.bestScore === 140 &&
      prHigher.isNewBest === true &&
      prHigher.save.pairRush.bestScore === 210 &&
      afterReset.zen.totalCompleted === 0 &&
      afterReset.pairRush.bestScore === 0;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Zen & Pair Rush save persistence: seed history, completed count, personal best, migrate & reset',
    zenPrSaveOk
  );

  // 36. Economy: coins never go negative, daily rewarded cap of 5/day, Streak Freeze stack cap of 2
  let economyCoinAndCapOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);

    grantCoins(10);
    const failSpend = spendCoins(25, 'hintsPaid');
    const exactSpend = spendCoins(10, 'hintsPaid');
    const zeroSpend = spendCoins(1, 'hintsPaid');
    const coinsNeverNegOk =
      !failSpend.ok &&
      failSpend.save.coins === 10 &&
      exactSpend.ok &&
      exactSpend.save.coins === 0 &&
      !zeroSpend.ok &&
      zeroSpend.save.coins === 0;

    // Daily rewarded cap: 5 watches per day max, resets next UTC date
    let watchSuccesses = 0;
    for (let i = 0; i < 6; i++) {
      if (recordShopRewardedWatch(20261202).ok) {
        watchSuccesses++;
      }
    }
    const afterCap = loadSave();
    const nextDayWatch = recordShopRewardedWatch(20261203);
    const rewardedCapOk =
      watchSuccesses === REWARDED_AD_CONFIG.shopMaxPerDay &&
      afterCap.coins === 5 * REWARDED_AD_CONFIG.shopCoinsAmount &&
      getShopRewardedRemainingToday(afterCap, 20261202) === 0 &&
      nextDayWatch.ok &&
      nextDayWatch.remainingToday === REWARDED_AD_CONFIG.shopMaxPerDay - 1;

    // Streak Freeze purchase (100 coins, max stack 2)
    grantCoins(200);
    const sf1 = purchaseStreakFreeze();
    const sf2 = purchaseStreakFreeze();
    const sf3 = purchaseStreakFreeze();
    const freezeCapOk =
      sf1.ok &&
      sf2.ok &&
      !sf3.ok &&
      sf3.reason === 'max_stack' &&
      sf3.save.daily.streakFreezes === BOOSTER_PRICES.streakFreezeMaxStack &&
      sf3.save.coins >= 0;

    economyCoinAndCapOk = coinsNeverNegOk && rewardedCapOk && freezeCapOk;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Economy invariants: coins never negative, 5/day rewarded cap, Streak Freeze cap of 2',
    economyCoinAndCapOk
  );

  // 37. Interstitial frequency rules & Fair-Play Pledge enforcement
  let interstitialRulesOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);

    const t0 = 1_700_000_000_000;
    // Complete 3 Quest levels so levelsCompletedSinceLast === 3
    recordQuestLevelWin(1, 8, 3, 10, 30);
    recordQuestLevelWin(1, 9, 3, 10, 30);
    const threeDone = recordQuestLevelWin(1, 10, 3, 10, 30).save;

    const okAtLvl8 = evaluateInterstitialEligibility(threeDone, {
      mode: 'quest',
      questLevelNumber: 8,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0,
    });
    const blockedMidLevel = evaluateInterstitialEligibility(threeDone, {
      mode: 'quest',
      questLevelNumber: 10,
      isTransition: false,
      isFirstSession: false,
      nowMs: t0,
    });
    const blockedLvl7 = evaluateInterstitialEligibility(threeDone, {
      mode: 'quest',
      questLevelNumber: 7,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0,
    });
    const blockedFirstSession = evaluateInterstitialEligibility(threeDone, {
      mode: 'quest',
      questLevelNumber: 10,
      isTransition: true,
      isFirstSession: true,
      nowMs: t0,
    });
    const blockedZen = evaluateInterstitialEligibility(threeDone, {
      mode: 'zen',
      questLevelNumber: 10,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0,
    });
    const blockedDaily = evaluateInterstitialEligibility(threeDone, {
      mode: 'daily',
      questLevelNumber: 10,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0,
    });

    // Record shown at t0 -> resets levelsCompletedSinceLast to 0
    recordInterstitialShown(t0);
    // Complete 3 more levels, test 2.5 min (150s) gap
    recordQuestLevelWin(1, 11, 3, 10, 30);
    recordQuestLevelWin(1, 12, 3, 10, 30);
    const nextThreeDone = recordQuestLevelWin(1, 13, 3, 10, 30).save;

    const blockedBefore25m = evaluateInterstitialEligibility(nextThreeDone, {
      mode: 'quest',
      questLevelNumber: 13,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0 + 149_000,
    });
    const allowedAfter25m = evaluateInterstitialEligibility(nextThreeDone, {
      mode: 'quest',
      questLevelNumber: 13,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0 + 150_000,
    });

    // Starter Pack (7 days remove ads) blocks interstitials during 7d, expires after
    const starterApplied = applyShopProductPurchase('starter_pack', t0);
    const blockedByStarter = evaluateInterstitialEligibility(starterApplied.save, {
      mode: 'quest',
      questLevelNumber: 13,
      isTransition: true,
      isFirstSession: false,
      nowMs: t0 + 200_000,
    });

    // Permanent Remove Ads blocks interstitials forever
    const permanentApplied = applyShopProductPurchase('remove_ads', t0);
    const blockedByRemoveAds = evaluateInterstitialEligibility(
      permanentApplied.save,
      {
        mode: 'quest',
        questLevelNumber: 13,
        isTransition: true,
        isFirstSession: false,
        nowMs: t0 + 100 * 24 * 60 * 60 * 1000,
      }
    );

    interstitialRulesOk =
      okAtLvl8.shouldShow === true &&
      blockedMidLevel.reason === 'not_transition' &&
      blockedLvl7.reason === 'level_too_low' &&
      blockedFirstSession.reason === 'first_session' &&
      blockedZen.reason === 'mode_blocked' &&
      blockedDaily.reason === 'mode_blocked' &&
      blockedBefore25m.reason === 'cooldown_active' &&
      allowedAfter25m.shouldShow === true &&
      blockedByStarter.reason === 'ads_removed' &&
      blockedByRemoveAds.reason === 'ads_removed';
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Interstitial rules: Quest lvl 8+ transition only, !firstSession, >=2.5m, 1/3 levels, Remove Ads & Starter 7d respected',
    interstitialRulesOk
  );

  // 38. Shop products: Coin Packs, one-time Starter Pack (+1000 coins, +3 freezes, 7d ad-free), Pro Lifetime
  let shopProductsOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const now = 1_700_000_000_000;
    const p500 = applyShopProductPurchase('coins_500', now);
    const p1200 = applyShopProductPurchase('coins_1200', now);
    const starter1 = applyShopProductPurchase('starter_pack', now);
    const starter2 = applyShopProductPurchase('starter_pack', now);
    const pro1 = applyShopProductPurchase('pro_lifetime', now);
    const proHintsBefore = getProDailyHintsRemaining(pro1.save, 20261202);
    shopProductsOk =
      p500.save.coins === 500 &&
      p1200.save.coins === 1700 &&
      starter1.ok &&
      starter1.save.coins === 2700 &&
      starter1.save.daily.streakFreezes === 3 &&
      starter1.save.economy.starterAdsRemovedUntilMs !== null &&
      !starter2.ok &&
      starter2.reason === 'already_purchased' &&
      pro1.ok &&
      pro1.save.economy.proUnlocked === true &&
      proHintsBefore === 5;
  } finally {
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Shop products: coin packs, one-time Starter Pack, and Pro daily-hint bundle fulfillment',
    shopProductsOk
  );

  // 39. Accessibility settings & theme tokens: Colour-blind safe (#2A7DE1/#F28C28/#C2185B), High contrast, Large numerals
  let a11yTokensOk = false;
  try {
    saveBackup = localStorage.getItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY);
    const freshA11y = migrate({});
    const savedCb = updateSavedSettings({
      colorBlindMode: 'colorblind',
      largeNumerals: true,
    });
    const reloadedA11y = loadSave();

    const rootEl = document.documentElement;
    applyThemeTokens('midnight', 'colorblind', true);
    const cbMint = rootEl.style.getPropertyValue('--md-mint').trim();
    const cbGold = rootEl.style.getPropertyValue('--md-gold').trim();
    const cbCoral = rootEl.style.getPropertyValue('--md-coral').trim();
    const cbFocus = rootEl.style.getPropertyValue('--md-focus-ring').trim();
    const cbAttrsOk =
      rootEl.dataset.colorMode === 'colorblind' &&
      rootEl.dataset.largeNumerals === 'true' &&
      rootEl.classList.contains('md-large-numerals');

    applyThemeTokens('daylight', 'high_contrast', false);
    const hcOuter = rootEl.style.getPropertyValue('--md-card-outer-border').trim();
    const hcFace = rootEl.style.getPropertyValue('--md-card-face').trim();
    const hcInk = rootEl.style.getPropertyValue('--md-card-ink').trim();
    const hcClassOk =
      rootEl.classList.contains('md-high-contrast') &&
      rootEl.dataset.colorMode === 'high_contrast' &&
      !rootEl.classList.contains('md-large-numerals');

    applyThemeTokens('midnight', 'standard', false);

    a11yTokensOk =
      freshA11y.settings.colorBlindMode === 'standard' &&
      freshA11y.settings.largeNumerals === false &&
      savedCb.colorBlindMode === 'colorblind' &&
      reloadedA11y.settings.largeNumerals === true &&
      cbMint === '#2A7DE1' &&
      cbGold === '#F28C28' &&
      cbCoral === '#C2185B' &&
      cbFocus.length > 0 &&
      cbAttrsOk &&
      hcOuter === '#000000' &&
      hcFace === '#FFFFFF' &&
      hcInk === '#000000' &&
      hcClassOk;
  } finally {
    applyThemeTokens('midnight', 'standard', false);
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
  check(
    'Accessibility tokens & settings: Colour-blind safe (#2A7DE1/#F28C28/#C2185B), High contrast, Large numerals',
    a11yTokensOk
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

function runDailyScoringDomTest(): TestCaseResult {
  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);
  const saveBackup = localStorage.getItem(SAVE_KEY);

  try {
    localStorage.removeItem(SAVE_KEY);
    const dateKey = 20261210;
    const base = createSampleLevelState();
    const dailyBoard: GameState = {
      ...base,
      levelNumber: getPuzzleNumber(dateKey),
      columns: [[{ id: 'dc1', value: 5 }], [], [], [], [], []],
      stock: [{ id: 'ds1', value: 2 }],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'SUM_EQ', value: 5 }],
      movesLeft: 1,
      movesUsed: 0,
      par: 1,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    };

    let ctxRef: ReturnType<typeof useGame> | null = null;
    function DailyProbe() {
      ctxRef = useGame();
      return null;
    }

    const act = (fn: (c: ReturnType<typeof useGame>) => void) => {
      flushSync(() => {
        if (ctxRef) fn(ctxRef);
      });
    };

    // 1. Leaving mid-game after making a move must NOT consume the scored attempt
    let exitedMidGame = false;
    const twoMoveDailyBoard: GameState = {
      ...dailyBoard,
      movesLeft: 2,
    };
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            key="mid-game-playing"
            initialGame={twoMoveDailyBoard}
            dailyTarget={{ dateKey, isPractice: false }}
          >
            <DailyProbe />
            <GameBoard
              onBack={() => {
                exitedMidGame = true;
              }}
              onHome={() => {}}
            />
          </GameProvider>
        </SettingsProvider>
      );
    });
    act((c) => c.drawFromStock());
    const midGamePlaying =
      (ctxRef as ReturnType<typeof useGame> | null)?.state.status === 'playing';
    const backBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Back"]');
    flushSync(() => {
      backBtn?.click();
    });
    flushSync(() => {
      root.render(null);
    });
    const afterLeaveSave = loadSave();
    const leaveMidGameUnscoredOk =
      exitedMidGame &&
      midGamePlaying &&
      afterLeaveSave.daily.results[String(dateKey)] === undefined &&
      afterLeaveSave.daily.currentStreak === 0 &&
      afterLeaveSave.coins === 0;

    // 2. Re-enter after leaving mid-game, lose -> LoseScreen opens (not DailyResultScreen) & still unscored;
    //    then retry (stays scored!) and win -> counted with streak 1 & coins awarded!
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            key="reenter-lose-then-win"
            initialGame={dailyBoard}
            dailyTarget={{ dateKey, isPractice: false }}
          >
            <DailyProbe />
            <GameBoard onBack={() => {}} onHome={() => {}} />
          </GameProvider>
        </SettingsProvider>
      );
    });

    // Lose by exhausting the 1 move with a stock draw
    act((c) => c.drawFromStock());
    const lostStatusOk =
      (ctxRef as ReturnType<typeof useGame> | null)?.state.status === 'lost';
    const loseText = container.textContent ?? '';
    const showsLoseNotDailyResultOk =
      loseText.includes('So close!') && !loseText.includes('Share Result');
    const afterLossSave = loadSave();
    const lossUnscoredOk =
      afterLossSave.daily.results[String(dateKey)] === undefined &&
      afterLossSave.daily.currentStreak === 0 &&
      afterLossSave.coins === 0;

    // Click Retry on LoseScreen -> resetLevel() keeps isPractice === false (scored retry!)
    const retryBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Retry'
    );
    flushSync(() => {
      retryBtn?.click();
    });
    const retryStaysScoredOk =
      (ctxRef as ReturnType<typeof useGame> | null)?.dailyLevel?.isPractice === false &&
      (ctxRef as ReturnType<typeof useGame> | null)?.state.status === 'playing';

    // Win on the retry
    act((c) => c.selectCard('dc1'));
    act((c) => c.submitToTarget(0));
    const afterWinSave = loadSave();
    const winText = container.textContent ?? '';
    const winCountedOk =
      (ctxRef as ReturnType<typeof useGame> | null)?.state.status === 'won' &&
      winText.includes('Share Result') &&
      afterWinSave.daily.results[String(dateKey)]?.won === true &&
      afterWinSave.daily.results[String(dateKey)]?.scoredAttempted === true &&
      afterWinSave.daily.currentStreak === 1 &&
      afterWinSave.coins > 0;
    const coinsAfterFirstWin = afterWinSave.coins;

    // 3. Practice mode & second win on same day stay unscored (no extra coins, streak stays 1)
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            key="second-win-same-day"
            initialGame={dailyBoard}
            dailyTarget={{ dateKey, isPractice: false }}
          >
            <DailyProbe />
            <GameBoard onBack={() => {}} onHome={() => {}} />
          </GameProvider>
        </SettingsProvider>
      );
    });
    act((c) => c.selectCard('dc1'));
    act((c) => c.submitToTarget(0));
    const afterSecondWinSave = loadSave();
    const secondWinIgnoredOk =
      afterSecondWinSave.daily.currentStreak === 1 &&
      afterSecondWinSave.coins === coinsAfterFirstWin;

    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            key="practice-after-win"
            initialGame={dailyBoard}
            dailyTarget={{ dateKey, isPractice: true }}
          >
            <DailyProbe />
            <GameBoard onBack={() => {}} onHome={() => {}} />
          </GameProvider>
        </SettingsProvider>
      );
    });
    act((c) => c.selectCard('dc1'));
    act((c) => c.submitToTarget(0));
    const afterPracticeSave = loadSave();
    const practiceUnscoredOk =
      (ctxRef as ReturnType<typeof useGame> | null)?.coinsAwarded === 0 &&
      afterPracticeSave.daily.currentStreak === 1 &&
      afterPracticeSave.coins === coinsAfterFirstWin;

    return {
      name: 'Daily scoring DOM: mid-game exit & loss stay unscored, retry wins with streak 1, 2nd win & practice stay unscored',
      passed:
        leaveMidGameUnscoredOk &&
        lostStatusOk &&
        showsLoseNotDailyResultOk &&
        lossUnscoredOk &&
        retryStaysScoredOk &&
        winCountedOk &&
        secondWinIgnoredOk &&
        practiceUnscoredOk,
      detail: `leaveMid=${leaveMidGameUnscoredOk}, lose=${lostStatusOk && showsLoseNotDailyResultOk && lossUnscoredOk}, retry=${retryStaysScoredOk}, win=${winCountedOk}, repeat=${secondWinIgnoredOk}, practice=${practiceUnscoredOk}`,
    };
  } finally {
    root.unmount();
    container.remove();
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
}

function runZenAndPairRushDomTest(): TestCaseResult {
  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);

  let latestCtx: ReturnType<typeof useGame> | null = null;
  function ZenProbe() {
    latestCtx = useGame();
    return null;
  }

  // Build a simple Zen board with 7 moves available to verify unlimited >5 single-move undo
  const base = createSampleLevelState();
  const zenBoard: GameState = {
    ...base,
    columns: [
      [{ id: 'z1', value: 1 }, { id: 'z2', value: 1 }],
      [{ id: 'z3', value: 1 }, { id: 'z4', value: 1 }],
      [{ id: 'z5', value: 1 }, { id: 'z6', value: 1 }],
      [{ id: 'z7', value: 1 }],
      [],
      [],
    ],
    stock: [{ id: 'zs1', value: 1 }, { id: 'zs2', value: 1 }],
    waste: { id: 'zw1', value: 1 },
    freeCells: [null, null],
    targets: [{ type: 'ODD' }, { type: 'EVEN' }],
    movesLeft: 1, // Even with low input movesLeft, Zen normalizes to unlimited (999)
  };

  try {
    // 1. HomeScreen has unlocked Zen and Pair Rush
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <HomeScreen
            onPlay={() => {}}
            onDaily={() => {}}
            onZen={() => {}}
            onPairRush={() => {}}
            onLearn={() => {}}
          />
        </SettingsProvider>
      );
    });
    const homeBtns = Array.from(container.querySelectorAll('button'));
    const zenHomeBtn = homeBtns.find((b) => b.textContent?.includes('Zen'));
    const prHomeBtn = homeBtns.find((b) => b.textContent?.includes('Pair Rush'));
    const homeOk = Boolean(zenHomeBtn && !zenHomeBtn.disabled && prHomeBtn && !prHomeBtn.disabled);

    // 2. Zen Mode renders session counter, unlimited >5 1-move undo, and Peaceful! panel
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            initialGame={zenBoard}
            zenTarget={{ initialSeed: 42, initialPreset: 'easy' }}
            skipSaveRecording
          >
            <ZenProbe />
            <GameBoard onBack={() => {}} />
          </GameProvider>
        </SettingsProvider>
      );
    });
    const zenText = container.textContent ?? '';
    const zenHudOk =
      zenText.includes('Levels completed this session') &&
      !zenText.includes('Par ') &&
      !zenText.includes('No winning path from here');

    // Perform 6 single moves (clear z2, clear z1, draw, draw, park z4, clear z7) then undo all 6 one by one!
    const act = (fn: (ctx: NonNullable<typeof latestCtx>) => void) => {
      flushSync(() => {
        if (latestCtx) fn(latestCtx);
      });
    };
    act((c) => c.selectCard('z2'));
    act((c) => c.submitToTarget(0));
    act((c) => c.selectCard('z1'));
    act((c) => c.submitToTarget(0));
    act((c) => c.drawFromStock());
    act((c) => c.drawFromStock());
    act((c) => c.selectCard('z4'));
    act((c) => c.parkToFreeCell(0));
    act((c) => c.selectCard('z7'));
    act((c) => c.submitToTarget(0));

    const moved6 = (latestCtx as ReturnType<typeof useGame> | null)?.state.movesUsed === 6;
    const neverLost = (latestCtx as ReturnType<typeof useGame> | null)?.state.status === 'playing';
    for (let u = 0; u < 6; u++) {
      act((c) => c.undoOneMove());
    }
    const undoneAll6 =
      (latestCtx as ReturnType<typeof useGame> | null)?.state.movesUsed === 0 &&
      (latestCtx as ReturnType<typeof useGame> | null)?.canUndoOneMove === false;

    // 3. ZenWinPanel renders Peaceful! + Next + Replay
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <ZenWinPanel
            open
            seedUsed={42}
            presetLabel="Easy"
            sessionCompleted={3}
            onNext={() => {}}
            onReplay={() => {}}
            onHome={() => {}}
          />
        </SettingsProvider>
      );
    });
    const zenWinText = container.textContent ?? '';
    const zenWinOk =
      zenWinText.includes('Peaceful!') &&
      zenWinText.includes('Levels completed this session') &&
      zenWinText.includes('Next') &&
      zenWinText.includes('Replay');

    // 4. PairRushScreen renders 12 tiles, Target, and 60s ring
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <PairRushScreen onBackHome={() => {}} initialSeed={101} />
        </SettingsProvider>
      );
    });
    const gridEl = container.querySelector('[aria-label="Pair Rush number grid"]');
    const tileCount = gridEl?.querySelectorAll('button').length ?? 0;
    const prText = container.textContent ?? '';
    const prDomOk =
      tileCount === 12 &&
      prText.includes('Pair Rush') &&
      prText.includes('Pair Target') &&
      prText.includes('60');

    return {
      name: 'Zen & Pair Rush DOM: Home buttons unlocked, Zen >5 1-move undo & Peaceful! panel, Pair Rush 4x3 grid',
      passed: homeOk && zenHudOk && moved6 && neverLost && undoneAll6 && zenWinOk && prDomOk,
      detail: `home=${homeOk}, zenHud=${zenHudOk}, undo6=${moved6 && neverLost && undoneAll6}, zenWin=${zenWinOk}, prTiles=${tileCount}`,
    };
  } finally {
    root.unmount();
    container.remove();
  }
}

function runEconomyDomTest(): TestCaseResult {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const saveBackup = localStorage.getItem(SAVE_KEY);

  try {
    localStorage.removeItem(SAVE_KEY);

    // 1. ShopScreen renders DEMO ribbon, Watch for 30 coins, Starter Pack, Pro, Remove Ads, Coin Packs
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <ShopScreen onBack={() => {}} onOpenStats={() => {}} />
        </SettingsProvider>
      );
    });
    const shopText = container.textContent ?? '';
    const shopOk =
      (!IS_DEMO || shopText.includes('DEMO')) &&
      shopText.includes('Watch for 30 coins') &&
      shopText.includes('Starter Pack') &&
      shopText.includes('Pro (Lifetime)') &&
      shopText.includes('Remove Ads') &&
      shopText.includes('500 Coins') &&
      shopText.includes('8,000 Coins') &&
      shopText.includes('US$1.99') &&
      shopText.includes('US$7.99');

    // 2. FairPlayModal renders pledge commitments
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <FairPlayModal open onClose={() => {}} />
        </SettingsProvider>
      );
    });
    const fairPlayText = container.textContent ?? '';
    const fairPlayOk =
      fairPlayText.includes('Fair-Play Pledge') &&
      fairPlayText.includes('No ads during a level') &&
      fairPlayText.includes('Every level is beatable without boosters');

    // 3. LoseScreen renders opt-in rewarded ad buttons
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <LoseScreen
            open
            cardsRemaining={3}
            canRewind={false}
            onWatchForPlusMoves={() => {}}
            onWatchForFreeHint={() => {}}
            onRetry={() => {}}
            onRewind={() => {}}
            onHome={() => {}}
          />
        </SettingsProvider>
      );
    });
    const loseText = container.textContent ?? '';
    const loseAdsOk =
      loseText.includes('Watch for +3 moves') &&
      loseText.includes('Watch for a free hint');

    // 4. Boosters in GameProvider: 1st Hint free, 2nd Hint 20 coins (or lowCoinsPrompt),
    //    Extra Rewind 30 coins, +3 Moves 40 coins once/level, Zen/Learn free!
    localStorage.removeItem(SAVE_KEY);
    grantCoins(90); // exact budget for 20 + 30 + 40 = 90 coins
    const boosterBoard: GameState = {
      levelNumber: 1,
      columns: [
        [{ id: 'b1', value: 7 }],
        [{ id: 'b2', value: 3 }],
        [],
        [],
        [],
        [],
      ],
      stock: [{ id: 'bs1', value: 5 }],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'SUM_EQ', value: 10 }],
      movesLeft: 10,
      movesUsed: 0,
      par: 2,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    };

    let ctxRef: ReturnType<typeof useGame> | null = null;
    function EconomyProbe() {
      ctxRef = useGame();
      return null;
    }

    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider initialGame={boosterBoard} skipSaveRecording>
            <EconomyProbe />
            <GameBoard onBack={() => {}} onOpenShop={() => {}} />
          </GameProvider>
        </SettingsProvider>
      );
    });

    const act = (fn: (c: ReturnType<typeof useGame>) => void) => {
      flushSync(() => {
        if (ctxRef) fn(ctxRef);
      });
    };

    // 1st hint free (coins stay 90)
    act((c) => c.requestHint());
    const afterHint1Coins = loadSave().coins;
    // 2nd hint costs 20 (coins -> 70)
    act((c) => c.requestHint());
    const afterHint2Coins = loadSave().coins;

    // Make 1 move so rewind is available, free rewind (coins stay 70), make 1 move, extra rewind (coins -> 40)
    act((c) => c.drawFromStock());
    act((c) => c.rewind());
    const afterFreeRewindCoins = loadSave().coins;
    act((c) => c.drawFromStock());
    act((c) => c.rewind());
    const afterExtraRewindCoins = loadSave().coins;

    // +3 Moves costs 40 (coins -> 0, movesLeft increases by 3), 2nd call blocked
    const movesBeforePlus = (ctxRef as ReturnType<typeof useGame> | null)?.state.movesLeft ?? 0;
    act((c) => c.usePlusThreeMoves());
    const movesAfterPlus = (ctxRef as ReturnType<typeof useGame> | null)?.state.movesLeft ?? 0;
    const afterPlusCoins = loadSave().coins;
    act((c) => c.usePlusThreeMoves());
    const movesAfterSecondPlus = (ctxRef as ReturnType<typeof useGame> | null)?.state.movesLeft ?? 0;

    // Now coins === 0: requesting another hint triggers lowCoinsPrompt & keeps coins === 0
    act((c) => c.requestHint());
    const promptShown = Boolean(
      (ctxRef as ReturnType<typeof useGame> | null)?.lowCoinsPrompt
    );
    const coinsStillZero = loadSave().coins === 0;
    const modalShowsGetCoins = (container.textContent ?? '').includes('Get coins');

    // Zen mode never charges coins even for multiple hints
    localStorage.removeItem(SAVE_KEY);
    grantCoins(50);
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            initialGame={boosterBoard}
            zenTarget={{ initialSeed: 7, initialPreset: 'easy' }}
            skipSaveRecording
          >
            <EconomyProbe />
          </GameProvider>
        </SettingsProvider>
      );
    });
    act((c) => c.requestHint());
    act((c) => c.requestHint());
    const zenFreeOk = loadSave().coins === 50;

    // Learn/Tutorial mode never charges coins
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider
            initialGame={boosterBoard}
            tutorialMode
            skipSaveRecording
          >
            <EconomyProbe />
          </GameProvider>
        </SettingsProvider>
      );
    });
    act((c) => c.requestHint());
    act((c) => c.requestHint());
    const learnFreeOk = loadSave().coins === 50;

    const boostersOk =
      afterHint1Coins === 90 &&
      afterHint2Coins === 70 &&
      afterFreeRewindCoins === 70 &&
      afterExtraRewindCoins === 40 &&
      movesAfterPlus === movesBeforePlus + 3 &&
      movesAfterSecondPlus === movesAfterPlus &&
      afterPlusCoins === 0 &&
      promptShown &&
      coinsStillZero &&
      modalShowsGetCoins &&
      zenFreeOk &&
      learnFreeOk;

    return {
      name: 'Economy DOM & Boosters: Shop DEMO ribbon, Fair-Play modal, LoseScreen ads, Hint/ExtraRewind/+3Moves pricing, Zen/Learn free',
      passed: shopOk && fairPlayOk && loseAdsOk && boostersOk,
      detail: `shop=${shopOk}, fairPlay=${fairPlayOk}, loseAds=${loseAdsOk}, boosters=${boostersOk}`,
    };
  } finally {
    root.unmount();
    container.remove();
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
  }
}

function runAccessibilityDomTest(): TestCaseResult {
  const container = document.createElement('div');
  container.style.display = 'none';
  document.body.appendChild(container);
  const root = createRoot(container);
  const saveBackup = localStorage.getItem(SAVE_KEY);

  try {
    localStorage.removeItem(SAVE_KEY);

    // 1. Card & TargetCard ARIA labels + non-colour badges + Large numerals
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <div>
            <Card
              value={7}
              exposed
              locationLabel="column 3"
              onClick={() => {}}
            />
            <Card
              value={4}
              exposed
              selected
              largeNumerals
              locationLabel="column 1"
              onClick={() => {}}
            />
            <Card
              value={8}
              kind="locked"
              keyId="gold"
              exposed
              locationLabel="column 2"
            />
            <TargetCard
              label="multiple of 3"
              shaking
              onClick={() => {}}
            />
          </div>
        </SettingsProvider>
      );
    });

    const card7Btn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Card 7, column 3, selectable"]'
    );
    const card4Btn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Card 4, column 1, selected"]'
    );
    const card8Locked = container.querySelector(
      '[aria-label="Card 8, column 2, locked"]'
    );
    const targetBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Target: multiple of 3"]'
    );
    const card4CenterHtml = card4Btn?.innerHTML ?? '';
    const card8Text = card8Locked?.textContent ?? '';
    const targetHasNonColorBadge = Boolean(targetBtn?.querySelector('svg'));
    const labelsOk =
      Boolean(card7Btn) &&
      Boolean(card4Btn) &&
      card4CenterHtml.includes('text-[1.45rem]') &&
      Boolean(card8Locked) &&
      card8Text.includes('A') &&
      Boolean(targetBtn) &&
      targetHasNonColorBadge;

    // 2. SettingsPanelContent Colour-blind mode & Large numerals controls
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <SettingsPanelContent />
        </SettingsProvider>
      );
    });
    const cbSafeRadio = container.querySelector<HTMLButtonElement>(
      '[role="radiogroup"][aria-label="Colour-blind mode"] button:nth-child(2)'
    );
    const largeNumSwitch = container.querySelector<HTMLButtonElement>(
      'button[role="switch"][aria-label="Large numerals"]'
    );
    flushSync(() => {
      cbSafeRadio?.click();
      largeNumSwitch?.click();
    });
    const settingsControlsOk =
      cbSafeRadio?.getAttribute('aria-checked') === 'true' &&
      largeNumSwitch?.getAttribute('aria-checked') === 'true' &&
      loadSave().settings.colorBlindMode === 'colorblind' &&
      loadSave().settings.largeNumerals === true;

    // 3. Esc closes dismissible Modal
    let modalClosed = false;
    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <Modal
            open
            onClose={() => {
              modalClosed = true;
            }}
            title="Test Modal"
          >
            <p>Modal body</p>
          </Modal>
        </SettingsProvider>
      );
    });
    flushSync(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });
    const modalEscOk = modalClosed;

    // 4. GameBoard live-region announcements: "Rejected", "Cleared 9", "Level complete, 3 stars"
    const base = createSampleLevelState();
    const a11yBoard: GameState = {
      ...base,
      columns: [
        [{ id: 'a4', value: 4 }],
        [{ id: 'a5', value: 5 }],
        [{ id: 'a3', value: 3 }],
        [],
        [],
        [],
      ],
      stock: [],
      waste: null,
      freeCells: [null, null],
      selection: [],
      targets: [{ type: 'MULTIPLE_OF', value: 3 }],
      movesLeft: 10,
      movesUsed: 0,
      par: 5,
      streak: 0,
      rewindUsed: false,
      history: [],
      status: 'playing',
    };

    let ctxRef: ReturnType<typeof useGame> | null = null;
    function A11yProbe() {
      ctxRef = useGame();
      return null;
    }

    flushSync(() => {
      root.render(
        <SettingsProvider syncAudio={false}>
          <GameProvider initialGame={a11yBoard} skipSaveRecording>
            <A11yProbe />
            <GameBoard onBack={() => {}} />
          </GameProvider>
        </SettingsProvider>
      );
    });

    const act = (fn: (c: ReturnType<typeof useGame>) => void) => {
      flushSync(() => {
        if (ctxRef) fn(ctxRef);
      });
    };
    const readLive = () =>
      container
        .querySelector('[data-testid="game-live-announcer"]')
        ?.textContent?.replace(/\u00A0/g, '')
        .trim() ?? '';

    // Select 4 (invalid for multiple of 3) -> "Rejected"
    act((c) => c.selectCard('a4'));
    act((c) => c.submitToTarget(0));
    const announcedRejected = readLive() === 'Rejected';

    // Select 5 as well (4 + 5 = 9, multiple of 3) -> "Cleared 9"
    act((c) => c.selectCard('a5'));
    act((c) => c.submitToTarget(0));
    const announcedCleared9 = readLive() === 'Cleared 9';

    // Clear final card 3 -> "Cleared 3. Level complete, 3 stars"
    act((c) => c.selectCard('a3'));
    act((c) => c.submitToTarget(0));
    const finalLive = readLive();
    const announcedWin3Stars = finalLive.includes('Level complete, 3 stars');

    return {
      name: 'Accessibility DOM: Card/Target ARIA, non-colour badges, Colour-blind/Large numerals controls, Esc modal, live announcements',
      passed:
        labelsOk &&
        settingsControlsOk &&
        modalEscOk &&
        announcedRejected &&
        announcedCleared9 &&
        announcedWin3Stars,
      detail: `labels=${labelsOk}, controls=${settingsControlsOk}, esc=${modalEscOk}, rej=${announcedRejected}, clr9=${announcedCleared9}, win=${announcedWin3Stars}`,
    };
  } finally {
    root.unmount();
    container.remove();
    applyThemeTokens('midnight', 'standard', false);
    if (saveBackup === null) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, saveBackup);
    }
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
      runDailyScoringDomTest(),
      runZenAndPairRushDomTest(),
      runEconomyDomTest(),
      runAccessibilityDomTest(),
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
