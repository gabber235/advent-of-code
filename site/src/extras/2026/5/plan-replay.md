# Replay plan: 2026 day 5, Rhythmic Factory

**The picture:** the break room microwave. The input types in and each `[...]` comes off it as a
**button** on the microwave's keypad. In part 1 every value on the counter goes through the
microwave's **screen** once per button: the button is pressed, the screen does its trick (a digit
typed on the right, a roll up for `*`, a roll down for `/`, a digit flipping for `->`, a scramble for
`oct`, the last digit wiped for `bksp`) and the result drops into the next row of values. In part 2
the values ride a **conveyor belt** (`checking`) into the microwave one at a time, and every new
number lights its cell on a **10,000 cell map of the screen** (rows `00` to `99` are the first two
digits, columns the last two). A press that would need a fifth digit spills past the screen's edge in
red and snaps back: the screen ignores it.

**Traced:** the one version, `2026/days/day05/Day05.kt`, copied to `extras/2026/day05/v1/Day05.kt`.

**Inputs:** `example-1` (the one example file; it runs both parts) and `mine`.

| Run | Loop size | Steps (about) |
| --- | --- | --- |
| example-1 part 1 | 6 buttons, 54 presses over 3 rounds, 22 values found | 100 |
| example-1 part 2 | 8,040 values checked, 48,240 presses, 16 BFS levels | 130 |
| mine part 1 | 225 presses over 3 rounds | 60 |
| mine part 2 | thousands of values checked, 13 BFS levels | 90 |

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `side` | column on the right (stays a column on a phone, as day 2) | `sets` in part 1, `oven` in part 2 |
| `tray` | band at the bottom | `found` in part 1, `belt` in part 2 |
| `main` | the rest | `oven` in part 1, `map` in part 2 |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the input text, typed (`TypedInput`) | | each parse | when the part's loop starts |
| `oven` | the microwave: screen (4 digit cells), door window with a turntable, keypad of `operations` | `input` | part 1 parse | never; moves `main` to `side` when part 2's loop starts |
| `sets` | two chip grids titled `values` and `newValues` | `oven` | part 1 loop | part 2's first step |
| `found` | `foundValues` as chips in ascending order | `sets` | part 1 loop | part 2's first step |
| `belt` | `checking`, a `Tape` dressed as a conveyor, front at the oven | `oven` | part 2 loop | part 2 return |
| `map` | `foundValues` as the 100 by 100 screen map (`Search` recipe) | `belt` | part 2 loop | never |
| `result` | `Finish` | `found` (part 1), `map` (part 2) | each return | next part's first step |

Colours, one job each: `warm` the button being pressed and the value on the screen; `ice` a value
that is new to its set; `dim` a value that was already there; `red` only the overflow spill; `mid`
cells on the map that are found and checked, the frontier glowing `ice` as it spreads.

## Part 1, phase `parse` (line 89)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 89 `Ops.parseOrThrow(input)` | 1 per button | The next `[...]` in `input` lights, lifts out and lands on the keypad as a key with its label (`9`, `*9`, `/2`, `1->9`, `oct`, `bksp`). |

Watch: `operations` (a count).

## Part 1, phase `press` (lines 91 to 103)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 91 `foundValues = mutableSetOf()` | 1 | The empty `found` tray slides in at the bottom. |
| 92 `values = setOf(0)` | 1 | A single `0` chip drops into the `values` grid; the screen shows `0`. |
| 93 `for (step in 1..3)` | 1 per round | The round counter on the oven clicks to `step`. |
| 94 `newValues = mutableSetOf()` | 1 per round | An empty `newValues` grid opens below `values`. |
| 95 `for (operation in operations)` | 1 per button | The key is pressed: it dips, beeps (a short glow) and stays lit. |
| 96 `for (value in values)` | 1 per value | The chip in `values` lifts and flies (`carryAt`) onto the screen. |
| 97 `operation.apply(value)` | 1 per value | The screen does the key's trick, from `value` to `newValue`; the turntable turns a little. |
| 98 `newValues += newValue` | 1 per value | The result drops into `newValues`: a new number as an `ice` chip; one already there lands on its twin, which pulses once (the set does not grow). |
| 99 `foundValues += newValue` | 1 per value | A copy drops into `found`, struck into its sorted place; a twin pulses instead. |
| 103 `values = newValues` | 1 per round | The old `values` chips switch off (`shutOff`); the `newValues` grid slides up and is retitled `values`. |

- Detail by familiarity, in the trace: rounds 1 and 2 (18 presses) item by item; round 3 plays its
  first key item by item (6 presses), then one sweep step per key on line 95: every value flies through
  the screen in a quick wave (`wave`) and the results land, new ones `ice`, twins pulsing.
- Watch: `step`, `operation`, `value`, `newValue`, `foundValues.size` (folds first).

## Part 1, phase `return` (line 106)

- **Finish beat:** the `found` chips lift left to right and fly into `result`, which rolls up to the
  sum (4268 on the example), flares and holds. Watch: `foundValues.sum()`.

## Part 2, phase `parse` (line 110)

- One step: `input` types in again and the keypad's keys relight left to right (the same buttons,
  parsed again). `sets`, `found` and `result` leave first. Watch: `operations`.

## Part 2, phase `check` (lines 112 to 120)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 112 `foundValues = mutableSetOf(0)` | 1 | `input` leaves; the oven slides to the side; the dark map opens in `main` with cell `0000` lit. |
| 113 `checking = ArrayDeque(foundValues)` | 1 | The belt rolls in along the bottom carrying one `0`. |
| 114 `while (checking.isNotEmpty())` | 1 per pass | The belt advances one slot; the front chip reaches the oven door. |
| 115 `checking.removeFirst()` | 1 per pass | The front chip lifts off the belt onto the screen; its map cell gets the cursor. |
| 116 `for (operation in operations)` | 1 per key | The key is pressed, as in part 1. |
| 117 `operation.apply(value)` | 1 per key | The screen does the key's trick. |
| 118 `if (newValue.digitCount() > 4) continue` | 1 per key | Fits: the digits settle. Too long: the fifth digit spills past the screen's left edge in `red`, the screen blinks once and snaps back to `value`. |
| 119 `if (foundValues.add(newValue))` | 1 per fitting key | New: its map cell strikes `ice`, too bright, and settles. Known: its cell pulses once and stays. |
| 120 `checking += newValue` | 1 per new value | The new chip drops onto the end of the belt. |

- Detail by familiarity, in the trace: the first two values (`0`, then `9`) and the first value that
  overflows play line by line. The rest of BFS levels 2 and 3 (about 20 values) play one step per value
  on line 115: the chip rides into the oven, the keys fire as a quick fan, new cells light and their
  chips drop onto the belt, overflows blink. From level 4 on, one step per chunk of at most 250 values
  checked, on line 114: the map's frontier spreads by that chunk (`Frontier` by BFS level, recorded by
  a `// trace` helper), the belt scrolls by the count, and overflow and known counts tick. About 35
  chunks on the example; each is a `round`.
- Watch: `value`, `operation`, `newValue`, `checking.size`, `foundValues.size` (the last two fold
  first).

## Part 2, phase `return` (line 125)

- **Finish beat:** a scan beam sweeps the map row by row, and `result` rolls up the running sum as it
  passes (35332647 on the example), flares and holds. Watch: `foundValues.sum()`.

## On the developer's input

The keys are the raw input, and any value shown next to a key tells what the key does, so neither
appears.

- **Keys:** the keypad shows the right number of blank keys with redacted faces; `operation` is
  redacted in the watch. `input` shows only the `TypedInput` secret snippet.
- **Values:** every chip, the screen's digits, `value` and `newValue` are redaction. The screen still
  lights as many digit cells as the value has, so the overflow beat plays (it shows which branch ran).
- **Part 1:** round 1 item by item (27 steps), rounds 2 and 3 one sweep step per key. The chip grids
  and `found` show redacted chips, so their sizes (4, 20, 98 values) are visible; these do not give the
  sum. `result` is redacted.
- **Part 2:** the exact map would give the answer (its lit cells sum to it), so the map becomes 10 by
  10 blocks of 100 numbers each, shaded by the share found in quarter steps (`Heat`), and
  `foundValues.size` shows as a percent of 10,000. The detail rounds play with redacted values; chunks
  record only block shares and the share checked. `result` is redacted.
- The traced copy decides detail with `// trace` helpers (an example is a short input, as day 2's
  `small(input)`), not with `every`, so a detail round is never cut into fragments.

## Kit parts

- `TypedInput`, `Finish`, `Tag`, `ActorTitle`, `Redact`, `WatchValue`.
- `Search` recipe on `Grid2D` for the map (`Frontier` by layer, `Cursor` for `value`); `Heat` for the
  block map on `mine`.
- `Tape` (`keyOf`, `follow`) for the belt: `removeFirst` drops the front cell out, `+=` punches a new
  one in at the end.
- `Counter` for the screen's rolling digits; `carryAt` for chips flying between `sets` and the screen;
  `wave`, `shutOff`, `glowLevel` and the glow helpers; `rounds` (`roundMarks`) for the pace hints.
- Day folder only: the microwave sprite (screen, door, turntable, keypad), the six screen tricks, the
  chip grids (as day 2's `Chips.svelte`), the belt's dressing.

## Open choices

1. **The map on `mine`.** Recommended: 10 by 10 blocks in quarter steps, so part 2 on `mine` still
   shows the search spreading over the screen's numbers without letting a reader sum them. Stricter:
   no map at all on `mine`, only a `Progress` share found and the belt.
2. **Part 1 rows.** Recommended: two grids, `values` and `newValues`, as the code holds them, with the
   lower one sliding up each round. Alternative: keep all three rounds on stage as a tree of rows
   branching from `0` (the story's "numbers branching out"), which is closer to the story but shows
   rows the code no longer holds.

No new kit part or tool is needed.

## The two sentences

The replay shows the Elves' microwave at work: every value goes onto the screen and through each
button's trick, three rounds of presses in part 1, and in part 2 a conveyor of numbers feeding the
microwave until every number its four digit screen can show has lit up on a map of the screen.
It draws on `Search` (the map, its frontier spreading by press count) and `Tape` (the belt), with
`Counter` digits on the screen, and its motion imitates a microwave keypad: a key dipping with a beep,
digits typing, rolling and flipping on the display, a press that overflows blinking back, and a
conveyor belt carrying the next number to the door.

## Developer decisions

1. The map on mine: 10 by 10 blocks shaded in quarter steps (Heat). 2. Part 1 rows: two chip grids, values and newValues, as the code holds them.
