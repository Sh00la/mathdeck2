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
