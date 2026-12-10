# Replay plan: 2026 day 9, Peaceful Parlor

**The picture:** the soft serve machine's mainboard, face down on the counter: a grid of tiles in
`Grid2D`, each a copper trace (one of the six shapes), a solid pad, or a **burnt tile** that still
holds all its possible shapes as faint ghost glyphs, six to a cell. A one cell rim round the board is
the edge, which the code treats as pads. Deducing is the sketch being solved like a crossword: the
queue of tiles to look at runs along the bottom, the tile the code holds lights `warm`, four little
arrows check its neighbours, and each neighbour it rules shapes out of drops ghosts until a single
shape clicks in. Part 1 ends with the circuit printer's head sweeping the board row by row, each tile's
print time flying into the sum. Part 2 guesses: a burnt tile takes a shape, the guess spreads, and
either a small closed loop rings `red` and the board rolls back, or the guesses stack up until one
bright current races the whole circuit and meets its own tail.

**Traced:** the one version, `2026/days/day09/Day09.kt`, copied to `extras/2026/day09/v1/Day09.kt`.

**Inputs** (the harness numbers each example text once; `example_2.txt`'s second board is
`example_1.txt` again):

| Input | Board | Parts | Steps (about) |
| --- | --- | --- | --- |
| `example-1` | 10 by 10, 2 pads, 77 burnt | 1 and 2 | 250 (part 1), 180 (part 2) |
| `example-2` | 6 by 6, 2 pads, 30 burnt | 2 | 155 |
| `mine` | 140 by 140 | 1 and 2 | 140 (part 1), 190 (part 2) |

Loop sizes, counted on a scratch model of the code: `example-1` deduce pops 165 tiles (488 neighbour
checks, 165 narrowings), solve branches 7 deep, 12 tries, 5 rolled back by a small loop; `example-2`
deduce 64 pops, solve 3 deep, 5 tries; `mine` deduce 26,140 pops, solve 440 deep, 2,363 tries,
1,923 rollbacks (204 contradictions, 842 small loops).

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `tray` | band at the bottom | `todo` |
| `side` | band on the right (below `tray` under `NARROW`) | `stack`, part 2 only |
| `main` | the rest | `board` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the sketch, typed (`TypedInput`) | | each `parse` | when `deduce` starts |
| `board` | the mainboard (`Grid2D`, dense, with the rim) | `input` | part 1 `parse` | never; part 2's `parse` reprints it row by row from the sketch |
| `todo` | the queue, a `Tape` of cell chips, front on the left | `board` | line 120 | `print` |
| `stack` | the guesses, a `Stacks` column, one chip per guess (its shape, its cell) | `board` | `solve` | `print` |
| `result` | `Finish` | `board` | each return | next part's first step |

Colours, one job each: `line` grid and rim; `dim` a burnt tile and its ghosts; `deep` a pad; `cool` a
trace the sketch gave; `ice` a trace the deduction placed; `violet` a guess and every tile placed
because of it (tentative); `warm` what the code holds now (`point`, the printer head, the current);
`red` only a contradiction or a too small loop; `spark` the current's head as the loop closes.

## Part 1, phase `parse` (line 105)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 105 `input.grid().map { _, char -> Placement.of(char) }` | 1 per char of row 1, then 1 per row | The row lifts out of the sketch; each `.` lands as a burnt tile with six ghosts, each `#` as a pad, each shape as its copper trace, in a `wave` left to right. |

Watch: `char`, `Placement.of(char)` (`unset` on row steps).

## Part 1, phase `deduce` (lines 109 to 147)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 109 `placed = entries.filter { ... Placed }` | 1 | Every given trace and pad pulses once, counted. |
| 110 `propagate((outsideSides + placed).toList())` | 1 | The rim lights round the board as a wall of edge pads. |
| 120 to 122 `for (point in start) ...` | 1 | `todo` rolls in along the bottom, one chip per start point, rim first. |
| 126 `point = todo.removeFirst()` | 1 per pop | The front chip leaves the tape; its tile turns `warm`. |
| 128 `placement = getOrNull(point) ?: OBSTRUCTION` | first 2 pops | A rim cell shows as a pad tag. |
| 131 to 133 `neighbor`, `possible` | first 2 pops, 1 per direction | An arrow points at the neighbour; the shapes `possible` allows show as a fan of glyphs beside it. |
| 136 `collapse(possible)` | first 2 pops, 1 per direction | The ghosts it rules out drop off the neighbour (a ruled out ghost falls and switches off). |
| 139, 140 `this[neighbor] = ...; todo.add` | first 2 pops, 1 per narrowing | The neighbour keeps its remaining ghosts, or, down to one, its trace clicks in `ice`; its chip drops onto the end of `todo`. |

- After the first two pops each pop is one step on line 126 (lines 130 to 143 lit with it): the four
  arrows check in turn and every narrowing lands in that step, in a `wave`. Every pop moves something:
  the front chip leaves and the tile lights, even when no neighbour changes.
- The certainty spreads inward from the rim and the given traces, as in the story.
- Watch: `point`, `direction`, `possible`, `newPlacement`, `todo.size`, `newlyPlaced.size` (the last
  two fold first).

## Part 1, phase `print` (line 228)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 228 `(placement.trace?.time ?: 0) * point.positionFactor` | 1 per cell of the first row, then 1 per row | The printer head rides over the board in the order `entries` walks it (row by row); each trace under it prints a tag `time × positionFactor` that flies into the `Finish` value, rolling it up. Burnt tiles and pads print `0` and stay quiet. |

Watch: `point`, `placement.trace?.time`, `point.positionFactor`.

## Part 1, phase `return` (line 231)

- **Finish beat:** the head parks, the last tag lands, and `part 1 = 1853455` flares and holds on the
  example. Line 231 is an expression body, so the traced copy emits this step from the last cell of
  the sum through a `// trace` helper that knows which part called it (as day 2's `small`).

## Part 2, phase `parse` and `deduce` (lines 105, 109 to 147)

- `parse` as in part 1. On `example-1`, which played part 1 already, `deduce` reprises in chunks: one
  step per 10 pops on line 126 (about 17), the board landing where part 1 left it. On `example-2`,
  which only runs part 2, `deduce` plays as in part 1 (first pop line by line, then a step per pop).

## Part 2, phase `count` (line 235)

- One step: every non pad tile ticks once in a `wave`, and `totalTraces` rolls up to the count the
  final loop must reach. Watch: `totalTraces`.

## Part 2, phase `solve` (lines 189 to 221, with 126 to 147 and 156 to 178 inside)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 209 `grid.nextBranch()` | 1 per call | A scan beam sweeps the burnt tiles (lines 189 to 198 lit); the best scored one is ringed `warm`, its ghosts (`placement.tiles`) fanned beside it. |
| 211, 214 `for (possibility ...)`, `grid[point] = Placed(possibility)` | 1 per try | A chip with the shape drops onto `stack`; the tile takes that shape in `violet`. |
| 126 (inside `propagate(point)`) | 1 per pop | As in `deduce`, every tile the guess forces clicks in `violet`; `todo` fills and empties. |
| 215 `?: return@transaction null` | 1 per contradiction | The neighbour that has no shape left flashes `red`. |
| 216 `firstClosedLoopSize(placed)` | 1 per try | A current runs out from the newly placed tiles along their connections: it fizzles at a burnt end (open), or closes a ring. |
| 217 `if (loopSize < totalTraces) return@transaction null` | 1 per small loop | The ring flares `red`, then the try rolls back: its `violet` tiles revert to burnt with their ghosts, in reverse order of placing, and its chip lifts off `stack`. |
| 218 `solve(grid, totalTraces)` | 1 per descent | The chip settles; the next `nextBranch` follows. |
| 223 `return null` | 1 per exhausted branch | The chip below lifts off too, and its tiles revert (only `mine` reaches it). |

- The rollback is the cause on screen: the transaction undoes in reverse, tile by tile, so the board
  never jumps back.
- Watch: `point`, `possibility`, `placed.size`, `loopSize`, `totalTraces` (`totalTraces` folds first).

## Part 2, the final check (line 209, inside `solve`)

- `nextBranch()` finds no burnt tile and `firstClosedLoopSize() == totalTraces` runs: one held step.
  A single bright current, head in `spark`, races the whole circuit from its first tile, round every pad
  and corner, until it meets its own tail; every `violet` tile settles to `ice` behind it (a `Path`
  mark with its head).

## Part 2, phases `print` and `return` (lines 228, 237)

- `print` as in part 1, over the finished loop. **Finish beat** on 237: `part 2 = 2663193` on
  `example-1`, `662985` on `example-2`, flares and holds.

## On the developer's input

The board is the input: any picture of where pads, given traces and burnt tiles sit would print the
sketch. So on `mine` no cell is drawn by its place (question 1).

- **Board:** a sealed board, its 140 by 140 frame with a seeded burn texture that comes from no input
  data, beside **tile trays**: one pile per kind (burnt, pad, the six shapes) whose heights are shares
  of the board in percent. Parse fills the trays; every deduce chunk and every solve step moves share
  from the burnt pile to the shape piles (a rollback moves it back).
- **Trace:** parse one step per 10 rows; deduce the setup steps, then one step per 250 pops on line 126
  (about 105); solve its first 3 tries line by line, then one step per 20 tries (about 118) recording
  depth, tries, rollbacks and the trays' shares; print one step per 10 rows. Detail is chosen with
  `// trace` helpers (`small(input)`), not `every`, so no detailed round is cut into fragments.
- **Redacted:** `point` and `char` everywhere, the printer's tags and running sum, and both answers.
  `todo` chips carry no coordinates. Shown: counts that do not give an answer away (`todo.size`,
  `totalTraces`, `placed.size`, `loopSize`, depth).
- **Stack:** depth reaches 440, so `stack` shows its top few chips with a depth counter and a `plot` of
  depth over the tries, rollbacks as `red` ticks.
- The final check still runs its current, round the sealed board's frame with the trays settling.

## Pace

- Rounds (`roundMarks`): a pop in `deduce`, a row in `print`, a try in `solve`. Shown in full: the first
  pop, the first pop that collapses a tile to one shape, the first try rolled back by a small loop, and
  the last try. The final check and each finish are held.
- `example-2` may land under 30 s; if so it gets a `short` entry with its reason.

## Kit parts

- `TypedInput`, `Finish`, `Tag`, `ActorTitle`, `Redact`, `WatchValue`.
- `Grid2D` (dense, with the rim in its bounds), `Cursor`, `Path` with its head for the currents,
  `Tape` for `todo`, `Stacks` for the guesses, `Buckets` for the trays on `mine`, `plot` for depth,
  `wave`, `shutOff`, `glowLevel` and the glow helpers, `rounds`.
- Day folder only: the six trace shapes and the ghost cluster drawn in a cell, the printer head, the
  board dressing (green board, solder pads).

## Questions

1. **What `mine` shows of the board.** Recommended: the sealed board with tile trays by share (above),
   which moves on every step and claims nothing about place. Stricter: no board at all on `mine`, only
   the trays, `todo`, the stack and the depth plot. No kit part or tool is missing for either.
2. **Part 2's deduce on `example-1`.** Recommended: the chunked reprise (one step per 10 pops), since
   the same board was just deduced in full in part 1. Otherwise it replays every pop again and part 2
   runs about 330 steps.

## The two sentences

The replay shows the burnt mainboard of the soft serve machine being solved like a crossword: each
burnt tile drops the shapes its neighbours rule out until a trace clicks in, spreading from the edge
and the surviving traces, the printer prices the board row by row, and in part 2 guesses stack up,
small loops ring red and roll back, until one current runs the whole closed circuit.
It draws on `Grid2D` with a `Tape` queue, a `Stacks` column of guesses and a `Path` current, and its
motion imitates a repair under a lamp: pencil ghosts erased one by one, a copper trace clicking into
place, a print head sweeping rows, and a spark of current racing round a finished circuit.

## Developer's answers (approved 2026-12-10)

- 1. What mine shows: the sealed board with tile trays by share (the recommended option).
- 2. Part 2's deduce on example-1: the chunked reprise, one step per 10 pops.
