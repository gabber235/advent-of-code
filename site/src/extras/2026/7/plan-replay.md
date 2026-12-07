# Replay plan: 2026 day 7, Lava Flows

**The picture:** the grey ash field at the foot of the volcano, one plane in the note's own
coordinates (`Plane`, its view fixed for the run to every spot the run places, read from
`view.steps`, so no camera moves). Beside it the hat Elf's **note**, a column of clue cards, one per
name. In part 1 the note is built by `associate`: when a name comes back, its new card shoves the old
one out of the note onto a **discard pile**, because only the last line per name survives. Then a
finger follows the clue chain back from `SHOVEL`: each name asked clips a tag onto the **chain**
along the bottom, and as each call returns its spot lands on the field. A coordinate drives in a
stake, a step from another spot shoots an arrow out of that spot, and a midpoint drops halfway along
a string pulled between two spots, until the shovel's pin lands. In part 2 every clue, repeats kept,
goes into the **solver's ledger** as two equations and ties its names into a slack **web** off to one
side of the field. Then `solver.check()` pulls the web tight: the spots the clues fix glide out of the
web onto their places, the free ones stay slack, and the big X lands where its strands cross.

**Traced:** the one version, `2026/days/day07/Day07.kt` as of commit 0e688dd (plain recursive
`position`, no memo, no uniqueness check), copied to `extras/2026/day07/v1/Day07.kt`. Line numbers
below are that file's.

**Inputs:** part 1 reads `example.txt` (`example-1`, 8 lines, no name repeated, no `X`); part 2 reads
`example_2.txt` (`example-2`, 12 lines, made to mirror the real input's quirks). Each example plays
only the part that reads it; the other part's phases stay dark (kit.md, a skipped phase). `mine` has
795 lines and 598 names: 197 lines redefine a name already seen, the first at line 69. Part 1 reaches
146 names, chain depth 16, no name asked twice.

| Run | Loop size | Steps (about) |
| --- | --- | --- |
| example-1 part 1 | 8 lines parsed, 7 calls | 35 |
| example-2 part 2 | 12 lines parsed, 12 clues, 24 equations, 14 names | 50 |
| mine part 1 | 17 parse steps, 146 calls | 500 |
| mine part 2 | 16 parse chunks, 4 clues in detail, 32 chunks of clues | 75 |

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `side` | right column (a band under `source` below `NARROW`) | `note` and `pile` in part 1, `clues` in part 2 |
| `tray` | band at the bottom | `chain` in part 1, `solver` in part 2 |
| `main` | the rest | `field` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the note, typed (`TypedInput`) | | each parse | when the part's first loop starts |
| `note` | `instructions`: a `Tape` of clue cards, one per name (stake, arrow or string icon with its numbers) | `input` | line 60 | part 1 return |
| `pile` | the cards `associate` dropped, stacked crooked under the note, with a count | `note` | the first repeat on line 60 | part 1 return |
| `chain` | the call stack: name tags clipped on a cord, deepest on the right | `note` | line 82 | part 1 return |
| `field` | the ash plane: pins (part 1), then the web and the X (part 2) | `input` | line 82 | never; part 1's pins dim to ghosts when part 2 parses |
| `clues` | `rawInstructions`: the same cards as a list, repeats kept side by side | `input` | line 87 | part 2 return |
| `solver` | the ledger: the last equations written, and how many | `field` | line 100 | part 2 return |
| `result` | `Finish` | `field` | each return | next part's first step |

Colours, one job each: `dim` a spot not known yet, a slack web strand and a dropped card; `mid` a
pinned spot; `warm` the call or clue the code holds now; `ice` an arrow (a step from a spot); `violet`
a string and its midpoint; `hot` the shovel and the X; `spark` the X's crossing flare, a few pixels.

## Part 1, phase `parse` (line 60)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 60 `input.lineSequence().associate { Parse.parseOrThrow(it) }` | 1 per line (example) | The line lights in `input`, splits into its name tag and its clue card, and the card slides into `note` under its name. |
| 60, a name seen before | 1 per such line | The new card slides onto the name's slot and shoves the old card sideways out of the note; it tumbles onto `pile`, `dim`, and the pile's count ticks. The note's card count does not move. |

- On `mine` the parse goes lines 1 to 50 and 51 to 68 as two chunks, line 69 (the first repeat)
  alone as the full shove, then chunks of 50 (17 steps). In a chunk the new cards `wave` in and each
  repeat in it shoves its old card onto the pile in the same wave, so the pile visibly grows to 197
  while the note stops at 598.
- `example.txt` repeats no name, so on `example-1` the pile never enters (question 1).
- Watch: `it`, `instructions.size`, `pushed out` (the pile's count, from a `// trace` helper).

## Part 1, phase `hunt` (lines 62 to 82)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 82 `val point = position("SHOVEL")` (before the call) | 1 | The empty field strikes in and a `SHOVEL` tag clips onto the empty chain. |
| 62 `fun position(id: String): Point =` | 1 per call | The tag for `id` clips onto the end of the chain, `warm`. (The first call's tag is the one 82 clipped.) |
| 63 `instructions[id]` | 1 per call | The finger jumps along `note` to `id`'s card, which lights. It is always the surviving card, never one on the pile. |
| 65 `Point(instruction.x, instruction.y)` | 1 per coordinate | A stake drives into the field at `x, y` and the spot's pin lands on it. |
| 69 `position(instruction.source) + Point(dx, dy)` | 1 per step clue, after its source returns | An `ice` arrow shoots from the source's pin by `dx, dy` and the new pin lands at its head. |
| 73 `val a = position(instruction.source)` | 1 per midpoint clue, after `a` returns | `a`'s pin lights and a string end ties onto it. |
| 74 `val b = position(instruction.target)` | 1 per midpoint clue, after `b` returns | The string pulls across to `b`'s pin. |
| 75 to 78 `Point((a.x - b.x) / 2 + b.x, ...)` | 1 per midpoint clue | A bead slides down the string to its middle and drops as the new pin. |

- Every return (65, 69, 75) unclips the `id` tag from the chain; it flies down onto its pin as the
  pin's label (`hoist` over the chain and the note), and the tag before it turns `warm` again. The
  chain grows rightward while the finger works back from the shovel and shrinks as the spots fill in
  forward, as the story tells it.
- 82 (after the call), 1 step: the last tag lands, the chain is empty, the shovel pin flares `hot`
  and rocks roll aside off a small shovel drawn at it.
- Watch: `id`, `instruction`, `a`, `b`, `position(id)`, then `point` (`instruction` folds first).

## Part 1, phase `return` (line 83)

- **Finish beat:** the shovel's coordinates lift into `result`, `part 1 = 10185,13797` on the
  example, flare and hold. Watch: `"${point.x},${point.y}"`.

## Part 2, phase `parse` (line 87)

- As in part 1, but the cards drop into `clues` as a list: a name met again gets a second card beside
  the first, and nothing is shoved out. On `example-2` that happens three times, to `E`, `Q` and `T`.
  On `mine`, chunks of 50 (16 steps), and `rawInstructions.size` runs past part 1's 598 to 795.
  Part 1's pins dim to ghosts (only on `mine`; the examples differ per part). Watch: `it`,
  `rawInstructions.size`.

## Part 2, phase `constrain` (lines 89 to 119)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 89 `Context().use { ctx ->` | 1 | The ledger opens in `tray`, blank. |
| 100 `val solver = ctx.mkSolver()` | 1 | The ledger is titled `solver`, `0` equations. |
| 102 `for ((id, instruction) in rawInstructions)` | 1 per clue | The clue's card lights in `clues`; each name in it not yet in `vars` drops into the web as a loose knot (`vars.size` ticks). |
| 105, 110, 115 (the `_x` equation) | 1 per clue | The equation types into the ledger (`2 · R_x = M_x + N_x`) and the clue's strand ties in the web, dashed: held in x only. |
| 106, 111, 116 (the `_y` equation) | 1 per clue | The `_y` equation types in and the strand goes solid. A coordinate's knot gets a stake mark, a step a rigid rod, a midpoint a string with the knot hanging in its middle. |

What `example-2` shows, clue by clue, with every name on screen:

- `G is +0,-0 from H`: `H` has no clue of its own anywhere; its knot enters with no card behind it
  and stays ringed `dim` as unnamed ground.
- `T is -73,+41 from X`: `X`'s knot enters only ever at the far end of a rod; no card is ever `X`'s.
- `R is between M and N`, then `Q is between N and M`: two knots hang from strings over the same pair.
- `U is between V and W`, then `V is +1,+0 from W`: `U` hangs half a step off `W`. The ledger's
  header reads `Real`, the reason the code writes `mkReal`.
- Repeats: `E`'s second clue ties a second strand onto an already staked knot; `T`'s second clue
  (`from R`) lays a rod parallel to the one from `X`, same offset; `Q`'s second clue hangs it from a
  second string, over `A` and `B`.
- On `mine`, the first clue of each kind and the one clue that names `X` play in full; the rest go one
  step per 25 clues on line 102 (about 32 steps), each tying its strands in a `wave`.
- The web lays its knots out by a seeded layout off to the side of the field (as day 6's heap), so a
  seek always shows the same tangle; it claims no positions yet.
- Watch: `id`, `instruction`, `vars.size`, `solver` (its equation count).

## Part 2, phase `solve` (lines 121 to 123)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 121 `check(solver.check() == Status.SATISFIABLE)` | 1, held | The web pulls tight. Every fixed knot glides out of the tangle onto its place on the field (on `mine`, onto part 1's ghost pins where the names match); every free knot stays slack in the tangle, marked `free`. The ledger stamps `SATISFIABLE`. |
| 122 `val px = solver.model.eval(x("X"), false)` | 1 | The strands into `X` pull taut from left and right; a vertical guide drops at `px`. |
| 123 `val py = solver.model.eval(y("X"), false)` | 1 | The same from above and below; the guides cross and the giant X strikes in `hot` with a `spark` flare. |

- On `example-2` the glide reads as the chain of reasons: `A`, `B` and `E` slide to their stakes, `Q`
  drops to the middle of the `A` to `B` string, `R` slides onto `Q` (same pair, same middle), and `X`
  onto `R` (the two parallel rods to `T` close to one). `T` lands its offset away. `M`, `N`, `G`,
  `H`, `U`, `V` and `W` stay slack. The X lands on the pin `Q` and `R` share, and the three labels
  fan out round it.
- The finish follows line 123 directly; the code checks nothing else.
- Watch: `solver.check()`, `px`, `py`.

## Part 2, phase `return` (line 125)

- **Finish beat:** `px,py` lift off the crossed guides into `result`, `part 2 = 10521,13623` on
  `example-2`, flare and hold. Watch: `"$px,$py"`.

## Which knots glide

Propagation cannot decide it (it never reaches `X`, on `example-2` or on `mine`), so a `// trace`
helper asks Z3 itself, on its own:

- It opens a second `Context` of its own and a solver in it, adds the same two equations per entry of
  `rawInstructions` over its own variables, and checks once. For each name and axis it pushes, adds
  `var != its own model value`, checks, and pops: `UNSATISFIABLE` means the spot is fixed there. A
  spot glides only when both axes are fixed, to its own model's value (unique, so the same value the
  code's model gives).
- It never touches the code's `ctx`, `solver`, `vars` or model, and never calls `v`, `x` or `y`, so
  removing the `// trace` lines leaves the code byte for byte and changes nothing it computes.
- It runs once, at the line 121 step. On `mine` that is about 1,200 small checks on one linear system,
  inside the trace run only.

## On the developer's input

The names, the numbers on the clue cards and the exact coordinates are the input; the shovel's and
the X's coordinates are the answers.

- **Names:** the trace keys spots by the order they first appear, never by name. Tags, cards and web
  knots carry no letters; `id`, `it`, `a`, `b`, `instruction`'s numbers and every equation's names
  are redacted. A card still shows its kind (stake, arrow, string); the ledger shows the equation's
  shape (`2 · ▒_x = ▒_x + ▒_x`). The pile shows that a card was shoved out and its kind, never whose.
- **Places:** the trace records each spot as a cell on a 100 by 100 grid over the box of every
  coordinate clue (a `// trace` helper reads that box from `input`, the same box in both parts, so
  part 2's spots land on part 1's ghosts). The field has no axis numbers on `mine`, as you confirmed.
- **Part 1:** every call traced (146 calls, about 500 steps); rounds are calls, the first of each
  clue kind plays in full and the rest skim in their ramp. `position(id)`, `point` and `result` are
  redacted; the shovel pin lands in its cell.
- **Part 2:** `px`, `py` and `result` are redacted; the X lands in its cell and no guide carries a
  number. The glide helper's values go into the trace as cells only.
- The traced copy picks detail with `// trace` helpers (`small(input)`, as day 2), not `every`.

## Kit parts

- `TypedInput`, `Finish`, `Tag`, `ActorTitle`, `Redact`, `WatchValue`, `Collapse`.
- `Plane` for the field (fixed view from the run's spots), `Line` and `Dot` marks, `Crossing` for the
  X, `Tape` with `followTape` for `note` and `clues`, `graph.layout` for the web's tangle.
- `hoist` for a tag flying to its pin, `wave` for a chunk, `shutOff`, `glowLevel` and the glow
  helpers, `rounds` for the pace hints.
- Day folder only: the clue card icons, the pile, the chain, the ledger, the stake, arrow, string and
  bead moves, the shovel and the rocks. On `mine` the web's knots and strands draw as a few batched SVG
  paths (one per tone) rebuilt each frame, not one element each.
- No new kit part or tool is needed.

## Questions

1. **The shove has no names.** `example.txt` repeats no name, so part 1's key quirk plays only on
   `mine`, where names are redacted (the shove still reads: a card knocked onto a growing pile).
   Recommended: leave it so. If you want it with names, add one earlier line for a name part 1 asks,
   such as `A is at 1,1` above `A is at 10606,13707`: `associate` drops it, the answer stays
   `10185,13797`, and `example-1` plays the shove with letters. That file is yours to change.

## The two sentences

The replay shows the hat Elf's note being written over itself, every repeated name shoving its old
card out, then chased from the shovel back to known ground, a finger jumping down the note while a
chain of clue tags grows and then pays back as stakes, arrows and midpoint strings pin each spot on
the ash field, and then every clue tied at once into a slack web that the solver pulls tight until the
fixed knots settle and the X lands where its strands cross.
It draws on `Plane` for the ash field with `Line`, `Dot` and `Crossing` marks, `Tape` for the note,
and `hoist` for tags flying to their pins, and its motion imitates a treasure hunt with a map: stakes
hammered in, arrows paced out from a known spot, a string stretched between two pegs with a bead
dropped at its middle, and a net of ropes drawn taut until its knots sit still.
