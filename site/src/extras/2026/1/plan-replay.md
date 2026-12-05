# Replay plan: 2026 day 1, Dusty Shed

**The idea.** Each version's replay draws **the data structures that version's code builds**, as
real cells with their names and indices, and every statement changes them on screen. The three
versions build different things, so their replays look different. The shed only dresses them:

- a **String** is a paper slip (`"57"`), an **Int** is a stencilled crate (`57`);
- a **map** entry is a floor tag `key → count` with that many crates stacked behind it (kit `Buckets`);
- an **IntArray** is a row of flat cars, index above each car, value on its plate (kit `Tape`);
- **assignment** `a[x] = b` is a **stencil**: the gantry hook carries a stencil cut from the source
  plate (which keeps its number), presses it on the target plate, and the old number puffs off as
  dust. A **swap** is real movement: a spreader bar on the hook lifts both plates and turns a half
  turn, so they pass in two lanes (the back one dimmed) and land swapped.
- the result is the **engine's plate**; its lamp warms on each return line (the finish beat).

**Step rule (all versions).** Every line that changes a value or makes a decision is its own step:
loop headers (`i`, `j`, `number` change there), each assignment, each compare. A line that only
says `break` (v3 `:23`, `:34`, `:81`) has no step; its decision lit on the line before.

**Kit change.** `StageReplay` takes `script: Staging | Record<number, Staging>` and the same for
`pace`. It picks the entry for the version the code panel shows (the traced run it plays), so the
chapter line, the cues and the watch follow the version. `staging.ts` exports
`{ 1: v1, 2: v2, 3: v3 }`. One test (the map picks per version), one line in `kit.md`.

**Traced copies.** `extras/2026/day01/v1/Day01.kt`, `v2/Day01.kt`, `v3/Day01.kt`. `small(input)`
tells an example (at most 200 characters) from the developer's input.

## v1: the pipeline (`Day01.kt`)

`part1` is one expression chain, so its trace lines go just above `:7`, recompute each stage, and
name the chain line they show. The chain is a lazy `Sequence` until `eachCount`, so the real order is
**one line at a time through `:7` to `:10`**, then each later operator over its whole collection.

**Slots.** `source` band on top (the input), `main` fill (one labelled row per stage, stacked),
`track` band at the bottom (the three flat cars and the engine).

### 1. count (part 1, `:7` to `:10`), 4 steps per line, 84 on the example

- `:7` `lineSequence()`: the next line tears off the input as a slip `"57"` into the
  `lineSequence()` row. Watch `it`.
- `:8` `map { it.toInt() }`: that slip turns into a crate `57` in the `map` row. Watch `it.toInt()`.
- `:9` `groupingBy { it }`: the crate gets its key tag (`57`, itself). Watch `it`.
- `:10` `eachCount()`: the hook sets the crate on its tag in the `eachCount()` map; a new key opens a
  new tag at `1`, an old one rolls up. Ends as `57→6, 55→1, 76→4, 78→3, 45→2, 43→5` (map order).
- **Actors:** `input` (source); `lines`, `ints` and `counts` (main), each born from the row above.

### 2. order (part 1, `:11` to `:14`)

- `:11` `.entries` (1 step): each tag flips into an entry card `57=6`, in map order, in a row.
- `:12` `sortedByDescending { it.value }` (6 steps): a new `sorted` row fills **in result order**,
  one card per step, hoisted from `entries` (kit `Rank` carry). The library sort is not traced
  inside, so the replay never pretends to show its compares. Watch `it.value`.
  Result: `57=6, 43=5, 76=4, 78=3, 45=2, 55=1`.
- `:13` `take(3)` (3 steps): each of the first three cards rolls onto a flat car; the rest dim.
- `:14` `map { it.key }` (3 steps): on each car the `=value` half drops off, leaving the key.
  Watch `it.key`. Cars: `57, 43, 76`.
- **Actors:** `ints` and `input` leave at `:11`; `counts` becomes `entries` (moved, not remade);
  `sorted` (main); `top` (track) born from `sorted`.

### 3. return (part 1, `:15`), 2 steps

- Each fold: the engine plate takes `acc` and car `i` couples on: `57 × 43 = 2451`, then
  `× 76 = 186276`. **Finish beat:** the lamp warms, the result holds. Watch `acc`, `i`.

### 4 to 6. part 2 (`:19` to `:27`)

The same steps on part 2's lines; the rows clear and refill (counting rushes, it was just seen).
`:24` `sortedBy` fills ascending: `55=1, 45=2, 78=3, …`; cars `55, 45, 78`; `55 × 45 = 2475`,
`× 78 = 193050`.

## v2: map, then two fixed arrays (`v2/Day01.kt`)

**Slots.** `source` band on top, `floor` fill (the `counts` map), `track` band at the bottom: three
flat cars `0 1 2`, each carrying a `targets` plate over a `targetCounts` plate, both rows labelled;
a cradle above the train holds `key` and `value`; a lamp below marks car `i`.

### 1. count (part 1, `:15` to `:19`)

- `:15` (1 step): an empty `counts` floor appears, its label chalked on. Watch `counts` (`{}`).
- `:16` (21 steps): the next line becomes the crate `number`. Watch `number`.
- `:17` (21 steps): `compute` sets the crate on its tag; `v == null` opens a new tag at `1`,
  otherwise the tag rolls `v → v + 1`. Watch `v`.
- `:19` (1 step): the input dims; `counts` settles as above.

### 2. top 3 (part 1, `:22` to `:34`)

- `:22` (1 step): three flat cars roll in; their `targets` plates read `-1`.
- `:23` (1 step): their `targetCounts` plates flip to `start` (`-1`).
- `:26` (per entry): the entry's tag lights; `key` and `value` are chalked on the cradle.
- `:27` (per pass): the lamp moves to car `i`. Watch `i`.
- `:28` (per pass): `value` and `targetCounts[i]` glow side by side with `>` and `true`/`false`.
  On `false` the lamp goes out (`break`).
- `:30` (when `i > 0`): stencil `targets[i]` onto `targets[i - 1]`.
- `:31`: stencil `targetCounts[i]` onto `targetCounts[i - 1]`.
- `:33`: stencil `key` from the cradle onto `targets[i]`.
- `:34`: stencil `value` onto `targetCounts[i]`.
- Example: 57 rides to car 2; 55 and 76 push in behind it; 78 replaces 55 at car 0; 45 fails at
  car 0; 43 shifts 76 down to car 0. Cars `76 43 57` over `4 5 6`. 66 steps.

### 3. return (part 1, `:39`), 2 steps

- `76 × 43 = 3268`, `× 57 = 186276`; finish beat. Watch `acc`, `i`.

### 4 to 6. part 2

Same lines; the floor and cars rebuild. Plates start at `1000`, the compare is `<`. Cars end
`78 45 55` over `3 2 1`; `78 × 45 = 3510`, `× 55 = 193050`. 76 steps in top 3.

## v3: one long pair of arrays, scan and bubble (`v3/Day01.kt`)

**Slots.** `source` band on top, `main` fill: a long train of `lines` cars (20 on the example),
index above each, a `targets` plate over a `targetCounts` plate, both rows labelled. A lamp below
is the scan cursor `i`; a gold hook mark above is the bubble cursor `j`. On a phone the train folds
onto two rows of 10, whole cars only. `track`: the engine.

### 1. setup (part 1, `:11` to `:14`), 4 steps

- `:11`: the input's line breaks blink once and `lines` reads `20`.
- `:12`: `numbers` appears as the unread slips with a `map` marker (lazy: nothing converts yet).
- `:13`: 20 cars roll in, `targets` plates `-1`. `:14`: `targetCounts` plates `0`.

### 2. counting + ordering (part 1, `:17` to `:32`)

- `:17` (per number): the next slip becomes the crate `number`, held on the hook. Watch `number`.
- `:18` (per pass): the lamp moves to car `i`. Watch `i`.
- `:19`: `targets[i]` glows; watch `target`.
- `:20`: `target == -1`? glows `true`/`false`.
- `:21`: stencil `number` onto `targets[i]`. `:22`: stencil `1` onto `targetCounts[i]`.
- `:25`: `number != target`? On `true` the lamp moves on (`continue`).
- `:26`: `targetCounts[i]` rolls up by one.
- `:27` (per pass): the `j` mark moves to car `j`. Watch `j`.
- `:28`: `targetCounts[j]` glows, watch `current`. `:29`: `targetCounts[j - 1]`, watch `previous`.
- `:30`: `previous >= current`? On `true` the `j` mark goes out (`break`).
- `:31`: the spreader swaps the `targets` plates of cars `j - 1` and `j`.
- `:32`: then the `targetCounts` plates.
- Example: 65 scan passes, 6 new cars, 15 increments, 9 swaps; ends `57 43 76 78 45 55 -1 …` over
  `6 5 4 3 2 1 0 …`. About 400 steps; scan passes rush after the first few of each number.

### 3. return (part 1, `:39` to `:43`)

- `:39` `result = 1`; `:40` the lamp to car `i` (3 steps); `:41` car `i` couples to the engine,
  `result` multiplies (3 steps): `57`, `2451`, `186276`. `:43` finish beat.

### 4 and 5. part 2 setup and counting (`:47` to `:73`)

The same steps on part 2's lines; the train empties and refills, rushing.

### 6. return (part 2, `:75` to `:83`)

- `:75` `result = 1`. `:76` (per pass) the lamp moves along; `:77` `targetCounts[i] > 0`? `true`
  until car 6, the first empty car.
- `:78` the `j` mark steps back over cars 5, 4, 3; `:79` each couples on, `result` multiplies:
  `55`, `2475`, `193050`. `:83` finish beat. Watch `i`, `j`, `result`.

## On the developer's input

Always: lines and codes are raw input, so the input is the kit's redaction column with a cursor, and
`it`, `number`, `key`, `target`, every `targets` plate, every key and every result are never recorded
(drawn with `Redact`). Counts are shown: without the keys they give no answer. Each step records only
small values: counts as a list of numbers, never whole long arrays. The trace file stays under about
2,000 steps and well under 1 MB.

| Version | What changes on screen | What is sampled | Steps |
| --- | --- | --- | --- |
| v1 | The 500 map entries become a pixel strip of bins in map order, brightness = count. `sorted` is a second strip filling in result order. | `:7` to `:10` one line in 50 (each of its 4 steps); `:12` one card in 25; `:13`, `:14`, `:15` in full. | about 380 |
| v2 | `counts` is the same pixel strip; the three cars keep their cells, `targets` redacted. | `:16`, `:17` one in 40. Top 3: the entries that change a car (8 in part 1, 9 in part 2) every statement; the other entries `:26` to `:28` one in 50. | about 580 |
| v3 | The train of about 2,000 cars is two pixel strips; `targets` shows only filled or empty, `targetCounts` by brightness. | See below. | about 1,000 |

**v3 and its 98,000 swaps.** Stored per swap it would be 200,000 steps. Instead:

- The first 4 numbers run every statement, so the scan reads as it does on the example.
- Then one number in 50 (part 1) or 100 (part 2) is shown, about 60 numbers, each in about 15 steps:
  - `:17`, then **one `:18` step** whose lamp sweeps from car 0 to the stop (watch `i` shows where
    it stopped), then `:19`, `:20`, `:25` at that car;
  - a new car (`:21`, `:22`) or an increment (`:26`);
  - the bubble: the **first swap every statement** (`:27` to `:32`), then **one `:31` and one `:32`
    step for the rest of the run**: the plate glides left past the run while each car in it shifts
    right by one (kit `Tape` run slide), then the stopping `:30` compare.
- `targetCounts` stays sorted descending, so each step records it as a count of cars per value
  (`7: a, 6: b, …`), a few numbers, not 2,000.
- `:76`, `:77` (part 2, about 500 passes) one in 25.

## Pace

The kit paces every version by rounds (`pace` in `staging.ts`): each crate, sort pass, take, map,
car `i` that v2 offers an entry to, v3 code (its scan and bubble) and v3 part 2 car check is a round.
The rounds that run a line for the first time play in full, the rest skim in one ramp per loop that
eases out on its last round, and the kit cuts whole middle rounds behind a crossfade to keep each run
under 60 s. Held: the chapter starts, each part's finish beat (it carries v1 and v2's third pick) and
v3's picks. A crane carry keeps a least time (`move`), so the trolley stays under about 3 px a ms.

## What the replay shows

The replay shows each version's own data structures being built statement by statement: v1's
collections flowing through the pipeline into a map, a sorted list and three flat cars; v2's map
and two three slot arrays filled by stencils that shift values down a car; v3's long pair of arrays
filled by a scanning lamp and kept in order by swaps that bubble each count forward.

It uses `Buckets` for the maps, `Tape` (with its hoist carry and run slide) for every array and
list, `Rank` for v1's sort, `PixelCanvas` for the developer's input, `Redact`, and `Counter` and
`Result` for plates and the engine. The motion copies a gantry crane in the shed re-stencilling and
swapping plates on a train of flat cars, so the hook, its rail and the cars are always on screen.
