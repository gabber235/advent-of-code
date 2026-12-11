# Day 11 emblem plan: the gold pi over its register

## The object

A big gold pi, the item the whole warehouse trip is for, standing over a short number line where the
program's one register (an ice bead) steps along and, on hover, flips across a fixed mirror post.
The pi is what a solver remembers ("find the printed copy of pi"); the bead and its mirror flip are
the day's one trick (a line either adds to the number or turns it around a fixed value).

Weighed and dropped:

- The coffee soaked CRT: the comedy's best prop, but a screen in a box reads like day 5's oven and
  day 4's printer at 40 px, and it tells the accident, not the puzzle.
- The manual binder on a shelf: another box (days 4, 5, 10), and its joke needs words.
- A pi glyph is a new outline for the year (a bar on two legs), unlike any earlier seal.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `w` | `--warm-a` | the lit face of the pi (top of the bar, left side of each leg): the prize, the thing to look at |
| `o` | `--warm-b` | the pi's shaded underside and right edges; light from the top left as on days 1 to 10 |
| `b` | `--cool-b` | the register, a 2 by 2 ice bead |
| `m` | `--cool-mid` | the mirror post, the fixed value a line flips the number around |
| `d` | `--dim` | the number line the bead runs on |

Five keys. Gold for the item, cool for the program's machinery, so the two halves never mix.

## Sketch (the still, 16 by 16)

```
................
.wwwwwwwwwwwwww.
wooowoooowooooo.
....wo...wo.....
....wo...wo.....
....wo...wo.....
....wo...wo.....
...wo....wo.....
..wo.....wo.....
.wo.......wwo...
................
................
.......mm.......
.......mm.bb....
.......mm.bb....
dddddddmmddddddd
```

- The pi: a two row bar with a hook down at its left end, legs two wide, the left foot curving out
  to the left, the right foot kicking out to the right (rows 1 to 9).
- Two empty rows keep the glyph apart from the machinery below, so at 40 px it is a pi over a line,
  not one blob.
- The mirror post sits on columns 7 and 8; the axis is between them, so a bead on columns c and c+1
  mirrors to 14-c and 15-c.
- Silhouette at 1x: a pi, a tall post, a dot on a line.

## Motion

On hover the program runs a few lines: the bead steps right (an add), then flips across the post (a
subtract from the fixed value), then steps again. Only the bead moves; the pi and the post stay
still.

| Frame | Bead columns | Line it shows |
| --- | --- | --- |
| 0 (the still) | 10 to 11 | the start, right of the post |
| 1 | 12 to 13 | add |
| 2 | 2 to 3 | flip around the post (mirror of 12 to 13) |
| 3 | 4 to 5 | add |
| 0 again | 10 to 11 | flip around the post (mirror of 4 to 5) |

4 frames at 3 fps, as days 6, 8, 9 and 10, so each step is seen. Every move, the loop seam included,
is a small step right (an add) or a jump across the post (a flip), so the flip reads as the turn
and the loop has no restart jump. Under reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x and as the 36, 40 and 48 px seals beside days 1 to 10 with
`extras frames frozen '/kit/emblem?year=2026&day=11' --crop .emblem-2026-11 --at 0`, and the loop
with `extras frames real '/kit/emblem?year=2026&day=11' --crop .emblem-2026-11 --for 2000`. At 40
px (the site has only the dark theme), confirm that the pi reads as pi (not a table or a gate), that `w` and `o` read as
one gold object lit from the top left, and that the bead and post stay apart from the line. If the
right foot makes the pi look lopsided, the builder may drop its third pixel.

## Questions

1. The emblem draws pi as its glyph: the item is a printed number, so its readable side is the
   symbol. If the developer would rather have a thing than a sign, the fallback is the coffee
   soaked CRT with a tipped mug (beige box in `--dim`, a dark screen, warm coffee; hover: the
   screen shrinks to a line and a dot). I recommend the pi.

No kit part or tool is missing; `emblem.json` and `/kit/emblem` cover it as they are.

## The developer's answers

1. The pi glyph, as planned.
