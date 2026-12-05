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

## Colour

Each tone has one job, so things that happen side by side never blur (fix round 5):

| Tone | Job |
| --- | --- |
| `ice` | the frame at work and the `tries` tally that counts its poses; hollow pegs not yet driven |
| `mid` (teal) | a skimmed sweep's frame, thinner, apart from a sweep played square by square in `ice` |
| `warm`, `hot` | the light of the moment: a peg that holds, a closing frame, a lit chip, the result |
| `rose` | a peg that drops (a miss), apart from the orange of one that holds |
| `violet` | closed squares once they have flashed, and every count of them: a chip's count, the `×n` badge, the counts flying into the sum, the developer's per square spark |
| `deep` | on the developer's map, the blocks the sampled trees sit in, apart from the green tint of how many trees a block holds |
| `spark` | the white core of a tree's flare, a few pixels |

## Pace

Every run, `example-16` included, lands at about 30 to 60 s (fix round 5). It still shows how the code
works, just not for every tree:

- **Statements as traced.** The traces are unchanged: once a run has taken 200 steps and its part has
  closed a square statement by statement, the tree at work sweeps the squares it has left in one step,
  and every later tree takes three steps (pin, sweep, count). Every storyboard line still lights at
  least once on every example run (`traces.test.ts`).
- **Speed ramps.** Each long repetitive stretch is a speed ramp (the kit's opt in `ramp`): the parse
  letter by letter, the trees lifting out of the map, the statements of a part's first trees, and the
  run of trees from the part's first sweep on. A ramp starts at its first step's pace, eases down over
  five steps to its floor, flies its middle and eases back up over its last five steps. A line that
  runs for the first time inside a ramp still plays slowly. A short run has few steps to fly through,
  so its floor is higher (`rampFloor`: 18 s over its step count, between 55 and 300 ms) and it still
  lasts about 30 s.
- **A few sweeps in full.** Per part at most two sweeps play square by square (`featured`): the ones
  closing the most squares among those of at most 22 turns, more tries breaking a tie, so misses
  show too. Each square gets a turn of 120 to 200 ms, a closed one 2.4 turns, and the sweep ends
  within about 4 s. A featured sweep holds, so it ends the ramp around it: the run slows into it and
  speeds up after. Every other sweep skims inside its ramp: the frame dissolves into its last square
  and the squares it closed light together.
- Chapter starts still hold 2.4 s. Ordinary steps start at 520 ms (a line's first run 1.3 times
  that). A budget of 56 s squeezes ordinary steps on the longest runs, never under 40 ms.

`pace.test.ts` checks every run and prints this table with `PACE_REPORT=1` (fastest: the fastest
ordinary step, the middle of a ramp):

| Run | Steps | Total | Fastest | Featured sweeps |
| --- | --- | --- | --- | --- |
| `example-1` v1 / v2 (both parts) | 280 / 169 | 56.8 / 55.6 s | 40 / 107 ms | 2 (6.8 s) / none |
| `example-2` v1 / v2 | 108 / 60 | 35.2 / 31.1 s | 167 / 300 ms | none |
| `example-3` v1 / v2 | 125 / 65 | 35.8 / 31.4 s | 144 / 277 ms | none |
| `example-4` v1 / v2 (both parts) | 403 / 299 | 58.6 / 56.3 s | 40 / 40 ms | 4 (7.7 s) / 2 (4.3 s) |
| `example-5` v1 / v2 | 182 / 86 | 37.8 / 33.6 s | 99 / 209 ms | none |
| `example-6` v1 / v2 | 162 / 84 | 37.3 / 33.4 s | 111 / 214 ms | none |
| `example-7` v1 / v2 | 214 / 134 | 40.5 / 35.4 s | 84 / 134 ms | 2 (1.4 s) / none |
| `example-8` v1 / v2 | 220 / 122 | 39.3 / 35.1 s | 82 / 148 ms | 2 (0.7 s) / none |
| `example-9` v1 / v2 | 208 / 110 | 38.7 / 34.9 s | 87 / 164 ms | 2 (0.5 s) / none |
| `example-10` v1 / v2 | 266 / 243 | 43.5 / 39.0 s | 68 / 74 ms | 2 (3.7 s) / 2 (2.1 s) |
| `example-11` v1 / v2 | 220 / 115 | 50.5 / 37.1 s | 82 / 157 ms | 2 (5.7 s) / none |
| `example-12` v1 / v2 | 220 / 117 | 49.5 / 37.1 s | 82 / 154 ms | 2 (4.8 s) / none |
| `example-13` v1 / v2 | 281 / 169 | 51.0 / 38.4 s | 64 / 107 ms | 2 (5.9 s) / none |
| `example-14` v1 / v2 | 228 / 223 | 54.0 / 46.1 s | 79 / 81 ms | 2 (6.4 s) / 2 (3.8 s) |
| `example-15` v1 / v2 | 230 / 224 | 53.9 / 44.6 s | 78 / 80 ms | 2 (6.4 s) / 1 (2.6 s) |
| `example-16` v1 / v2 (7×7, every cell a tree) | 351 / 344 | 54.7 / 50.3 s | 55 / 55 ms | 2 (7.6 s) / 2 (7.6 s) |
| `mine` v1 / v2 | 58 / 58 | 56.0 / 56.0 s | 282 ms | 2 per part at 3.2 s, the rest 1.1 s |

On the developer's input the five sampled trees per part keep their three steps; the two sweeps per
part that close the most squares play at block scale for 3.2 s, the others for 1.1 s with one spark.

Under reduced motion it does not autoplay and every step shows its end pose.

## On the developer's input

The map **is** the input, far bigger than any example, so it never shows cell by cell. Both versions
take the same steps.

- **Map:** fog over 8 by 8 blocks, each tinted by its share of trees in four coarse tones. No tree
  at its own cell.
- **parse:** progress every 20 rows; `input` is the redaction glyph block.
- **find trees:** progress in a few steps; `trees` shows its length, no chips.
- **squares and tilted squares:** five trees per part, spread evenly over the tree list (the same
  trees on every line). Per sampled tree, 3 steps:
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
- **Shown:** a sampled tree's own count, and `tries` as a whole percent of the part's squares tried
  so far, counted block by block (the same for every cell of a block). Neither adds up to an answer,
  since only five counts are seen.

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
- **Kit changes in fix round 6:** `Path` takes `head={false}` (the map's edge draws in without the
  beam's white head); the stage passes each renderer its move's length (`view.ms`), so a letter or
  chip whose flight would last a frame or two lands in place; `Grid2D` takes `fade="cells"` (zoomed
  in on the developer's block map, the window's edge dims whole blocks, each flat); a `Counter` wheel
  gained above its digits fades in as it turns past zero. The finish lights at most an even sample of
  twelve closed squares, one after another.

## Step 1

The replay shows a surveyor's cord square pinned to each tree on the foggy map, growing size by size
and pegging the corners the code checks, then for part 2 swinging round its pin into a diamond; v1
lays out every peg first and swings frames off the map into the void, v2 drives only the pegs it
needs inside a clamped fan. Grid2D with Fill, Sprite, Highlight, Path and Ghost draws it, with a Tape
of tree chips beside it; the motion imitates a cord stretched between pegs, which is on screen as the
pin, the tapes, the pegs and the line between them.

## Approved by the developer

Approved as planned. Kit change 2 approved: StageReplay takes one staging script or one per version ({ 1: v1, 2: v2 }). The 800 step cap is approved: once a run reaches 800 steps, each further tree gets the three steps used on the developer's input.
