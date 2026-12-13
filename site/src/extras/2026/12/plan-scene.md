# Scene plan: Unfathomable Workshop

**Panel:** `{ "size": "splash", "title": "Unfathomable Workshop" }`, one core of 48 by 14 cells.

## Mechanism and twist

- **Mechanism (idle, part 1):** you carry a crate across one plain room of the workshop from its
  left doorway to its right one, bumping a wall and backing out of a dead end before taking the
  short way round, and the room's plate learns its crossing count.
- **Twist (hover):** the camera pulls back and that room is one letter in a square of letters; the
  walker crosses the letters reusing each one's learned count (plus one step per doorway), and the
  sum becomes the bigger room's count, eight times over, until the count is far too big to walk and
  the walker steps out into receiving.

This is the day's code in pictures: a plain room's door to door steps first, then each level reuses
the level below's numbers instead of unfolding the plan.

## The made up example

Two room kinds, `A` and `B`. Plain faces (5 by 5, doorways in the middle of each side):

```
A        B
##.##    ##.##
#...#    ##.##
..#..    .....
#.#.#    ##.##
##.##    ##.##
```

Letter faces (3 by 3; the panel's own size, smaller than the puzzle's), root `A`:

```
A      B
BAB    ABA
ABA    BAB
BAB    ABA
```

Checked by hand and with a throwaway copy of the day's method in my scratch folder (not committed):

- **Plain A, left to right:** straight ahead is a wall (miss); down is a dead end (miss); up and over
  is 6 steps (hit). Plain B, left to right: 4 (a straight corridor).
- **Each level**, across the middle row `A B A` (for `B`, `B A B`); no detour is shorter:

| level | A | B |
| --- | --- | --- |
| 0 (plain) | 6 | 4 |
| 1 | 6+1+4+1+6 = 18 | 16 |
| 2 | 18+1+16+1+18 = 54 | 52 |
| 3 to 8 | 162, 486, 1458, 4374, 13122, 39366 | 160, 484, 1456, 4372, 13120 |

## Layout (core 48 by 14)

| cols | what |
| --- | --- |
| 0 to 8 | the procession outside: Elves with crates held over their heads (`[=]` over `/o\`), 4 columns apart, running on past the core |
| 10 to 37 | the room. Plain room (idle): 5 by 5 tiles of 4 columns by 2 rows at cols 14 to 33, rows 1 to 10. Letter room (hover): 3 by 3 boxes, 9 columns by 3 rows with shared borders, rows 1 to 10, a doorway gap mid side; each box shows its letter and number (` A13122 `) with a lane row under it |
| 39 to 47 | receiving: a hatch with a shutter at rows 5 to 6, a warm light inside and a violet glint of Christmas magic |

Row 0: the plate over the room (`A` and the count) and, at cols 30 to 37, eight depth pips. Rows 11
to 13: the workshop floor with benches and Elves at work, running on past the core as scenery. The
walker always moves on row 6 (rows 5 to 6 for the big sprite), the lane through every doorway.

**Tones, one job each:** walls and box borders `line`, floor dots `dim`; the carrier `text`, its crate
`warm`; footprints `cool`; a bump or dead end `x` `red`; the plate's count `ice` (it flares a step
when a count lands); block numbers `ice`, lit a step while the walker crosses them; pips `dim`, lit
`cool`; receiving's light `warm`, the magic `violet`; procession and bench Elves `mid`.

## Idle loop (9000 ms): one plain room

A tile step is 300 ms (4 columns across or 2 rows down, a cell at a time).

| ms | beat | ends |
| --- | --- | --- |
| 0 to 500 | rest: the carrier on the left doorway tile, plate `A 0` | |
| 500 to 800 | step to (1,2), count 1 | |
| 800 to 1600 | try straight: leans a column into the wall, jolts, a red `x` on the wall face, leans back | miss |
| 1600 to 2800 | try down: steps to (1,3) (count 2), looks both ways, red `x`, steps back (count 1) | miss |
| 2800 to 4300 | up and over: (1,1) (2,1) (3,1) (3,2) (4,2), count 2 to 6 | hit |
| 4300 to 5200 | the plate's 6 flares and settles; held (`STILL` 5000) | |
| 5200 to 6800 | out the right doorway along the corridor (cols 34 to 38); the shutter rolls up a row at a time, warm light steps up, the carrier goes in, the shutter rolls down | |
| 6800 to 8200 | the trail and the `x` marks step off oldest first; the count rolls back to 0 | |
| 8200 to 9000 | the next Elf walks from cols 5 to 7 onto the doorway tile, the line moves up 4 columns | seam |

Main action (tries and hit, 500 to 4300): 42%.

## Hover loop (12800 ms): a room of rooms, eight times

A pull back is the camera stepping out in four whole cell scales (block 27 by 9, 18 by 6, 12 by 4, 9
by 3, all clipped to the room): the room just crossed becomes the left middle box, the walker at its
right doorway, and its eight neighbours come in from the edges. On the first scale the box still
draws its contents; on the next its inner borders step down to `line` and merge into its label.

| ms | beat |
| --- | --- |
| 0 to 300 | rest, as idle's start |
| 300 to 1800 | the walker takes the short way at once (6 steps of 250), plate `A 6` |
| 1800 to 2600 | pull back 1: walls step to `line` and close into box `A6`; the walker shrinks to a `warm` `o`; pip 1 lights |
| 2600 to 4400 | across: doorway (7), `B4` lights and the count rolls to 11, doorway (12), `A6` lights, 18 |
| 4400 to 5000 | pull back 2, pip 2 |
| 5000 to 6400 | across `B16` and `A18`: 19, 35, 36, 54 |
| 6400 to 9400 | levels 3 to 8, 500 ms each (pull back 200, across 300), the count rolling 162, 486, 1458, 4374, 13122, 39366, pips lighting |
| 9400 to 10600 | out the root's right doorway into receiving: shutter up, the light flares, the crate goes in, the magic glints (`HOVER_STILL` 10200) |
| 10600 to 12200 | dive back in: eight zooms in, 200 ms each, pips stepping off, the count rolling down; the last box unfolds into the empty plain room |
| 12200 to 12800 | the next Elf steps onto the doorway tile, as idle's seam |

Main action (pull backs and crossings, 1800 to 9400): 59%.

## Stills

```
              A 6                                 STILL (idle 5000): through
              ########    ########                the plain room, the plate's
              ########    ########       .-------.6 just landed
              ####            ####       | *   * |
              #### .   .   .  ####       |   *   |
 [=] [=]             x####     [=]       =       |
 /o\ /o\       .   . ####   . /o\        =       |
              #### x  ####    ####       |  _=_  |
              ####    ####    ####       '-------'
              ########    ########
              ########    ########
________________________________________________
  _n_  o   _n_  o   _n_  o   _n_  o   _n_  o
```

```
          A 39366           ========              HOVER_STILL (10200):
          +---  ---+---  ---+---  ---+            level 8, the count
          | B13120 | A13122 | B13120 |  .-------.  39366, every pip lit,
          |                          |  | *   * |  the crate going in
          +---  ---+---  ---+---  ---+  |   *   |
          | A13122 | B13120 | A13122 |  |       |
 [=] [=]   . . . . . . . . . . . . . .   o      |
 /o\ /o\  +---  ---+---  ---+---  ---+  |       |
          | B13120 | A13122 | B13120 |  '-------'
          |                          |
          +---  ---+---  ---+---  ---+
```

## Kit

All from `#lib/scene.js`: `Canvas` (`sprite`, `set`, `light` for receiving, the plate's flare and lit
numbers), `Beats`, `cellGlow` steps, the easing curves, `place`, `scroll` for the bench Elves. The
zoom (boxes drawn at a scale, clipped to the room) is a small helper in the day's own `scene.ts`. No
new kit part or tool.

## Questions

- **Splash.** Day 1 is the year's other splash; I would give the finale the second one, since the
  room, the procession and receiving need 48 columns. Fine, or squeeze it into `tall`?
- **A walker, not a flood.** The code floods a plain room breadth first; the panel shows one walker
  bumping a wall and backing out of a dead end instead, as the story tells it. Fine, or show a
  ripple of footprints spreading (as day 10's scene does) before the walk?
- **Fast levels.** Levels 3 to 8 go by at 500 ms each, the count rolling, so only levels 1 and 2
  can be read step by step. Fine, or stop at level 4 and jump the count?
- **Numbers on screen.** The plate shows the made up example's counts (6, 18, 54 and up to 39366).
  They are not the puzzle's answers; say if you would rather the plate show only the rolling digits
  without landing on a final number.
- **Look shared with the replay.** The replay plan is being written beside this one; if it draws the
  plain room or the letter boxes differently, the scene should take its glyphs so both look like one
  workshop.

## Decisions (approved by the developer)

1. Splash panel.
2. One walker bumping a wall and backing out of a dead end, no flood ripple.
3. Levels 3 to 8 at 500 ms each with the count rolling.
4. The plate lands on the made up 39366.
5. Take the replay's glyphs for the plain room and the letter boxes, so both look like one workshop.
