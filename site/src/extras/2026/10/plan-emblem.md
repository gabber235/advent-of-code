# Day 10 emblem plan: three robots, one broadcast, three shelters

## The object

A small crystal maze seen from above through the ice: three corridors cut between ridges of violet
time crystal, a robot in each, and a gold shelter at the end of each corridor. On hover one broadcast
("right") goes out three times: the robots lurch together, arrive one by one, and the ones already
home press against the crystal wall and stay put. It is the day's one idea (every robot hears the same
command, and the walls do the sorting) in one picture.

A single robot was weighed and dropped: day 2 already has a field robot, and one robot alone tells
only part 1. A lone crystal tells the cargo, not the puzzle.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `v` | `--violet-a` | the lit top face of the time crystal ridges and their shard tips (magic, as craft gives violet) |
| `c` | `--cool-c` | the shaded underside of each ridge, the deep ice under the crystal; light from the top left |
| `s` | `--spark` | one glint on the crystal per frame, the time stutter; three pixels at most, all on the last frame |
| `b` | `--cool-b` | the robots, solid ice white 2 by 2 blocks |
| `w` | `--warm-a` | the shelter hatches, the thing to look at |

Five keys. No earlier 2026 emblem uses violet, so the seal stands apart from the green and gold of
days 1 to 8. The floor of the corridors is empty (clear ice), so the robots and hatches sit on the
page's own dark.

## Sketch (the still, 16 by 16)

Cells are 2 by 2 on a 7 by 7 cell grid (columns and rows 1 to 14); every crystal cell is `v` over `c`.
Corridor floors run cell columns 1 to 5, the shelter is cell 5, the right wall cell 6. The robots start
staggered: top at cell 2, middle at 3, bottom at 4, so they need 3, 2 and 1 steps.

```
..v....v...v..v.
.svvvvvvvvvvvvv.
.cccccccccccccc.
.vv..bb....wwvv.
.cc..bb....wwcc.
vvvvvvvvvvvvvvv.
.cccccccccccccc.
.vv....bb..wwvv.
.cc....bb..wwcc.
.vvvvvvvvvvvvvvv
.cccccccccccccc.
.vv......bbwwvv.
.cc......bbwwcc.
.vvvvvvvvvvvvvv.
.cccccccccccccc.
...c....c..c....
```

- The block is broken by single shard tips: violet above (row 0), deep below (row 15), and one on each
  side at the ridges (row 5 left, row 9 right), so it reads as a crystal cluster, not a crate or a
  grille like the boxes of days 4 and 5.
- An empty shelter is a full gold hatch `ww/ww`; a robot home is `bb/ww` (robot on its lit hatch).
- Silhouette at 1x: a jagged block with three bright slots, a white dot and a gold square in each.

## Motion

One broadcast step per frame, 4 frames at 3 fps (as days 6 and 8, so each step is seen). The crystals
never move except the glint.

| Frame | Top robot | Middle robot | Bottom robot | Glint |
| --- | --- | --- | --- | --- |
| 0 (the still) | cell 2 | cell 3 | cell 4 | row 1, column 1 |
| 1 | cell 3 | cell 4 | home `bb/ww` | row 5, column 6 |
| 2 | cell 4 | home | home, pressed on the wall, stays | row 9, column 11 |
| 3 | home | home | home | all three at once: the harvest starts |

Frame 3 back to frame 0 is the one jump in the loop (the herd starting over), as the tail vanishing
was on day 8. Under reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x, 36, 40 and 48 px beside days 1 to 9 with
`extras frames frozen '/kit/emblem?year=2026&day=10' --crop .emblem-2026-10 --at 0`, and the loop with
`extras frames real '/kit/emblem?year=2026&day=10' --crop .emblem-2026-10 --for 2000`. Confirm at 40 px
that the three robots read as separate white dots and the hatches as gold squares (if `bb/ww` reads
as one blob, the builder may give a home robot a one pixel `c` gap row by dropping the shelter to one
gold row); that `--violet-a` on `--cool-c` keeps the ridges apart from the corridors in light and dark
themes; and that the robots stay clear of the spark glints (both pale).

## Decided

- The still shows the robots out and the shelters empty: the herding is the story, the landing is
  the hover.
- Three corridors, not a winding maze: in 16 cells a real maze would leave no room for robots to move.

No questions. No kit part or tool is missing; `emblem.json` and `/kit/emblem` cover it as they are.

## Developer's answers (approved 2026-12-10)

- No open questions; approved as planned.
