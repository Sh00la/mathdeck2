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
import type { GameState } from '../../game/types';
import { GameProvider, useGame } from '../../state/gameStore';
import { GameBoard } from './GameScreen';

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

export function SelfTestScreen() {
  const syncResults = useMemo(() => runSelfTests(), []);
  const [domResult, setDomResult] = useState<TestCaseResult | null>(null);

  useEffect(() => {
    setDomResult(runDeadEndEscapeDomTest());
  }, []);

  const results = domResult ? [...syncResults, domResult] : syncResults;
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
