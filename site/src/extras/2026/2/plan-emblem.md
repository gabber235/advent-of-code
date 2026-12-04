# Day 2 emblem plan: the field robot on the rainbow line

## The object

The squat field robot, braked on the farm's line with its watering can arm pouring onto the next
waypoint: the machine that rolls from colour to colour, which is the whole puzzle of the day.

## What changed since the first plan

- The ground is now a short strip of four waypoints in orange, yellow, green and blue, the replay's
  colour mapping (`colors.ts`), so the seal hints at the rainbow line. This breaks the one warm accent
  rule on purpose, as the developer chose (option B).
- `--dim` is dropped. The shade now comes from the page background showing through one pixel gaps.

## Palette

| Key | Token | Robot | Strip |
| --- | --- | --- | --- |
| `a` | `--cool-a` | lit top and left edges, hopper top, arm | the green waypoint |
| `m` | `--cool-mid` | body, wheels, spout | |
| `b` | `--cool-b` | window, antenna light, drops | the blue waypoint |
| `w` | `--warm-a` | | the yellow waypoint |
| `o` | `--warm-b` | | the orange waypoint |

Why `--dim` is the one to go: the four waypoint tokens are fixed by the replay's mapping, and the robot
needs `--cool-mid` for its body, so that is five already. Green and blue double as robot tones, which
ties the machine to its line.

## Shading without `--dim`

The darkest colour on screen is the background (`--bg`), so the shaded side is drawn as missing
pixels, always on the bottom and right, away from the top left light:

- an empty row under the body, so the body casts a seam of shadow onto the wheels;
- open wheel hubs, and each wheel's bottom right pixel left out;
- the arm stands one pixel off the body below its joint.

Lit faces stay `--cool-a`, the mass `--cool-mid`. It is flatter than the day 1 train (two tones and a
gap instead of three tones), and I will check at 40 px that the gaps read as shade, not as holes.

## Sketch (the still, 16 by 16)

```
................
................
....b...........
....a...........
...aam..........
...amm..........
.aaaaaaa........
.abbmmmmaaa.....
.abbmmmm..am....
.ammmmmm..m.....
.mmmmmmm........
..........b.....
.aam.aam........
.a.m.a.m..b.....
.mm..mm.........
.ooo.www.aaa.bbb
```

- A box body (7 by 5) with a window at the front left, a hopper and an antenna on top, and an arm
  reaching right and bending down into a spout.
- Its two wheels stand on the orange and yellow waypoints it has passed; the drops fall onto the green
  one, and the blue one waits ahead. Read left to right, the strip is the ring order.
- Silhouette at 1x: a boxy cart on wheels with a hook shaped arm, above a dashed coloured line.

## Motion

The watering can patters onto the green waypoint: two frames at 4 fps, the drops stepping down one row
(rows 11 and 13 in the still, rows 10 and 12 in frame 1). The robot and the strip hold still. Under
reduced motion the seal shows the still.

## Checks when building

Render at 1x, 2x and as the 48 and 40 px seal beside the day 1 train and the day 3 pines with
`extras-frames`. Confirm the four waypoints stay four separate colours at 40 px, the seam and hubs read
as shade, and the multicoloured strip does not pull the eye harder than the robot.

## Approval

Approved by the developer. If the shading gaps read as holes at 40 px, the builder may drop a gap or move the robot up a row; the developer judges the drawing at the built piece review.
