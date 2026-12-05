# Day 5 emblem plan: the microwave with the four digit screen

## The object

The break room microwave seen from the front, its dark window on the left and its keypad on the right
under a four cell screen: the gadget the Elves cannot work, and the screen whose four digits are the
whole limit of part 2.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `a` | `--cool-a` | lit top and left edges (light from the top left, as on days 1, 3 and 4), the keys, the lunch dome |
| `m` | `--cool-mid` | the body, the door edge, the plate |
| `d` | `--dim` | shaded right and bottom edges, the door seam, the feet, the counter |
| `c` | `--cool-c` | the dark glass of the window and the unlit screen cells |
| `w` | `--warm-a` | the one warm accent: the lit digits on the screen |

Five keys, the same family as the day 4 container, so the two seals sit together. The story calls the
screen green, but green is the whole body here; warm gold makes the digits the thing to look at.

## Sketch (the still, 16 by 16)

```
................
................
.aaaaaaaaaaaaaa.
.ammmmmmmdmmmmd.
.accccccmdcccwd.
.accccccmdmmmmd.
.accccccmdamamd.
.accaaccmdmmmmd.
.acmmmmcmdamamd.
.accccccmdmmmmd.
.ammmmmmmdamamd.
.dddddddddddddd.
..d..........d..
dddddddddddddddd
................
................
```

- A box 14 wide and 10 tall standing on two feet on the counter.
- Left: a 6 by 6 window of dark glass with a lunch on a plate inside (a lit dome on a flat plate).
- A dim seam splits the door from the panel.
- Right: the screen on top, four cells; in the still only the rightmost is lit, the blank zero. Below
  it, six keys in two columns, the story's six buttons.
- Silhouette at 1x: a wide box on short legs with a window, which reads as a microwave and not a TV
  because of the keypad strip.

## Motion

On hover the screen fills up as digits are tacked on, one press per frame, and the pressed key sinks.

| Frame | Screen (cols 10 to 13) | Pressed key |
| --- | --- | --- |
| 0 (the still) | `cccw`: one digit | none |
| 1 | `ccww` | top left key goes `d` |
| 2 | `cwww` | middle right key goes `d` |
| 3 | `wwww`: the screen is full | bottom left key goes `d` |

4 frames at 4 fps, then back to one digit. Only the screen row and one key change; the box, the window
and the lunch never move. Under reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x and as the 48 and 40 px seal beside the day 1 to 4 emblems with `extras frames`.
Confirm the window glass (`--cool-c`) stays apart from the `--dim` seam and edges at 40 px, the four
screen cells read as four steps, and the keys read as a keypad, not noise. If the glass melts into the
seam, the builder may swap the seam to `--cool-mid` with a one pixel gap.

## Developer decisions

Digits stay warm gold.
