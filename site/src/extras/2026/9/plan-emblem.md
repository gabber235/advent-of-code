# Day 9 emblem plan: the soft serve cone with a closed circuit on its swirl

## The object

A soft serve cone whose swirl carries one gold trace, bent only at right angles, that closes on
itself around a solid pad. The cone is the treat the stop was for. The loop is the day's puzzle: one
unbroken circuit made of straights and corners. Together they show the parlor and the riddle in one
picture.

I weighed a bare mainboard tile with the loop on it and dropped it: at 40 px it is one more square,
next to the day 4 and 5 boxes and the day 6 lattice. A cone gives the year a new outline (a
triangle under a stack of tiers), and the loop on it is still the thing a solver remembers.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `b` | `--cool-b` | the lit face of the swirl (ice, the soft serve), lit from the top left as on days 1 to 8 |
| `m` | `--cool-mid` | the swirl's shaded right and bottom edges, the drip line over the cone, and the 2 by 2 pad |
| `w` | `--warm-a` | the trace loop, the one thing to look at |
| `o` | `--warm-b` | the waffle cone |
| `d` | `--dim` | the cone's waffle hatch and shaded right edge; on hover, the burnt gaps in the loop |

Five keys. The gold loop and the orange cone never touch: the `m` drip row sits between them.

## Sketch (the still, 16 by 16)

```
................
........bm......
......bbbbm.....
....bwwwwwwmm...
....bwbbbbwbm...
..bwwwbmmbwwwm..
..bwbbbmmbbbwm..
.bbwwwwwwwwwwbm.
.mmmmmmmmmmmmmm.
..odooooodoood..
...odooododod...
...oododooodd...
....oodooood....
.....dodood.....
......oodd......
.......od.......
```

- The swirl has three stepped tiers (rows 3 to 4, 5 to 6, 7 to 8) under a tip that curls right
  (rows 1 and 2).
- The loop is 26 gold pixels and every one has exactly two gold neighbours, like the day's tiles:
  a top run on row 3, sides down to the shoulders on row 5, out to columns 3 and 12, down to a full
  bottom run on row 7. It has six corners and no branches.
- The 2 by 2 `m` pad (rows 5 and 6, columns 7 and 8) sits inside the loop, the solid part that no
  trace crosses.
- The cone (rows 9 to 15) is orange with a diagonal `d` hatch every sixth pixel and a `d` right
  edge.
- Silhouette at 1x: an ice cream cone. No earlier emblem of the year is a cone, so it stands apart
  from the boxes, the lattice, the shovel and the reel.

## Motion

On hover the burnt board is solved again: the gaps fill in from the corners, then the last straight
closes the loop. That is the story's "a corner snapping in, then a straight sliding in between two
neighbours".

Gap pixels, given as (row, column) and drawn `d` while burnt: A (3,8), B (5,4), C (5,12) corner,
D (7,3) corner, E (7,7), F (4,10).

| Frame | Burnt gaps |
| --- | --- |
| 0 (the still) | none: the loop is closed |
| 1 | all six, A to F |
| 2 | A, B, E (corners C and D and side F snapped in) |
| 3 | E only |

4 frames at 3 fps, the same pace as days 6 and 8, so the closed loop on frame 0 is held long enough
to see. Only those six pixels change. The swirl, pad and cone stay still. Going from frame 0 back to
frame 1 is the one jump in the loop, the board burning again, as the X vanished on day 7. Under
reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x and as the 36, 40 and 48 px seals beside days 1 to 8 with
`extras frames frozen '/kit/emblem?year=2026&day=9' --crop .emblem-2026-9 --at 0`, and the loop with
`extras frames real '/kit/emblem?year=2026&day=9' --crop .emblem-2026-9 --for 2000`. At 40 px,
in both themes, confirm that:

- it reads as an ice cream cone, not a tree or a lamp;
- the gold loop reads as a closed ring on the swirl;
- the `d` gaps in frames 1 to 3 read as breaks;
- the gold loop and the orange cone read as two colours.

If the pad looks like a dent at 40 px, the builder may turn it to `b` (loop on plain cream). If the
hatch reads as noise, the builder may keep only the `d` right edge and one hatch line.

## Decided

- A cone, not a bare board, so the year's seals keep varied outlines.
- No racing current: a spark would be a sixth colour, and filling the gaps shows the day's actual
  work (forced tiles, then the closed loop).

No questions left. No kit part or tool is missing; `emblem.json` and `/kit/emblem` cover it as
they are.

## Developer's answers (approved 2026-12-10)

- No open questions; approved as planned.
