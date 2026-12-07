# Day 7 emblem plan: the shovel and the X on the ash

## The object

The emergency shovel planted in a mound of volcanic ash beside a red X: part 1 is the chain of
clues that finds the shovel, part 2 is the X that every clue hems in, and the two together are the
day's treasure hunt in one picture.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `a` | `--cool-a` | lit top and left edges of the shovel (light from the top left, as on days 1 to 6) |
| `m` | `--cool-mid` | the shovel's grip, shaft and blade |
| `d` | `--dim` | the ash mound |
| `r` | `--red-a` | the X, the one thing to look at: treasure map red |
| `o` | `--warm-b` | the lava seam glowing under the ash: heat, and the only sign of the volcano |

Five keys. The X is `--red-a`, not the year's gold, so it stays apart from the orange lava: red
and orange sit on different ramps, the X is thin single pixel strokes on the ash, and the lava is
a solid band at the foot. It is the one red on the year's seals, which suits the one spot marked.

## Sketch (the still, 16 by 16)

```
................
..aaamm.........
..a...m.........
..aaamm.........
....am..........
....am..........
....am..........
...aamm.........
...ammm.........
...ammmdddddd...
..ddddddrdddrd..
.ddddddddrdrddd.
ddddddddddrddddd
dddddddddrdrdddd
ddddddddrdddrddd
ooo.oooooo..oooo
```

- The shovel stands upright on the left: a D grip (rows 1 to 3), a two pixel shaft, and a blade
  with shoulders that sinks into the mound at row 9.
- The mound rises from the full width at the bottom to a hump on the right; the 5 by 5 X sits on
  its face, centred at column 10, row 12.
- The bottom row is a lava seam with two dark breaks, so it reads as a glowing crack, not a floor.
- Silhouette at 1x: a spade stuck in a dark heap, with a red cross on the heap. Nothing in the
  earlier emblems is a tool or a mound, so it sits apart from the boxes of days 4 and 5.

## Motion

On hover the X pulls together from its four tips to the centre, like the clues closing in from
every side until one spot fits (the story's "lines pulling tight until they cross at the X").

| Frame | X pixels shown |
| --- | --- |
| 0 (the still) | the whole X, centre included |
| 1 | none: bare ash |
| 2 | the four tips (rows 10 and 14) |
| 3 | plus the inner four (rows 11 and 13) |

4 frames at 4 fps, one closing per second; the centre lands on frame 0, the found spot. Only X
pixels change (to `d` when hidden); the shovel, mound and lava never move (no lava creep), so the
X is the only motion. Under reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x, 36, 40 and 48 px beside the day 1 to 6 emblems with
`extras frames frozen '/kit/emblem?year=2026&day=7' --crop .emblem-2026-7 --at 0`, and the loop
with `extras frames real '/kit/emblem?year=2026&day=7' --crop .emblem-2026-7 --for 2000`. Confirm
at 40 px that the shovel reads as a shovel (not a key or a signpost), that the single pixel red X
reads as a cross on the `--dim` ash and not as noise, in light and dark themes, and that the red X
and the orange lava read as two colours, with the lava never pulling the eye harder than the X. If the X is lost at 40 px, the builder may thicken its centre to a plus of five pixels.

## Decided

- The X is `--red-a`, not gold.
- No lava creep; the X is the only motion.

No questions left. No kit part or tool is missing; `emblem.json` and `/kit/emblem` cover it as
they are.
