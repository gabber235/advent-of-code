# Day 3 emblem plan: four pines in a tilted square

## The object

Four small pine trees standing at the corners of a tilted square, with a gold frame running between
them: the hidden order the day hunts for in the foggy forest, and the part 2 tilt at the same time.

A single tree would look like the stand-in tree every unsolved emblem shows, so the four trees and
their frame are what make this door read as day 3.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `a` | `--cool-a` | lit side of each pine (light from the top left, as on day 1) |
| `m` | `--cool-mid` | body of each pine |
| `d` | `--dim` | shaded right edge and trunks |
| `w` | `--warm-a` | the one warm accent: the square's frame |

Four keys, the same ramp and light as the day 1 train.

## Sketch (the still, 16 by 16)

```
................
.......a........
......amd.......
.....aammd......
.......d........
......w.w.......
..a..w...w..a...
.amdw.....wamd..
aammd.....aammd.
..d.........d...
...w.......w....
....w..a..w.....
.....wamdw......
.....aammd......
.......d........
................
```

- Each pine is 5 wide and 4 tall: tip, 3 wide tier, 5 wide tier, trunk.
- The square's corners sit on the four trunks; each side runs as a 1 pixel diagonal from trunk to
  trunk and slips behind the next tree's branches.
- Silhouette at 1x: a diamond of four dark triangles on a dotted gold diamond. At 22 pixels the
  frame reads as a dotted line, which is fine; the four trees carry the shape.

## Motion

On hover the frame traces itself, like lines drawn between corner trees on the map.

| Frame | Shows |
| --- | --- |
| 0 (the still) | the whole square |
| 1 | the side from the top tree to the right tree |
| 2 | plus the side down to the bottom tree |
| 3 | plus the side up to the left tree |

Then it loops back to the full square. 4 frames at 4 fps, one trip round the square per second. The
trees never move. Under reduced motion the door shows frame 0.

## Checks when building

Render at 1x, 2x and on a door beside the day 1 train with `extras-frames`; confirm the trees still
read as trees at 22 pixels and that the frame does not look like noise.

## Approved by the developer

Approved as planned. Hover motion: the gold frame traces itself one side at a time (not the fog wisp).
