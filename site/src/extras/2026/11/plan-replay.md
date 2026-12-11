# Replay plan: 2026 day 11, Sprawling Warehouse

**The picture:** the warehouse hall as one endless number line. Bay labels run along it, a lamp
lights the stretch where the work happens, and both ends fade into the dark. Each line of the backup
printout stands on the line as a fixture: a **gate post** at its threshold, its working side tinted,
and either a **slide arrow** (`acc + v`) or a **mirror** at `v / 2` (`v - acc`). In part 1 the
accumulator is a single needle. It starts on pi's item number, 2026, slides along or swings over the
mirror the way a reading flips in a glass, and stops at a gate that stays shut. In part 2 the hall
opens out to a hundred quadrillion shelves on each side. The whole band of shelf numbers marches
through the same fixtures: gates cut it, pieces slide or swing over, and the pieces that land on top
of each other add up into a **skyline** of stacks. At the end a needle drops on 2026 and the stack it
hits lights up.

**Traced:** the one version, `2026/days/day11/Day11.kt` as of commit 2b1eef4d, copied to
`extras/2026/day11/v1/Day11.kt`. The line numbers below are that file's.

**Inputs:** `example-1` (`example.txt`, 12 instructions, 8 of them gated) plays both parts. `mine`
has 169 instructions, 85 of them gated. In part 2 it grows to at most 114 segments, which comes to
11,560 segment applies in all (counted with a scratch model).

| Run | Work | Steps (about) |
| --- | --- | --- |
| example-1 part 1 | 12 lines parsed, 12 passes | 50 |
| example-1 part 2 | 12 passes, 1 to 8 segments, 69 pieces, about 75 sweep points | 600, item by item |
| mine part 1 | 169 lines (parse sampled), 169 passes | 470 |
| mine part 2 | 169 passes, one beat for the apply and one for the flatten | 360 |

On `mine`, parsing is traced every 20 lines. Everything else is traced in full. Every run stays
under 2,000 steps and 1 MB.

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `side` | column on the right (a 3 row band on top on a phone) | `program` |
| `main` | the rest | `hall` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | `TypedInput`, the instruction lines | | each parse (155, 164) | the first fold step (157, 169) |
| `program` | the backup printout: one row per instruction, each with its icon (slide or mirror, gate `<`/`>` or none) and its text. A pointer marks `instruction`, and the list follows it (tape `follow`). | `input` | part 1 parse | never; part 2's parse re-stamps the rows in place |
| `hall` | the number line with its bay labels, the fixtures of the current `instruction`, the needle (part 1), and the skyline, the pieces in flight and the change rail (part 2) | `program` (the current row's fixtures drop from it onto the line) | part 1's first 157 | never |
| `result` | `Finish` | `hall` | each return (157 after the fold, 174) | next part's first step |

**The hall's axis** is linear inside a focus window, the lamp's pool (80% of the width), with log
tails out to the domain's ends (10% each side). In part 1 the window holds still, fitted to the
run's needle positions, gates and mirrors. In part 2 the window glides like a camera to frame the
current fixture and the deep stacks (count of 2 or more). It keeps still while they sit in its middle
60%, and re-frames when they leave that middle or shrink to under a quarter of it. On the example the
window narrows from about 0 to 4,800 down to the dozen shelves round 2,380, then follows the last
slide to 2,026. Moves animate in value space and are drawn through the axis, so a piece can cross
from a tail into the lamp's pool:
- **slide:** `v` grows to `v + value`;
- **flip:** `v` becomes `m + (v - m)·cos(πt)` with `m = value / 2`. A piece narrows to nothing at the
  mirror and opens out reversed on the other side, lifting slightly on an arc as it turns over.

Colours, one job each:
- `dim`: the axis, the tails and passive pieces;
- `cool`: skyline blocks;
- `mid`: gate posts;
- `ice`: the mirror and a piece in motion;
- `warm`: the value the code holds now (the part 1 needle, the part 2 sweep cursor and `count`);
- `hot`: pi's item number, 2026 (part 1's start mark, part 2's needle);
- `violet`: the `+count` and `-count` ticks on the change rail;
- `spark`: the flare at a cut.

## Part 1, phase `parse` (line 155)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 155 `.map { Parse.parseOrThrow(it) }` | 1 per line | `input` types in. Each line lifts off and lands in `program` as a row: the words fold into its icon (slide or mirror, gate or none) and the numbers drop in beside it. |

Watch: `it`, `instructions` (rows so far).

## Part 1, phase `fold` (lines 157, 64, 65, 91, 92)

The hall enters. Its bay labels are drawn in by the beam, and a `hot` mark stands at 2026, where the
needle starts (`acc` = 2026). Each pass is one round:

| Line | Step | What the developer sees |
| --- | --- | --- |
| 157 `instructions.fold(2026) { acc, instruction -> instruction.apply(acc) }` | 1 per pass | The pointer moves to the next row. That row's fixtures drop onto the line: the gate post and its tinted side, then the slide arrow or the mirror. The last row's fixtures switch off. |
| 64 / 91 `if (!condition.check(acc)) return acc` | 1 per pass | The needle meets the gate. Open, the post swings aside. Shut, the needle bumps it and stays put, and the pass ends here. With no gate, the step just lights the line and the needle stays still. |
| 65 `return acc + value` | 1 per open `Increment` | The needle slides along the arrow, and its odometer tag rolls to the new `acc`. |
| 92 `return value - acc` | 1 per open `Subtract` | The needle swings over the mirror and lands on the far side, as far from `value / 2` as it started. |

- Example: 2026, -488, 25, 3912, 861, 3904, then 3545. Three gates stay shut.
- Watch: `instruction` (in puzzle notation), `acc`, `condition.check(acc)`.
- Pace: `round` per pass. Hold the first cut-free slide, the first flip and the first shut gate.

## Part 1, phase `return` (line 157)

- **Finish beat:** the needle's tag lifts into `result`, reading `part 1 = 3545` on the example. It
  flares and holds. The needle stays in the hall, at rest.

## Part 2, phase `parse` (line 164)

- The same as part 1, shorter. `input` types in again and the `program` rows re-stamp in place. The
  needle switches off.

## Part 2, phase `band` (lines 167, 169)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 167 `val bound = 100_000_000_000_000_000L` | 1, held | The hall opens out. The tails roll out to `-100P` and `100P`, and their ends fade into the dark. |
| 169 `listOf(Segment(-bound..bound, 1L))` | 1 | The beam draws the band in across the whole hall as one block, one stack high (`count` 1). |

Watch: `bound`, `segments` (the list's size).

## Part 2, phase `fold` (lines 169, 171, 69, 96, 25 to 48, 73, 77, 100, 104, 172, 186, 187, 194, 195, 198, 200, 203)

Each pass is one round. Its steps on the example:

| Line | Step | What the developer sees |
| --- | --- | --- |
| 169 the fold lambda | 1 per pass | The pointer moves to the next row and its fixtures drop onto the line, as in part 1. The camera re-frames when needed. |
| 171 `segments.flatMap { segment -> ... }` | 1 per segment | The segment lifts off the skyline into the air above it, its `count` riding on it as a small tag. |
| 69 / 96 `condition.split(acc)` | 1 per segment | The lifted segment reaches the gate post. |
| 25, 26, 28 / 38, 39, 41 / 48 (the branch `split` ran) | 1 per segment | **28 or 41:** the gate cuts the piece in two, and the cut flares. **25, 26, 38, 39:** the piece is wholly on one side, which tints it working or passive. **48:** there is no gate, so the whole piece is working. |
| 73 `applyingRange.first + value..applyingRange.last + value` | 1 per working piece | The piece slides along the arrow. |
| 100 `value - applyingRange.last..value - applyingRange.first` | 1 per working piece | The piece swings over the mirror, reversed. |
| 77 / 104 `newRanges.add(passiveRange)` | 1 per passive piece | The passive piece settles where it was, `dim`. |
| 172 `.flatten()` | 1 | The pieces hang in lanes over the line, overlapping where they landed on each other. The change rail appears under the axis. |
| 186 `changes.merge(range.first, count, Long::plus)` | 1 per piece | A `+count` tick drops from the piece's left end onto the rail. Where a tick already stands, its number rolls to the sum. |
| 187 `changes.merge(range.last + 1, -count, Long::plus)` | 1 per piece | A `-count` tick drops from its right end. The piece has become its two ticks and switches off. |
| 194 `count += changes.getValue(start)` | 1 per point | The sweep cursor steps to the next tick, and `count` rolls by the tick's value. |
| 195 `if (count == 0L) continue` | when it runs | The gap up to the next tick stays empty. |
| 198 `result[result.lastIndex] = ...` | when it runs | The last block stretches on to `end`. |
| 200 `result += Segment(start until end, count)` | when it runs | A new block rises to the height of `count`. |
| 203 `return result` | 1 per pass | The rail clears. The new skyline is `segments`. |

- **The skyline:** a block's height follows `log2(count)`, so a stack of 40 is 6 storeys high. The
  height axis is labelled `×1, ×2, ×4, …` on examples only.
- **Example highlights:** pass 1 cuts the band at 460, and the slide makes the first double stack. In
  pass 6, `3937 - acc`, the whole hall flips over at 1,968.5, so the far left tail swings out to the
  far right. Pass 7's mirror at 2,386.5 folds the top end back onto itself and makes the first
  stack of 16. Pass 11 piles everything into one stack of 40 at 2,385, and pass 12 slides the stacks
  down to 2,026 to 2,029.
- Lines 185 (`isEmpty`, never true here), 193 (the loop head) and 196 and 197 (the checks before
  198 or 200) get no step of their own. Each one's outcome shows in the step that follows.
- Watch, by step (`shows`): `instruction`, `segments`; `segment.range` and `segment.count` (171 to
  104); `applyingRange` and `passiveRange` (from the branch step to 104, both marked `fold`);
  `range` and `count` (186, 187); `start`, `end`, `count` and `result` (194 to 203). Long ends show
  `compact` (`-100P`).
- Pace: `round` per pass. `group` per segment (171 to 104), per piece (186, 187) and per sweep point
  (194 to 200), so a merged beat always plays a whole piece or point. Hold the first cut, the first
  flip, pass 7's fold and the pile of 40.

## Part 2, phase `filter` (line 173)

- `.filter { 2026L in it.range }`: a `hot` needle drops from the top of the hall onto 2026. The stack
  it hits lights up storey by storey, like aisles lighting down the hall. Every other block steps
  down to `dim`.

Watch: `2026L in it.range`.

## Part 2, phase `return` (line 174)

- **Finish beat:** `.sumOf { it.count }`. The lit stack's count lifts into `result`, reading
  `part 2 = 40` on the example. It flares and holds.

## On the developer's input

The instructions and both answers are private. The exact needle positions and segment ends are too,
because they would give back every value and threshold, and from those, both answers.

- **Redacted:** the input in `input`; each row's numbers in `program` (its icon stays: the motion
  shows slide or flip anyway); `instruction`'s numbers, `acc`, `segment.range`, `applyingRange`,
  `passiveRange`, `segment.count`, `count`, `start` and `end` in the watch; both `result`s.
- **Coarse in the trace:** the needle's position and every segment end are recorded as a bin of the
  focus axis (1 in 400 of its width), and gate posts and mirrors the same way, with no number on
  them. A stack's height is recorded as `floor(log2(count))`, with no height labels. The axis' bay
  labels are rounded `compact` ticks.
- **Shown exactly:** `instructions` (169), `segments` (how many there are), which branch ran, and
  whether `condition.check(acc)` passed.
- **Pace:** part 2's 171 is one beat a pass. Every segment lifts, is cut and moves at once, all
  pieces together, with `wave` staggering them. Part 2's 172 is one beat that settles the pieces into
  the new skyline. Lines 186 to 203 get no steps on `mine`.
- A `// trace` flag `small` (`input.length < 1000`), set at the first parse, decides between full
  values and bins.

## Kit parts

- `TypedInput`, `Finish`, `Tag`, `ActorTitle`, `WatchValue`, `Collapse`, the `redact` style,
  `shutOff`, `glowLevel` and the glow helpers, `Transit`, `SizeTween`/`retargetSize` for the camera
  glide, the tape's `follow` for the printout, `compact`, `wave`, and `rounds` (`roundMarks`) for
  `round` and `group`.
- **New, kit (question 1):** `focusAxis(domain, focus, range, { share })` in
  `space/numberLine.ts`: linear inside `focus` and log out to both ends of `domain`, negatives
  included (`logAxis` clamps them to 0). It has the same `Axis` interface, so `NumberLine` can take it
  as `scale: 'focus'`.
- **Day folder:** `Hall.svelte`, an SVG with the axis, the fixtures, the needle, the pieces with
  their slide, flip and cut motion, the skyline and the change rail. `NumberLine` does not fit as it
  stands. It slides spans but cannot flip one over a point, its lanes are one height so it cannot
  draw a skyline, and it has no moving focus (question 2).
- `Long` ends past 2^53 (the band's ends near ±10^17) lose their last digits when JS parses the
  trace. Nothing on screen shows them except as `compact` labels, so no fix is needed.
- `short`: example-1 part 1 (about 50 steps, 12 passes, every step at its own pace).

## Questions

1. **Add `focusAxis` to the kit?** It would be a pure function with tests and a line in `kit.md`,
   and it changes no other day. The other choice is to keep it in the day folder.
2. **Hall in the day folder, or grow `NumberLine`?** I would build the hall in the day folder now and
   list "NumberLine: `flipSpan`, a per span `depth` and a gliding `focus`" under `later`. Growing
   `NumberLine` first would mean a kit pull request ahead of this day.
3. **Icons on `mine`:** may each printout row on `mine` show its kind (slide or mirror, gated or
   not)? The motion gives the kind away anyway. No number shows on any row.
4. **Stack heights on `mine`:** a stack's height on `log2` (a power of two, no label) puts the part 2
   answer inside a factor of two. Should heights on `mine` all be one height, with only the colour
   marking a deep stack?

## The two sentences

The replay shows the warehouse as one endless aisle of numbered shelves, where the printout's lines
stand as gates, slide arrows and mirrors. In part 1 the accumulator's needle slides and flips its
way from pi's item number to the answer. In part 2 the whole band of shelf numbers marches through
the same fixtures, is cut, slid and folded back onto itself until the pieces pile into stacks, and
the stack at 2026 lights up as pi's shelves.
It draws the hall on a new kit `focusAxis` (a lamp-lit linear stretch with log tails into the dark)
in a day-folder `Hall.svelte`, with `TypedInput`, the printout on the tape's `follow`, and `Finish`
around it. Its motion imitates a reading flipping in a mirror, a gate swinging open or staying shut,
and cut lengths of shelving landing on top of each other into stacks.

## The developer's answers

1. Yes: add `focusAxis` to the kit, with tests and a line in `kit.md`.
2. Yes: build `Hall.svelte` in the day folder now; growing `NumberLine` goes under `later`.
3. Yes: rows on `mine` show their kind icon, never a number.
4. On `mine` every stack is drawn at one height; only colour marks a deep stack. No log2 heights there.
5. On `mine`, parse every line instead of every 20th; compress by grouping the parse steps (pace `group`), never by skipping lines.
