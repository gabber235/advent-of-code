# Replay plan: 2026 day 4, Perilous Pier

**The picture:** the port's old printer learns a barcode. The barcode is fed in as **fanfold paper**,
creased every `size` bars, so the folds stack into rows and every column of bars sits under one
**ink cartridge** of the pattern. The carriage walks each fold bar by bar: a scoured grey bar is
hopped over, an empty cartridge fills with the bar's ink, a full one either clicks (same colour) or
**jams** (different colour). A jam drains the cartridges and the paper refolds one bar wider. When the
carriage reaches the end, a blade snips the strip and the pattern length is stamped on the container.

**Traced:** the one version, `2026/days/day04/Day04.kt`, copied to `extras/2026/day04/v1/Day04.kt`.

**Inputs:** `example-1` to `example-7` are part 1's file (six one-line barcodes, then all six together
as one yard); `example-8` is part 2's file (14 short lines, 70 bars joined). Plus `mine`. Each example
runs one part only; the other part's chapters stay dark.

| Input | Steps (about) |
| --- | --- |
| example-1 to 6 | 15 to 140 each |
| example-7 | 430 |
| example-8 | 1,150 (16 refolds over 70 bars; familiarity pacing makes the late sizes quick) |
| mine | 1,000 to 1,500 (sampled, below) |

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `quay` | band at the bottom | `yard` (part 1) |
| `main` | the rest | `printer` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the input text, one row per line, the current line lit | | first step of each part | part 1: stays (it feeds every barcode); part 2: when `measure` starts |
| `yard` | a row of containers, one per line, each with its barcode in miniature | `input` | `barcodes` | part 2's first step |
| `printer` | the cartridge row (pattern), the fold stack (the barcode), the carriage (cursor), the blade | `input` | first step of a part | never; on `mine` it stays from part 1 into part 2 |
| `result` | the returned number | `yard` tags (part 1), the printer's tag (part 2) | `return` | next part's first step |

The six inks are day 2's (copy its `colors.ts`), so the rainbow matches the year. RED is a bar colour
here, so a jam reads by **shape**: a jagged spark and the paper buckling, not a red flash.

## Part 1, phase `barcodes` (lines 48, 26 to 41, 49)

`lineSequence()` is lazy, so the code reads one container's barcode, measures it, adds it, and only
then reads the next. The storyboard follows that order; one phase covers the loop.

| Line | Step | What the developer sees |
| --- | --- | --- |
| 48 `.map { line -> Barcode(...) }` | 1 per barcode | The next line in `input` lights; a container rolls up on the quay, empty. |
| 48 `line.map { it.toColor() }` | 1 per character | The character lifts out of `input` and lands as a bar on the container: a letter becomes its ink, `?` a scoured grey bar with static. |
| 26 `for (size in 1 .. colors.size)` | 1 per size | The barcode feeds into the printer and creases into folds `size` wide; on a later size the paper lifts and re-creases one wider, each bar gliding to its new place along the strip (a wave from the first bar). |
| 27 `val pattern = Array(size) { null }` | 1 per size | A row of `size` empty cartridges clicks into the carriage track above the folds. |
| 28 `colors.chunked(size).forEach { slice ->` | 1 per fold | Line feed: the carriage steps down to the next fold; that fold lights. When it passes the bottom of the stage, the stack scrolls up. |
| 29 `slice.withIndex().forEach { (index, color) ->` | 1 per bar | The carriage moves over bar `index`. |
| 30 `if (color == null) return@slice` | 1 per bar | Grey bar: the carriage hops over it (a small arc). Coloured bar: it holds still and the bar brightens. |
| 31 `val patternColor = pattern[index]` | 1 per coloured bar | The cartridge above the column lights; a thin guide runs from its bottom edge to the bar's top edge. |
| 32 `if (patternColor == null)` | 1 per coloured bar | An empty cartridge shows a hollow outline; a full one shows its ink. |
| 33 `pattern[index] = color` (with 34) | on empty | Ink rises from the bar up the guide; the cartridge fills, glowing in that ink and settling. |
| 36 `if (patternColor != color)` | on full | Same: the bar clicks down and glows in its ink. Different: the bar and cartridge both flare. |
| 37 `continue@loop` | on a jam | Anticipation crunch, spark, the paper buckles; the cartridges drain (fade, not pop). The next step is 26. |
| 41 `return size` | 1 per barcode | The carriage runs off the last fold; the blade snips the strip; the cartridge row lifts as a stamped tag `size` and drops onto the container. Holds. |
| 49 `.sumOf { it.minPatternLength() }` | 1 per barcode | The tag clicks onto the container; the printer clears for the next barcode. |

- Edge cases the examples show: `???` and `??b?????` return 1 with nothing to compare; `?rv` jams once.
- Watch: `size`, `index`, `color`, `patternColor`, `sumOf` (the running sum, recorded by a trace
  helper since the code holds no variable for it).

## Part 1, phase `return` (line 47)

- **Finish beat:** the tags lift off the containers left to right (`wave`), arc up and land in
  `result`, which rolls up to the sum and holds. Watch: `sumOf`.

## Part 2, phase `join` (line 53, `input.filter { it != '\n' }.map { it.toColor() }`)

- Per newline (13 on `example-8`): the break between two lines of `input` drops out as a small mark
  that falls away, and the next line slides up to the end of the one before: the lines become one
  ribbon.
- Per character (70): the character becomes a bar on the ribbon, as in part 1.
- `printer` is born from `input`; on `mine` it is already on stage and only reloads.
- Watch: `it`, `it.toColor()`.

## Part 2, phase `measure` (lines 26 to 41)

As part 1's measuring rows (26 to 37, 41). On entering, `input` folds up and leaves; the fold stack
gets the room. At 41 the blade snips and the tag rises toward `source`.

- Watch: `size`, `index`, `color`, `patternColor`.

## Part 2, phase `return` (line 53, `.minPatternLength()`)

- **Finish beat:** the tag lands in `result`, the folds settle, it holds. Watch: `minPatternLength()`.

## On the developer's input

No bar colour, input line or answer appears; each is the raw input or gives an answer away.

- **Part 1:** `input` shows its rows as redaction, with a `Progress` share of barcodes read (a step on
  line 49 every 100 barcodes, recording only the share). Every 400th barcode (about 10) plays in full
  detail: bars drawn in one neutral ice tone, gaps grey, filled cartridges as shimmering redaction;
  the carriage, hops, fills, clicks and jams play as on the examples. Its tag shows its `size` (10
  sampled lengths do not give the sum). `sumOf` and `result` are redacted.
- **Part 2:** the strip is too long for folds. `join` records the share joined (10 steps).
  `printer` switches to a **reel**: the ribbon is one long bar marked 0 to 100%, the cartridge row a
  fixed band with `size` redacted. A step is recorded only when an attempt's jam reaches a new whole
  percent of the ribbon, so the number of steps says nothing about `size`: the carriage runs from the
  start to that share, sparks, and the reel rewinds. At 41 it runs to 100% and the blade snips;
  `result` is redacted.
- The traced copy decides detail per barcode with `// trace` helpers (an example is short, as day 2's
  `small(input)`), not with `every`, so a sampled barcode is never cut into fragments.

## Kit parts

- `Tape` for the cartridges and the yard; **new in the kit:** `Tape` gains `wrap: n`, folding a tape
  into rows `n` wide with each cell gliding to its new place when `n` changes (any day that reshapes a
  list into rows can use it). The fold stack is a wrapped `Tape` with a `cursor` for the carriage.
- `Progress`, `Counter`, `Result`, `Redact`; `glow`, `arc` and `wave` for the ink, hops and tags.
- Day folder only: the cartridge, the blade, the container sprite, the reel view for `mine`.

## Open choices

1. **Fold or slide.** Recommended: fanfold rows, so a jam is a cartridge and a bar in one column,
   seen at once. The story's alternative is one straight strip with the pattern sliding along it
   (kit `Window` recipe): closer to the story, but on a phone 70 bars are 5 px wide and a column
   match is far less visible.
2. **Gaps on `mine`.** Recommended: show which bars are gaps on the ~10 sampled barcodes (the house
   rules allow showing which branch ran; colours stay hidden). Stricter: hide gaps too, so a sampled
   barcode shows only the carriage, fills and jams on uniform bars.

## Departures from the plan

- **No `Tape` `wrap` in the kit.** The fold stack, the refold glide and the cartridges are drawn by
  hand in the day folder (`Printer.svelte`, `deck.ts`) instead. The developer accepted the folds drawn
  this way at review; the kit's `Tape` is unchanged.
- **Part 2's return opens on `return size` (41)**, not on 53: the join runs on line 53 too, and a
  phase opens on the first step of its line. The chapter holds through `.minPatternLength()`.
- **Pace.** The replay runs on the kit's round pacing: `staging.ts` exports `pace` with familiarity
  keyed by line and event, each move's length (`move`), and a `round` per size try (in part 1 within
  its barcode; on the developer's part 2 per attempt's jam). Every input plays in 60 s or less with
  no round cut.
- **Detail by familiarity, in the trace.** A one line example (examples 1 to 6) plays every new size
  bar by bar, up to five. Every other input plays only its first try bar by bar (the first barcode's
  size 1); every later try records one sweep step per fold on line 28 (the carriage returns and walks
  the fold, the cartridges it passes fill, a clash on its last bar leads into the jam), and only for a
  fold that fills a cartridge or jams, plus the try's last fold before the snip. So the trace is coarse
  enough that the kit cuts nothing on any input, and every try still moves something. On the
  developer's input three barcodes play in detail (one per third, of 4, 5 and 6 bars, each with a gap
  and two inks or more, so each one refolds), not every 400th, and part 1's reading shows as one share
  at the end instead of a step per 100 lines.
- **Pace hints.** Only the bar by bar try plays at its own pace (`show`); the swept tries skim in one
  ramp per chapter. A run aims at 58 s (`budget`, inside the kit's 60 s limit).
- **Colours.** Violet ink is `--violet-a`; the hidden ink on the developer's input is ice (`--cool-b`,
  as this plan says). Each part 1 container has its own tone (deep, orchid, mid in turn) on its roof
  and its size tag, so equal tags flying into the sum are told apart. The jam's hottest point is a
  few pixels of `--spark`; its rays stay warm.
- **Refold.** The old folds lift taut and flatten row by row, then the new folds drop open row by
  row, instead of every bar gliding to its new cell (the glides crossed and covered each other).

## The two sentences

The replay shows the printer learning each barcode: the strip folds into rows the pattern's width,
the carriage fills an ink cartridge per column, and every clash jams the paper and refolds it one bar
wider until the whole strip agrees with the cartridges.
It draws on `Tape` (wrapped into folds, and the cartridge row) with `Progress`, `Counter` and
`Result`, and its motion imitates a dot matrix printer on fanfold paper: carriage steps, line feeds,
ink rising into cartridges, a paper jam, and a blade snipping the strip.
