# Mathdeck Specification

1. Cards have integer values 1 to 13 shown as numerals. Special cards (Wild, Locked, Key) come in a later stage.
2. Board: 6 columns. Each column is a vertical stack. Only the last (bottom) card of a column is exposed and selectable.
3. Stock: a face-down pile. Tapping it moves the top stock card to the Waste slot (face-up, selectable) and costs 1 move. If the Waste already holds a card, that card goes to the bottom of the stock.
4. Free Cells: 2 slots. A player may park an exposed card (from a column or Waste) into an empty free cell for 1 move. Cards in free cells are selectable.
5. Selection: tap exposed cards to select, maximum 3. Tap a selected card again to deselect.
6. Submit: tap a Target. Let S be the sum of the selected values. If S satisfies the Target's rule, the selected cards are cleared and it costs 1 move. If not, the selection is rejected with a shake, costs 0 moves, and the selection stays.
7. Target rule types: SUM_EQ n, MULTIPLE_OF n (S is a positive multiple of n), PRIME, SQUARE, EVEN, ODD. More are added later.
8. Each level has a move budget = par + slack. Par = the fewest moves an optimal solver needs. Stars: moves used <= par gives 3 stars, <= par+2 gives 2 stars, any other win gives 1 star.
9. Win: columns, stock, waste and free cells are all empty. Lose: moves remaining = 0 and not won.
10. Momentum: 3 successful clears in a row grants +1 move and resets the streak. A rejected submit resets the streak. Drawing or parking does not.
11. Dead end: when no clear is possible and no draw or park can create one, show "No moves left" and offer one free Rewind (undo the last 5 moves) per level.
12. Fair-Play Pledge: no ads during a level; every level is beatable without boosters.

## Special cards and rules v2

13. Wild card (violet, star mark, shows "?"): when selected and submitted, it takes any integer value from 1 to 13 that makes the sum satisfy the chosen Target. If several values work, the game picks the smallest.
14. Locked card (grey with a padlock): shows its numeral value, cannot be selected or parked while locked, and unlocks when the Key card with the matching key id / colour group is cleared.
15. Key card (gold, key mark, value 1 to 13): behaves as a normal number card when cleared; clearing it unlocks all Locked cards across the board, stock, waste, and free cells that share its key id.
16. Target rules v2:
    - BETWEEN a b (label "a–b"): sum S satisfies a <= S <= b.
    - GREATER_THAN n (label "> n"): sum S satisfies S > n.
    - LESS_THAN n (label "< n"): sum S satisfies 0 < S < n.
    - DIVISOR_OF n (label "divides n"): sum S > 0 divides n evenly (n % S === 0).
    - ALGEBRA (label e.g. "x + 3 = 10"): displays the equation while the logic checks the solved sum S = rhs - offset.

## End Screens and Progression

17. Win screen: slides up from the bottom on board clear with "Level Complete!", animated 3-star reveal (350 ms per earned star with scale-pop, sparkle burst, and optional playSfx("star") hook), performance message, stats (moves used / par, best streak, cards cleared), a rolling coin reward (10 coins per star, +5 if par was beaten) stored in the save, a "New best!" indicator when beating a prior move record, and Next Level, Replay, and Home actions.
18. Lose screen: calm "So close!" screen showing cards remaining, with Retry, Rewind 5 (only when the free Rewind is unused), and Home actions.
19. Home screen: displays the saved gold coin balance in the top-left corner.

## Settings

20. Settings modal (accessible from the home gear button and the in-game pause menu): provides Music volume (default 0.5), Sound effects volume (default 0.8), Mute all toggle, Haptics toggle (default on), Reduce motion toggle, and a Test sound button, persisted in `mathdeck_save_v1` and applied immediately.
