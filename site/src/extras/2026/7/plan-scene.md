# Scene plan: 2026 day 7, Lava Flows

## Panel

`{ "size": "tall", "title": "Lava Flows" }`. Core 21 by 14 cells, the same box as days 3 to 6, so it
should land near 22 px on a desktop and 16 px on a phone (to be measured). One core; no stacked
arrangement.

## Mechanism and twist

- **Mechanism:** the note is read from the shovel's line backwards: every spot it names that is not
  yet known sends the finger up to that spot's own line, until a line ends on a spot nailed to
  coordinates; then the chain fills in forward, an offset arrow stepping out, a midpoint dropping
  halfway along a cord, until the shovel's spot lands on the rock heap.
- **Twist (hover):** chasing X the same way runs in a circle (X needs Y, Y needs Z, Z needs X), so
  instead every clue becomes a cord at once, and they pull X to the one place where they all hold:
  the giant X, where the barrel is dug up.

## The made up example

A 4 by 4 map of ash, map units 6 columns by 3 rows apart (square on screen, as day 3's trees). Unit
`(u, v)` sits at core cell `(1 + 6u, 1 + 3v)`; a dim `.` marks every unit point (the invisible spots).
Two spots are nailed to coordinates in both loops, drawn as `[P]` and `[K]` in `ice`: P at (0,2), K at
(3,0). The rock heap `oOo` sits at (1,1) in both loops. Nothing comes from a puzzle input or from the
puzzle's own example.

**Idle (part 1).** Note lines:

```
S is between P and C
C is -1,-3 from D
D is +0,+3 from K
```

Backward: S needs P (known) and C (unknown); C needs D (unknown); D needs K (known). Forward, by hand:
D = K + (0,3) = (3,3); C = D + (-1,-3) = (2,0); S = ((0+2)/2, (2+0)/2) = (1,1), the rock heap. Cells:
[K] (19,1), D (19,10), C (13,1), S (7,4), [P] (1,7).

**Hover (part 2).** Note lines:

```
X is between P and Y
Y is +0,+1 from Z
Z is between X and K
```

Solved together: Z = (X + K) / 2, Y = Z + (0,1), X = (P + Y) / 2, so 4X = 2P + X + K + (0,2), X =
((0,4) + (3,0) + (0,2)) / 3 = (1,2), the only fit. Then Z = (2,1), Y = (2,2). Checked: (0+2)/2 = 1,
(2+2)/2 = 2. Cells: X (7,7), Z (13,4), Y (13,7). The cord P to Y runs along row 7, the cord X to K
climbs to the top right through Z, the arrow Z to Y drops one unit: three directions meeting at X.

The guess the cords start from is X0 = (1,3) (cell 7,10). Every frame derives the rest from X's
current height v, so the slide is honest throughout: Z = (2, v/2), Y = (2, v/2 + 1), the middle of the
cord P to Y sits at (1, 1.5 + v/4). At v = 3 that middle is at v 2.25, about two rows above X: the near
miss. At v = 2 they meet. X slides up column 7, clear of the rock heap at row 4.

## The tries

| loop | try | ends |
| --- | --- | --- |
| idle | read S: P known, C unknown | near miss: C blinks red, the finger goes up |
| idle | read C: D unknown | near miss: D blinks red, up again |
| idle | read D: K known | hit: the chain fills in forward, the shovel turns up |
| hover | chase X: Y, then Z, then X again | miss: the trail `X > Y > Z > X` blinks red, a circle |
| hover | all cords at once, X at the guess | near miss: the cord's middle sits two rows off X, red gap |
| hover | the cords pull tight | hit: X slides into the middle, the giant X stamps, the barrel rises |

## How the moves play

- **The note** is the core's row 12, a strip of paper (row 13 its torn `~` edge, `dim`). A line types
  in at 30 ms a character (CRT typing). A name being asked turns `ice` when its spot is known (and that
  stake flares on the map, `faint` to `bright`, settling `lit`) or blinks `red` twice when it is
  unknown; then the line scrolls up out of the strip and the next types in (the finger jumping up the
  note). Before the shovel's line two dim unrelated lines flick past (most of the note is not about
  shovels).
- **An offset** is an arrow (`mid`) stepping out of the known spot a cell at a time to the new spot,
  about 80 ms a cell; the spot lands as its letter in `text` with a one cell puff of ash.
- **A midpoint** is a cord (`line`, drawn in with `Canvas.line` share) between the two spots, then a
  plumb bead `v` drops from two rows above onto its middle cell and the letter appears there.
- **The shovel** rises out of the heap at S once the mitten (`w`, `text`, as days 5 and 6) rolls the
  rocks one cell aside each way; it flares `warm`. The mitten is the cause of every rock, shovel and
  ring move.
- **Hover cords** are `violet` (the second way of reading, a bit of magic), slack in `faint` while the
  near miss holds, stepping to `lit` as they pull and `bright` at the lock. X is a ring `o` until it
  fits, then the giant X (3 by 3, `\ /`, `X`, `/ \`) stamps in `hot`. The red gap is a column of `:`
  between X and the cord's middle tick `+`.
- **The dig:** the mitten carries the shovel from the heap down to X, three digs with ash `'` thrown on
  small arcs (`cellArc`), and the barrel `(=)` rises, its `violet` glow pulsing slowly between `lit` and
  `bright` (each half over 400 ms, so no dip).
- **Scenery** around the core: the volcano's flank above in `line` with smoke curls drifting up in
  `dim`, lava rivers `~` creeping in `hot` and `warm` down the sides and along the bottom (`scroll`),
  ash `.` `,` drifting down in `dim`. Inside the core the ash points stay still; the lava stays outside
  the core so it never crosses a mark.

## Loops

**Idle, 9700 ms.**

| beat | ms |
| --- | --- |
| rest: [P], [K] and the heap at rest, lava creeps | 0 to 300 |
| two dim unrelated lines flick past, 200 each | 300 to 700 |
| `S is between P and C` types in | 700 to 1300 |
| P known: turns `ice`, [P] flares | 1300 to 1650 |
| C unknown: blinks red twice, the line scrolls up | 1650 to 2100 |
| `C is -1,-3 from D` types in; D blinks red | 2100 to 3050 |
| `D is +0,+3 from K` types in; K known, [K] flares | 3050 to 3950 |
| arrow from [K] down 9 rows; D lands | 3950 to 4700 |
| arrow from D up to (13,1); C lands; the note returns to S's line, C now `ice` | 4700 to 5450 |
| the cord P to C draws in | 5450 to 6000 |
| the bead drops on its middle: S, on the heap | 6000 to 6400 |
| mitten rolls the rocks aside; the shovel rises and flares (`STILL` = 7300) | 6400 to 7600 |
| shovel sinks, rocks roll back, arrows and cord retract, letters step down, the note wipes | 7600 to 9300 |
| rest | 9300 to 9700 |

Main action (reading and filling in, 1300 to 7600): 65%. Reset and rest: 22%.

**Hover, 10000 ms, loops.** Starts from idle's rest (same stakes, same heap), so entering hover never
jumps.

| beat | ms |
| --- | --- |
| rest | 0 to 300 |
| `X is between P and Y`; P flares; Y blinks red | 300 to 1450 |
| `Y is +0,+1 from Z`; Z blinks red | 1450 to 2300 |
| `Z is between X and K`; K flares; X blinks red | 2300 to 3150 |
| the note becomes `X > Y > Z > X`, typed, its last X blinking red: the chase is a circle | 3150 to 3850 |
| the note wipes; the mitten sets ring X down at the guess; the three cords draw in, slack | 3850 to 4250 |
| near miss held: the cord's middle `+` two rows above X, the red `:` gap | 4250 to 4900 |
| the cords pull tight: X slides up 3 rows, eases out, overshoots a row and settles; Z, Y and the tick ride along | 4900 to 6000 |
| lock: cords flare, the giant X stamps over the ring (`HOVER_STILL` = 6700) | 6000 to 6700 |
| the mitten brings the shovel from the heap, three digs, the barrel rises and hums | 6700 to 8000 |
| barrel sinks, X and cords step down and retract, shovel back under the heap | 8000 to 9600 |
| rest | 9600 to 10000 |

Main action (chase, cords, slide, lock, dig, 300 to 8000): 77%. Reset and rest: 20%.

## Still frames

`STILL` (7300): idle, the chain lit, the shovel up out of the heap. Rough sketch of the core:

```
     012345678901234567890
  0
  1  .     .     C    [K]
  2         T   -/ /    |      T | the shovel, risen, warm
  3         | -/   /    |      cord P to C, line
  4  .  o  S  o  . /   |       rocks rolled aside; S on the cord's middle
  5       -/         /  |      arrow D up to C, mid
  6     -/           /  |      arrow [K] down to D, mid
  7 [P]    .     .   / |
  8                   /|
  9                   /v
 10  .     .     .     D
 11
 12 S is between P and C       the note, P and C in ice
 13 ~~~~~~~~~~~~~~~~~~~~~
```

(Spacing is rough; the cells listed under the example are the ones that count.)

`HOVER_STILL` (6700): the three violet cords bright, crossing in the hot giant X at (7,7); Z and Y on
their cords; the note strip blank. The build places the glyphs; the sketch only fixes where things go.

## Kit

Everything needed exists in `#lib/scene.js`: `Canvas` (`line` with share, `light`, `sprite`), `place`,
`scroll`, `Beats`, `cellArc`, `cellGlow`, `quadInOut`, `cubicOut`, `lerp`. The typing, the note scroll
and the slide are a few lines of day local code. No new kit part or tool.

## Questions

1. **The slide.** The code hands every clue to a solver at once; the scene shows that as cords
   pulling X from a guess into place (computed honestly from X's height each frame). Fine, or should
   X simply appear where the cords cross, with no slide (shorter, but the hover then has no near miss
   besides the circle)?
2. **Note wording.** The note uses the word form (`C is -1,-3 from D`, 17 to 20 characters, fits the
   21 column core) so it reads without a legend. A short form (`C = D -1,-3`) types faster and leaves
   room on a phone. Which?
3. **Cast.** No elves are drawn, only the mitten as the cause of moves (the core has no room for the
   hat Elf and his note opening). Fine, or should the hat lift be the idle loop's opening beat in the
   scenery above the core (it would be cut on a phone)?
