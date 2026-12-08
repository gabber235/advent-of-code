# Day 8 emblem plan: the paper tape that feeds on its own middle

## The object

A reel of paper tape unwinding to the right, curling round and running back underneath, with a gold
bracket over a stretch of letters in its upper run and the same letters, reversed and glowing, on the
tape's free end: the day's one move (a window copied backwards onto the end, so the string grows out
of itself) in one picture.

The warden's booth and the gate were weighed and dropped: a booth or a key could be any day's door,
while a ribbon that grows from its own middle is the thing a solver remembers.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `b` | `--cool-b` | the paper face of the tape and the reel's lit rim (light from the top left) |
| `m` | `--cool-mid` | the shaded underside of the tape, the reel's shaded side and ring |
| `d` | `--dim` | the letters punched on the tape, the reel's hub |
| `w` | `--warm-a` | the window bracket, the one thing to look at |
| `o` | `--warm-b` | the fresh copy on the tail: where the window's letters went |

Five keys, the same set as day 6. No `--cool-a`: the lit edges are the paper itself, so the tape stays
two tones and the two warms carry the story (gold reads, orange is what it wrote).

## Sketch (the still, 16 by 16)

```
................
................
..bbbb..........
.bbmmbm.........
.bmddmm.........
.bmddmm.........
.bmmmm.ww..ww...
..bbbbbwdbddwbbb
..mmmmmwmmmmwmbm
.......ww..ww.bm
..............bm
..............bm
...oobobbbbbbbbm
...mmmmmmmmmmmmm
................
................
```

- The reel sits top left (rows 2 to 6), hub `d` inside an `m` ring, rim `b` on the lit side.
- The tape leaves the reel's foot as a two row strip (face row 7, underside row 8), bends down the
  right edge (columns 14 and 15) and runs back left (rows 12 and 13) to a free end at column 3.
- The bracket `[ ]` (columns 7 and 12, rows 6 to 9) frames four letters, `d b d d`. The tail's first
  four cells hold them reversed, `o o b o`.
- Silhouette at 1x: a roll with a long folded strip, gold corners in the middle of it. No earlier
  emblem is a reel or a strip; it sits apart from the boxes of days 4 and 5 and the grid of day 6.

## Motion

On hover the window copies itself onto the end and the tape grows, as in the story's "letters
lifting out of the window, flipping end for end, and dropping onto the tail".

| Frame | What changes from the still |
| --- | --- |
| 0 (the still) | nothing: the copy has landed and the tape is at its longest |
| 1 | the window's three letters turn `o` (lifted); the tail is four cells shorter (columns 3 to 6 of rows 12 and 13 empty) |
| 2 | the window's letters are `d` again; the bend's face (column 14, rows 9 to 11) is `o`, the copy passing round; tail still short |

3 frames at 3 fps, one copy a second; the copy lands on frame 0. The reel and the bracket never move.
The tail shortening on frame 1 is the loop starting the step over, the one jump in the loop, as the X
vanishing was on day 7. Under reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x and as the 40 and 48 px seal beside days 1 to 7 with
`extras frames frozen '/kit/emblem?year=2026&day=8' --crop .emblem-2026-8 --at 0`, and the loop with
`extras frames real '/kit/emblem?year=2026&day=8' --crop .emblem-2026-8 --for 2000`. Confirm at 40 px
that the roll reads as a reel of tape (not a camera or a hose), that the bracket reads as gold corners
on the strip, and that the orange tail stands apart from the gold bracket in light and dark themes.
If the bracket is lost at 40 px, the builder may lengthen its hooks to two pixels.

## Decided

- The tape is the emblem; no mountain, booth or gate behind it, so the strip keeps the whole seal.
- The bracket does not slide or widen on hover: in 16 cells there is room for only two steps of that,
  so the loop shows the copy instead, which is the step's result.

No questions left. No kit part or tool is missing; `emblem.json` and `/kit/emblem` cover it as they are.
