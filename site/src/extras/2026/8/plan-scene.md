# Scene plan: Word Pass

**Panel:** `{ "size": "tall", "title": "Word Pass" }`, one core of 21 by 14 cells.

## Mechanism and twist

- **Mechanism (idle, part 1):** a bracket slides one place along the ribbon and stretches one letter
  wider each step; an Elf's mitten lifts a copy of the letters under it, flips it end for end and lays
  it on the ribbon's tail, until the tail reaches the marked spot and the word there is handed to the
  warden.
- **Twist (hover, part 2):** the warden refuses it and the spot leaps a hundred trillion letters on;
  the ribbon unspools into a fanfold far too long to write, and the letter there is followed back,
  copy by copy, up the folds into the seed, while a counter of its position collapses from 15 digits
  to 1.

## The made up example

Seed `snow` (4 letters). Step `s` copies positions `s` to `2s-1`, reversed, onto the end. The spot
is position 16, 3 letters long. Checked by hand against the day's rule:

| step | window | copied | ribbon after | length |
| --- | --- | --- | --- | --- |
| 1 | 1 | `s` | `snows` | 5 |
| 2 | 2 to 3 | `no` to `on` | `snowson` | 7 |
| 3 | 3 to 5 | `ows` to `swo` | `snowsonswo` | 10 |
| 4 | 4 to 7 | `wson` to `nosw` | `snowsonswonosw` | 14 |
| 5 | 5 to 9 | `sonsw` to `wsnos` | `snowsonswonoswwsnos` | 19 |

Part 1 word: positions 16 to 18, `sno`. Part 2 word (spot plus 10^14): `son`. Each letter's way
back (position after each hop; a hop is "which step wrote me, and where in its window did I come
from"):

| letter | path | lands on |
| --- | --- | --- |
| 1 | 100000000000016, 26534440, 12104, 302, 26, 13, 5, 1 | `s` |
| 2 | ...17, 26534439, 12105, 301, 27, 12, 6, 3 | `o` |
| 3 | ...18, 26534438, 12106, 300, 28, 11, 7, 2 | `n` |

The fold makes the hop 26 to 13 (and 27 to 12, 28 to 11) a straight drop: block 7's mirror is the
fold itself, so row 9 sits exactly under its source on row 8.

## Layout (core rows)

| rows | what |
| --- | --- |
| 0 to 3 | the station: a gate in the rock (left), the warden's booth (right) with his face, a lamp and the word slot |
| 4 | the station board: blank in idle, the position counter in hover |
| 5, 6 | the mitten's lane and the lifted copy |
| 7 | the window bracket over the ribbon |
| 8 | the ribbon, positions 1 to 19 in columns 1 to 19 (seed letters `ice`, the rest `mid`) |
| 9 | the spot marks `^^^` under 16 to 18 (idle); the first fold (hover) |
| 10 to 13 | snow on the ground (idle); the far folds (hover) |

Around the core: the pass goes on, rock walls with snow ledges at the sides, peaks above, snow
drifting down (`scroll`), the rails under the station.

## Idle loop (8400 ms): three tries

Starts on `snowson` with the bracket resting on step 2's window.

| try | beats | ends |
| --- | --- | --- |
| step 3 | bracket slides and stretches 250, mitten lifts the copy 250, carries it 5 cols 400, flips 300 (edge on `---` in the middle, same footprint), drops 250 | tail at 10, far short of the marks |
| step 4 | the same, carry 7 cols 500; then the marks and the gap cell blink `red` 450 | near miss: tail at 14, two short |
| step 5 | the same, carry 10 cols 600; marks turn `warm`, `sno` flares 400 | hit |
| hand in | mitten lifts `sno` up into the slot 900; lamp lights `ice`, warden nods 400; hold 800 | accepted, gate stays shut |
| rewind | slot clears, the tail reels in right to left 40 ms a letter, bracket shrinks back 600 | `snowson` again (seam) |

## Hover loop (10600 ms)

| ms | beat |
| --- | --- |
| 0 to 600 | mitten hands `sno` up into the slot (ribbon full at the start) |
| 600 to 1500 | refused: warden frowns, lamp `red`, the letters slide back out and step down to off |
| 1500 to 1700 | the marks crouch (anticipation) |
| 1700 to 2900 | they dive; the ribbon unspools down rows 9 to 13 as a fanfold of dim `·`, each row drawing in faster than the last and running off the bottom; the board types up `100000000000016`; a `?` spark lands on the bottom fold |
| 2900 to 4900 | four far hops, 500 each: a link line beams up to the next fold, the spark runs along it, the counter wipes to the new number (26534440, 12104, 302, 26) |
| 4900 to 6850 | three near hops, 650 each, the bracket flashing the source window on row 7: 26 drops straight to 13, then 5, then 1 |
| 6850 to 7700 | `s` flares in the seed, then the mitten flicks it into the slot |
| 7700 to 8700 | letters 2 and 3 run the same path fast (120 per hop, 110 apart), land on `o` and `n`, into the slot |
| 8700 to 9900 | `son` accepted: lamp `ice`, the gate tugs, swings open past and back, faint `violet` neutrino flashes blink in the hall |
| 9900 to 10600 | gate shuts, folds reel up bottom first, board and slot clear (seam) |

Each landing leaves a dim ghost dot until the letter resolves, so the path stays readable.
Rows 10 to 13 are not to scale (a `~` in the fold gutter after row 9 says so); the counter tells the
true size.

**Tones, one job each:** ribbon `mid`, new tail letters flare `warm`; seed `ice`; bracket and lifted
copy `violet`; mitten and warden `text`; marks `dim`, `red` on the miss, `warm` on the hit; word in
the slot `warm`; lamp `ice` or `red`; counter `cool`; fanfold `dim`; spark `hot` via `Canvas.light`;
link lines `mid`; rock `line`, snow `dim`.

## Stills

```
 _/\__/\__   ._____.      STILL (idle, 7600): the word handed in,
|  ____  |   | ^_^ |*     lamp lit, ribbon full, marks warm
| |    | |   |[sno]|
|_|____|_|___|_____|_


           ,---.
 snowsonswonoswwsnos
                ^^^
  .   *    .    .  *
```

```
 _/\__/\__   ._____.      HOVER_STILL (7300): the first letter
|  ____  |   | o_o |x     has come home: S flares in the seed,
| |    | |   |[___]|      ghosts mark every hop, the board reads 1
|_|____|_|___|_____|_
          #1


 ,
 Snowsonswonoswwsnos)
(·······°···········
~··········°········)
(·····°·············
 ·············°····)
(··················°
```

(Ghosts `°` at 5 and 13 on row 8 sit on their letters; drawn roughly here.)

## Kit

Everything comes from `#lib/scene.js`: `Canvas` (`light`, `line` with `share`, `sprite`), `place`,
`scroll`, `Beats`, `cellArc` for the mitten's lift to the slot, the easing curves. No new kit part
or tool.

## Questions

- **Tall or splash?** Tall fits the ribbon in one row of 19 and the fanfold below. A `splash` would
  give a straight ribbon with room to run off to the right, but day 1 already took one; I would stay
  tall.
- **Idle ending:** the warden takes the part 1 word and the lamp lights, but the gate only opens at
  the end of the hover, after the twist. Fine?
- **The counter** shows the made up example's real position, 100000000000016 down to 1. It carries
  the puzzle's shift (10^14, a rule, not input). Fine to show the digits, or keep only its length?
- **Link beams over the fanfold:** a hop's beam crosses the dim tape cells it passes for 350 ms.
  They belong to the same ribbon, so I read it as allowed under "no moving thing crosses a resting
  thing it does not belong to"; say if not, and the spark arcs through the gutter at the left instead.
