# Replay plan: 2026 day 3, Foggy Forest

**The picture:** the tree map lies in fog. For each tree the code finds, a surveyor's cord is pinned
to it and stretched out as a square frame; each corner the code checks gets a peg, and the peg holds
(a tree, it glows warm) or drops (into the fog on ground, into the void off the map). When every
corner holds, the four trees flare together and the cord pulls taut. Part 2 swings the frame round
its pinned corner, a square turning into a diamond.

**Traced:** both versions, each with its own storyboard below. The replay plays the version the code
panel shows; switching the panel switches the replay. Both use the same map, slots, colours and
scale, so flipping between them on the same input shows only what the two algorithms do differently.

| | v1 (`2026/days/day03/Day03.kt`) | v2 (`2026/days/day03/v2/Day03.kt`) |
| --- | --- | --- |
| Part 1, one square | Lays out **four** hollow pegs first (`buildList`, one `add` each, the pin itself included), then drives them one by one (`places.all`); the pin's own peg is driven every time and always holds. | Drives **three** pegs, each placed and driven at once; `&&` stops at the first miss, so later corners never get a peg. |
| Part 2, sizes | Bound runs to `max(width - x, height - y)`: the frame grows past the map on its short side. | Bound runs only down to the bottom edge (`height - y`). |
| Part 2, tilts | Swings through **every** tilt, from most tilted back to upright (`main` 1 to `size`); many frames run off the map into the void and their pegs drop there. | A fan is drawn, then **clamped** at both ends (`startRotation`, `endRotation`) before the loop: tilts that would leave the map are hatched and never tried. Swings from upright outward. |
| Part 2, corners | Measured **chained**: a tape runs pin to `point2`, then turns to `point3`, then to `point4`. | Measured **from the pin**: three tapes run straight from the pin to each corner. |
| Work | A `tries` tally in the map corner counts the squares tried. On example-17 v1 tries 840 squares, v2 336. | Same tally. |

**Traced copies:** `extras/2026/day03/v1/Day03.kt` and `extras/2026/day03/v2/Day03.kt`.

**Inputs:** 17 examples. `example-1` to `example-10` are part 1's file; `example-11` to `example-17`
are part 2's. Part 2's seventh example is the same map as `example-4`, so `example-4` runs both
parts. Plus `mine`.

## Slots and actors (both versions)

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `result` at each return |
| `side` | right column (30%, stays a column on a phone) | `input` while parsing, then `trees` |
| `main` | the rest | `grid`, the map |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the map text, one row per line | | parse | when `trees` is born |
| `grid` | Grid2D map: fog dots for `Ground`, a small pixel tree for `Tree`, a **void band** two cells wide left, right and below the map | `input` | parse | next part's parse |
| `trees` | Tape of point chips `(x,y)`, following the current `startPoint` | `grid` | find trees | next part's parse |
| `result` | the returned sum | `trees` (each chip's count flies up into it) | return | next part's parse |

The frame, pegs, tapes, fan and `tries` tally are drawn inside the `grid` renderer from the watched
values. The void band is the same in both versions so the map sits still when the version flips.
v2 never pegs more than one cell past the right or bottom edge. v1 part 2 pegs up to a map width
away: the frame runs across the band and fades at the stage edge, and a peg beyond the band falls at
the edge with a small outward arrow.

## v1 storyboard

### Part 1, phase `parse` (line 37)

`val grid = input.grid().map { _, ch -> ch.toPlace() }`

- One step per character, reading order (16 to 49 steps).
- The character in `input` lights; a copy lifts out, lands in its cell of `grid` and turns into what
  `toPlace()` gives: `.` settles as a fog dot, `#` grows into a tree (a short squash as it plants).
- Watch: `ch`, `ch.toPlace()`.

### Part 1, phase `find trees` (line 38, the `findAll`)

- One step per tree, reading order. The tree glows; a chip `(x,y)` lifts off it and slides into
  `trees`. On the first step `input` folds up and leaves, and `trees` is born from `grid`.
- Watch: `grid.findAll(Place.Tree)`.

### Part 1, phase `squares` (lines 31, 32, 33, 22 to 26, 28)

Per tree, in order:

| Line | Step | What the developer sees |
| --- | --- | --- |
| 31 `treeSquares(startPoint)` | 1 per tree | The pin travels on an arc to `startPoint`; its chip lights; the old frame folds into the pin. |
| 32 `maxSize = minOf(...)` | 1 per tree | A faint dashed bound grows to `maxSize`. |
| 33 `(1..maxSize).count { ... }` | 1 per size | The dashed frame grows to `it`. |
| 22 `buildList {` | 1 per size | An empty peg tray (four slots) opens beside the pin. |
| 23 `add(startPoint)` | 1 per size | A hollow peg leaves the tray and stands on the pin itself. |
| 24 `add(... Point(size, 0))` | 1 per size | Hollow peg on the right corner. |
| 25 `add(... Point(0, size))` | 1 per size | Hollow peg on the bottom corner. |
| 26 `add(... Point(size, size))` | 1 per size | Hollow peg on the far corner. Four hollow pegs now stand, none checked. |
| 28 `places.all { isTree(it) }` | 1 per peg driven | Pegs are driven in list order. The pin's peg first: it always holds. Then each corner holds (tree glows warm) or drops (fog). At the first miss `all` stops: the hollow pegs left are pulled out unchecked (grey). If the last holds: four trees flare, the cord turns solid warm, the chip's tally ticks, a ghost frame stays and fades. |
| 33 (the `count` returns) | 1 per tree | The chip settles with its count (`×2`); the frame folds into the pin. |

- `tries` ticks once per size.
- Watch: `startPoint`, `maxSize`, `it` (the size at 33, the point at 28, as in the code), `size`,
  `places`, `isTree(it)`.

### Part 1, phase `return` (line 38, the `sumOf`)

- **Finish beat:** each chip's count lifts out of `trees`, staggered, and lands in `result`, which
  rolls up; the frame and fog settle; it holds. Watch: `sumOf { ... }`.

### Part 2, phases `parse` (line 42) and `find trees` (line 43)

As part 1. On entering, `result`, `trees` and `grid` leave, `input` re-enters `side`, and `grid` is
born from it again (the code parses again). On `example-4` this repeat plays fast (`same`).

### Part 2, phase `tilted squares` (lines 60 to 66, 47 to 54, 56, 70)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 60 `treeRotatedSquares(startPoint)` | 1 per tree | Pin moves to the tree, its chip lights. |
| 61 `maxSize = maxOf(...)` | 1 per tree | Two dashed bounds run out, right to the edge and down to the edge; the longer one wins and the shorter **carries on past the map into the void**. |
| 62 `var count = 0` | 1 per tree | The chip's tally clears to 0. |
| 63 `for (size in 1..maxSize)` | 1 per size | The frame grows to `size`; on large sizes it already reaches into the void. |
| 64 `for (main in 1..size)` | 1 per tilt | The frame swings on the pin to `main`: first the most tilted, last upright (angle and side tween together, so it turns, not morphs). No clamp: tilts that hang off the map are swung too. |
| 65 `if (treeSquare(startPoint, main, size - main))` | 1 per tilt | `size - main` appears as the frame's cross step, a small right-angle mark at the pin. |
| 47 `buildList {` | 1 per tilt | Empty peg tray opens. |
| 48 `add(startPoint)` | 1 per tilt | Hollow peg on the pin. |
| 49 `point2 = startPoint + Point(main, cross)` | 1 per tilt | A tape runs from the pin `main` across and `cross` down; a cross mark at its end. |
| 50 `add(point2)` | 1 per tilt | Hollow peg there (in the void if it is off the map). |
| 51 `point3 = point2 + Point(-cross, main)` | 1 per tilt | The tape turns a right angle at `point2` and runs on to `point3`. |
| 52 `add(point3)` | 1 per tilt | Hollow peg. |
| 53 `point4 = point3 + Point(-main, -cross)` | 1 per tilt | The tape turns again and runs to `point4`. |
| 54 `add(point4)` | 1 per tilt | Hollow peg; the chained tape now runs pin, 2, 3, 4. |
| 56 `places.all { isTree(it) }` | 1 per peg driven | Driven in order, pin first. A peg in the void drops and fades below the band. First miss stops `all`; the rest are pulled out grey. |
| 66 `count++` | on a hit | Four trees flare, diamond goes solid, tally ticks, ghost fades. |
| 70 `return count` | 1 per tree | Chip settles with its count; frame folds into the pin. |

- `tries` ticks once per tilt.
- Watch: `startPoint`, `maxSize`, `count`, `size`, `main`, `size - main`, `point2`, `point3`,
  `point4`, `places`, `isTree(it)`.

### Part 2, phase `return` (line 43)

Same finish beat as part 1.

## v2 storyboard

### Part 1, phases `parse` (line 34) and `find trees` (line 35)

As v1 (lines 37 and 38 there).

### Part 1, phase `squares` (lines 28, 29, 30, 23, 24, 25)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 28 `treeSquares(startPoint)` | 1 per tree | Pin travels to `startPoint`, chip lights, old frame folds. |
| 29 `maxSize = minOf(...)` | 1 per tree | Dashed bound grows to `maxSize`. |
| 30 `(1..maxSize).count { ... }` | 1 per size | Dashed frame grows to `it`. |
| 23 `isTree(startPoint + Point(size, 0))` | 1 per size | A peg is placed and driven at once on the right corner: holds or drops. No peg on the pin. |
| 24 `&& isTree(... Point(0, size))` | only if 23 held | Same, bottom corner. |
| 25 `&& isTree(... Point(size, size))` | only if 24 held | Same, far corner. If it holds: flare, solid cord, tally ticks, ghost fades. |
| 30 (the `count` returns) | 1 per tree | Chip settles with its count; frame folds into the pin. |

- `&&` stops at the first miss: no peg ever appears on the corners after it.
- `tries` ticks once per size.
- Watch: `startPoint`, `maxSize`, `it`, `size`.

### Part 1, phase `return` (line 35)

Same finish beat.

### Part 2, phases `parse` (line 39) and `find trees` (line 40)

As part 1.

### Part 2, phase `tilted squares` (lines 50 to 58, 62, 44 to 46)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 50 `treeRotatedSquares(startPoint)` | 1 per tree | Pin moves to the tree, chip lights. |
| 51 `maxSize = height - startPoint.y` | 1 per tree | One dashed bound runs down to the bottom edge only. |
| 52 `var count = 0` | 1 per tree | Tally clears to 0. |
| 53 `for (size in 1..maxSize)` | 1 per size | Frame grows to `size`, upright; a faint fan of every tilt from 0 to `size - 1` opens round the pin. |
| 54 `startRotation = maxOf(0, ...)` | 1 per size | A stop clamps the fan's upright end where the frame would cross the right edge; the tilts before it are hatched out. |
| 55 `endRotation = minOf(size-1, x)` | 1 per size | A stop clamps the tilted end where the frame would cross the left edge; hatched out too. Only the open part of the fan is left. |
| 56 `for (rotation in ...)` | 1 per tilt | The frame swings inside the open fan, upright end first. |
| 44 `isTree(startPoint + Point(size-rotation, rotation))` | 1 per tilt | A tape runs **straight from the pin** to the corner; peg placed and driven, holds or drops. |
| 45 `&& isTree(... Point(size - 2*rotation, size))` | if 44 held | Second tape from the pin, peg. |
| 46 `&& isTree(... Point(-rotation, size - rotation))` | if 45 held | Third tape from the pin, peg. |
| 58 `count++` | on a hit | Flare, diamond goes solid, tally ticks, ghost fades. |
| 62 `return count` | 1 per tree | Chip settles with its count; frame folds into the pin. |

- `tries` ticks once per tilt.
- Watch: `startPoint`, `maxSize`, `count`, `size`, `startRotation`, `endRotation`, `rotation`.

### Part 2, phase `return` (line 40)

Same finish beat.

## Pace

Full storyboard on every example, except one cap: **once a run reaches 800 steps, each further tree
gets the three steps used on `mine`** (pin, sweep, count; see below). It touches v1 on
`example-4`, `example-14` to `example-17` and v2 on `example-17`.

| Input | v1 steps | v2 steps |
| --- | --- | --- |
| part 1 examples (1 to 10, except 4) | 108 to 640 | 60 to 310 |
| part 2 examples 11 to 16 | 530 to 1,050 | 110 to 360 |
| `example-4` (both parts) | 850 | 630 |
| `example-17` (7×7, all trees) | 980 | 930 |
| `mine` | 430 | 430 |

The schedule's budget is 60 s per run; chapter starts hold 3.4 s. On `mine` (8 chapters) the 422
other steps get about 78 ms each, well above the 24 ms floor, so both versions play inside the
budget. Extra holds on examples only: the first peg of the first tree, every closed square (0.9 s),
every return. Runs of misses on one line speed up. Under reduced motion it does not autoplay and
every step shows its end pose.

## On the developer's input

The map **is** the input (141 by 141, 1,258 trees), so it never shows cell by cell. Both versions
take the same steps.

- **Map:** fog over 8 by 8 blocks, each tinted by its share of trees in four coarse tones. No tree
  at its own cell.
- **parse:** progress every 10 rows (15 steps); `input` is the redaction glyph block.
- **find trees:** progress in tenths (10 steps); `trees` shows its length, no chips.
- **squares and tilted squares:** every 20th tree (63 trees; `every = 20` on each once per tree
  line, so all lines keep the same trees). Per sampled tree, 3 steps:
  1. the signature line (31, 28, 60, 50): the pin lands on the tree's **block**;
  2. one sweep on the size loop line (33, 30, 63, 53): the frame grows and swings at block scale,
     flashing once per closed square. v1's sweep spills into the void; v2's fan shows its two stops
     as fixed marks, not at their true tilts;
  3. the return line (33, 30, 70, 62): that tree's count.
  Corner, `add` and `point` lines light on the examples only.
- **Hidden** (anything giving a tree's row or column, and every answer): the input, tree chips,
  `startPoint` (block only), `maxSize`, `it`, `size`, `main`, `size - main`, `point2` to `point4`,
  `places`, `startRotation`, `endRotation`, `rotation`, closed square positions, the running sum and
  both returns.
- **Shown:** a sampled tree's own count, and the `tries` tally of all squares tried so far, rounded
  to two figures (v1 part 2 ends near 6.0 M, v2 near 2.2 M). Neither adds up to an answer, since
  only every 20th count is seen.

## Kit

- Parts: Grid2D, Fill, Sprite (tree), Highlight (corner reticle), Path (cord, frame, tapes), Ghost
  (closed frames), Tape (`trees`), Counter (`tries`, tallies), Result, Redact. No recipe fits:
  `Search` brings a frontier and visited cells this code does not have.
- **Kit change 1 (approved):** `phaseOf` keeps a step in the phase showing when that phase covers its
  line. Line 38 (v1) and 35 (v2) open both `find trees` and `return`. Test in `stage.test.ts`, a line
  in `kit.md`.
- **Kit change 2 (proposed):** `StageReplay` takes `script` as one staging script or one per version
  (`{ 1: v1, 2: v2 }`) and uses the one for the run it plays. The two versions open their phases on
  different lines, so one script cannot serve both. Test in `stage.test.ts`, a line in `kit.md`.
- Day only: the frame pivot (corners from angle and side), the void band, the clamped fan, the
  block fog for `mine`.

## Step 1

The replay shows a surveyor's cord square pinned to each tree on the foggy map, growing size by size
and pegging the corners the code checks, then for part 2 swinging round its pin into a diamond; v1
lays out every peg first and swings frames off the map into the void, v2 drives only the pegs it
needs inside a clamped fan. Grid2D with Fill, Sprite, Highlight, Path and Ghost draws it, with a Tape
of tree chips beside it; the motion imitates a cord stretched between pegs, which is on screen as the
pin, the tapes, the pegs and the line between them.

## Approved by the developer

Approved as planned. Kit change 2 approved: StageReplay takes one staging script or one per version ({ 1: v1, 2: v2 }). The 800 step cap is approved: once a run reaches 800 steps, each further tree gets the three steps used on the developer's input.
