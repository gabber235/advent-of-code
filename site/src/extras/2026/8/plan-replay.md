# Replay plan: 2026 day 8, Word Pass

**The picture:** the code never writes the string out, so the replay never does either. What it draws
is the place where the letters would be: a **ribbon**, a paper tape running down the pass. The seed's
cells sit at its left end at a fixed size, and the rest of the tape runs on a log scale out to the
furthest position the run asks about. Each password letter puts a pointer down at its position, and
then the pointer **hops back**. `stepThatWrote` brackets the copy that wrote the position, a **copy
lens** under the ribbon shows that copy (the window above, the tail below, joined by crossed mirror
strands), and the pointer arcs back to the window letter it was copied from. Hop after hop it bounces
toward the front until it lands in the seed. That seed cell lights, and its letter lifts into the
**password tray**. In part 2 the ribbon unspools to a hundred trillion letters, the start pointer
leaps out to the far end, and each letter takes six or seven ever smaller hops home.

**Traced:** the one version, `2026/days/day08/Day08.kt` as of commit ea99a86, copied to
`extras/2026/day08/v1/Day08.kt`. The line numbers below are that file's.

**Inputs:** `example-1` (`example.txt`: seed of 5 letters, start 60, length 8) plays both parts.
`mine` has a seed of 8 letters and a password of 16. In both parts of both inputs the first guess on
line 11 is always right, so the `while` loops on lines 12 and 13 never turn.

| Run | Letters | Hops | Steps (about) |
| --- | --- | --- | --- |
| example-1 part 1 | 8 | 21 (2 or 3 per letter) | 120 |
| example-1 part 2 | 8 | 50 (6 or 7) | 240 |
| mine part 1 | 16 | 50 (3 or 4) | 270 |
| mine part 2 | 16 | 92 (5 or 6) | 440 |

Every call is traced, with no `every`. Each run stays far under 2,000 steps.

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `pass`; `result` at each return |
| `main` | the rest | `ribbon` |
| `lens` | band under `main` | `lens` |
| `tray` | band at the bottom | `password` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the three lines (`TypedInput`) | | each parse, line 31 | line 32 |
| `pass` | the `Pass` card: `seed`, `start`, `length` | `input` | line 32 | never; it re-stamps in part 2 |
| `ribbon` | the seed cells, then the log tape with step brackets, the pointer `p`, and the hop arcs | `pass` | part 1's first line 27 | never |
| `lens` | the copy of step `step`: window row `step..2*step-1` over tail row `lengthAfter(step - 1)+1..lengthAfter(step)`, mirror strands | `ribbon` | part 1's first line 11 | never; between hops, letters and parts it holds the last copy and re-aims at the next |
| `password` | `length` empty slots, filling one letter per round | `pass` | part 1's first line 27 | each return, as it joins into `result` |
| `result` | `Finish` | `password` | each return | next part's first step |

Colours, one job each: `dim` the tape and an earlier letter's hop marks; `cool` the seed cells; `mid` the step
brackets and their fences; `ice` the tail (the copy); `violet` the window and the mirror strands (the
part copied backwards); `warm` the pointer `p`, the slot `it` and the current letter's hop marks and arcs (the trail of
the letter being traced); `hot` a landed letter; `spark` the
flare where the pointer lands in the seed, a few pixels.

## Part 1, phase `parse` (lines 31, 32)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 31 `input.lines().map { it.substringAfter(": ") }` | 1 per line (3) | `input` types in. Each line's label (`Seed: `, `Password start: `, `Password length: `) peels off and drops away, and the value slides out as `seed`, `start` or `length`. |
| 32 `Pass(seed, start.toLong(), length.toInt())` | 1 | The three values stamp onto the `pass` card. The text of `start` and `length` turns into numbers (a quick odometer roll). `input` switches off. |

Watch: `it`, `seed`, `start`, `length`.

## Part 1, phase `password` (lines 27, 17 to 24, 10 to 14, 8)

The phase opens with the ribbon (born from the card's `seed`: its cells slide down into the ribbon's
head) and the tray of empty slots. Each round is one letter (`round` = `it`):

| Line | Step | What the developer sees |
| --- | --- | --- |
| 27 `(0 until length).map { letterAt(start + shift + it) }` | 1 per letter | Slot `it` lights `warm` in the tray, and `start + shift + it` prints over it. |
| 18 `var p = position` | 1 per letter | The pointer drops onto the ribbon at `p`. The position number rides on it. |
| 20 + 11 `stepThatWrote(p)`, its first guess | 1 per hop | A `mid` bracket closes on the ribbon round the stretch step `step` wrote. The lens re-aims at that copy: its two rows, the tail (`ice`) and above it the window (`violet`), slide and resize from the last copy to this one, and their end labels roll to the new first and last positions. On the very first hop of part 1 the lens beam draws the rows in for the first time. |
| 12, 13, 8 the two checks | 1 per hop | The bracket's two fences tick against `p`: `lengthAfter(step - 1) < p` on the left, `p <= lengthAfter(step)` on the right. Each fence flashes as it passes. Nothing moves, because the guess was right. |
| 21, 8 `val offset = p - lengthAfter(step - 1)` | 1 per hop | In the lens a counter runs along the tail from its first cell to `p`. Its count is `offset`. |
| 22 `p = 2 * step - offset` | 1 per hop | The mirror strand from that tail cell lights up into the window, landing on its `offset`-th cell counted from the right end. On the ribbon the pointer arcs back from the bracket into the window, a smaller hop each time. The spot it left keeps a `warm` mark, and the arc stays drawn. |
| 19 `while (p > seed.length)`, false | 1 per letter | The pointer lands inside the seed and flares (`spark`). The lens stays where it is, its strand still lit on the last copy. |
| 24 `seed[(p - 1).toInt()]` | 1 per letter | The seed cell lights. Its letter lifts and arcs down into slot `it`, which turns `hot`. This letter's hop marks and arcs retone from `warm` to plain `dim`, stepping like a glow; they stay on the ribbon at full size, only their colour changes. |

- The lens draws whole cells while `step` is at most 24. Past that, each row is one bar, with its end
  positions and a `· · ·` in the middle, and the strand sits at its true share of the bar. The rows
  are always the same width, so the mirror reads the same at every scale. Re-aiming across the
  24 boundary folds the cells into the bar (or unfolds them) during the slide, never a cut.
- The lens is one actor for the whole phase. It never switches off between letters; each hop's
  line 11 moves it to the next copy, and the next letter's first hop re-aims it from the copy the
  last letter ended on.
- Example, letter 1: `p = 60`, bracket on step 10 (tail 51 to 60), `offset = 10`, the strand
  lands at the window's left end, `p = 10`; bracket on step 3 (tail 9 to 11), `offset = 2`, `p = 4`;
  the pointer lands on seed cell 4 and `d` drops into slot 0.
- After the last letter, 27 again, 1 step: the eight slots slide together into one word
  (`joinToString("")`).
- Watch: `it`, `p`, `step`, `lengthAfter(step - 1)`, `offset`, `seed[(p - 1).toInt()]`.
  `lengthAfter(step - 1)` is marked `fold`.
- Pace: `round` per letter and `group` per hop (four steps), so a merged beat plays one whole hop.
  Hold the first landing of each part.

## Part 1, phase `return` (line 35)

- **Finish beat:** the word lifts from the tray into `result`, reading `part 1 = dceacbed` on the
  example. It flares and holds. The tray leaves with it. The lens stays on stage, holding the last
  copy, and part 2's first hop re-aims it.

## Part 2, phase `parse` (lines 31, 32)

- The same as part 1, shorter. `input` types in again, the values peel off, and the `pass` card
  re-stamps in place with the same values. The ribbon stays, its part 1 marks still on it in plain `dim`.

## Part 2, phase `shift` (line 37)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 37 `password(shift = 100_000_000_000_000)` | 1, held | The ribbon unspools. Its log scale glides from about 70 out to about 10^14, the part 1 marks squeeze toward the seed, and the scale's decade ticks roll out one by one. An empty tray of `length` slots returns. |

Watch: `shift`.

## Part 2, phase `password` and `return`

- The same lines and steps as part 1, now with six or seven hops a letter. Example, letter 1:
  100000000000060, 26534397, 12148, 259, 45, 14, 5, then `e`. On the log scale each hop covers about
  half the distance left, so the pointer bounces home in shrinking arcs. In the first hop the lens
  shows a tail of 14,142,136 letters, with `offset` 1,749,875 marked a little way in.
- Positions are `Long`s up to about 10^14 and stay exact as JSON numbers (under 2^53).
- **Finish beat:** `part 2 = edebcaac` on the example.

## On the developer's input

The seed and the password letters are the input and the answers.

- **Redacted:** the seed's letters (in `input`, on the `pass` card, in the ribbon's cells and in the
  watch), every letter that lifts into the tray, `seed[(p - 1).toInt()]`, and both `result`s. The
  trace records no letters for `mine`. A `// trace` flag, set in `parse` from the seed's length (the
  example's is 5), decides whether letters are recorded.
- **Shown** (the developer approved this): the counts (8 seed cells, 16 slots), the start, every
  position `p`, `step` and `offset`, and which seed cell each letter lands on. Without the seed's
  letters, none of these gives the password away.

## Kit parts

- `TypedInput`, `Finish`, `Tag`, `ActorTitle`, `WatchValue`, `Collapse`, the `redact` style.
- `logAxis` and `compact` from `space/numberLine.ts` for the ribbon's scale and labels. `SizeTween`
  or a `Transit` keyed on `shift` for the scale's glide. `along` and `arc` for the hops and the
  letter's drop. `shutOff`, `glowLevel` and the glow helpers. `rounds` (`roundMarks`) for `round` and
  `group`. `wave` for the slots.
- Day folder only: the ribbon (the seed head plus the log tape, the brackets, the pointer and the hop
  arcs) and the copy lens. `NumberLine` itself does not fit, because the seed must keep a fixed size
  at the head while the tape after it runs on a log scale.
- No new kit part or tool is needed.

## Decided

1. **Positions on `mine`:** shown exactly (the start, every `p`, `step`, `offset`, the landing seed
   cell); every letter stays redacted.
2. **Lines 12 and 13:** one step per hop for the two checks, both lines lit, as planned.

No open questions.

## The two sentences

The replay shows each password letter traced back down the paper ribbon of the pass: a pointer set
down at its position, bracketed by the copy that wrote it, then sent back through a mirror to the
window letter it was copied from, hop after shrinking hop, until it lands in the seed and its letter
lifts into the password. In part 2 the same pointer leaps out a hundred trillion letters and bounces
home in six or seven arcs.
It draws a ribbon on the kit's `logAxis` with a fixed seed head, plus a copy lens of two mirrored rows
(both in the day folder), with `TypedInput` and `Finish` around them. Its motion imitates a strip of
ticker tape copied onto itself backwards, and a finger following each copy back to where it came
from.
