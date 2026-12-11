# Scene plan: Sprawling Warehouse

**Panel:** `{ "size": "tall", "title": "Sprawling Warehouse" }`, one core of 21 by 14 cells.

## Mechanism and twist

- **Mechanism (idle, part 1):** you run the program by hand: pi's box starts on its shelf bay and
  each line either slides it along the shelf or folds it over a mirror point, but a gated line only
  acts when a gate post rising at its threshold lets the box through.
- **Twist (hover, part 2):** the manual says to run it the other way, so every shelf goes through at
  once as a band of numbered boxes: each gate cuts the band, one piece slides or folds over, pieces
  pile on each other, and a needle at pi's number lights every box in its stack and the shelves they
  came from.

## The made up example

Ten shelf bays, `0` to `9`; pi's item number is `7`. Three program lines (the panel's own short
form, drawn on the printout):

```
a-4 if>6     acc = acc + -4 if acc > 6
6-a if<3     acc = 6 - acc  if acc < 3   (mirror point 3)
12-a         acc = 12 - acc              (mirror point 6)
```

Checked by hand:

- **Part 1**, from 7: line 1 gate open (7 > 6), 7 slides to 3; line 2 gate shut (3 is not < 3: the
  near miss), stays 3; line 3 folds 3 over 6 to 9. The box ends on shelf 9.
- **Part 2**, the band 0 to 9, each bay a column stack (bottom first):

| after | stacks |
| --- | --- |
| start | 0 1 2 3 4 5 6 7 8 9, one each |
| line 1 | piece `789` slides to bays 3 to 5, on top: bay 3 [3,7], 4 [4,8], 5 [5,9] |
| line 2 | piece `012` folds over 3, reversed: 2 to bay 4, 1 to bay 5, 0 to bay 6; bay 3 [3,7], 4 [4,8,2], 5 [5,9,1], 6 [6,0] |
| line 3 | every column folds over 6: bay 6 [6,0], 7 [5,9,1], 8 [4,8,2], 9 [3,7] |

  Bay 7 holds shelves 5, 9 and 1: each runs to 7 (1: 1, 5, 7; 5: 5, 5, 7; 9: 5, 5, 7). Nothing
  leaves bays 0 to 9, so no box drops off the shelf. No count is printed; the lit stack shows it.

## Layout (core rows)

Bay `i` sits at column `2i+1`; the even columns between bays hold gate posts. A gate for `> 6` stands
at column 14, for `< 3` at column 6; mirror point 3 is column 7, mirror point 6 is column 13.

| rows | what |
| --- | --- |
| 0 | ceiling beam |
| 1 to 3 | clear headroom for arcs (line 3's columns fold over from the 3 high stack) |
| 4 to 6 | stacks, up to 3 high; row 6 sits on the shelf |
| 7 | shelf plank (`=`), gate posts rise from it, the mirror point shows as `^` under it |
| 8 | bay labels `0 1 2 ... 9` |
| 9 | lower plank |
| 10 to 12 | the desk: the printout's three lines with a cursor `>` at left, the manual binder `[M]`, you (`o`, `/|\`) under the hanging lamp at right |
| 13 | desk edge and floor |

Around the core the warehouse goes on: dim shelving with dim boxes and dim labels to both sides, the
far wall dark above, and far off on the floor row a dim forklift creeping along (`scroll`), outside
the core only so it never competes with the shelf.

**Tones, one job each:** shelving, planks and labels `line`/`dim`; pi's box and anything that is pi
(the box, the needle, the lit stack, the hit label) `warm`; the band `cool`, the piece moved on
line 1 `violet`, the piece folded on line 2 `ice`; gate posts and mirror points `mid`; a shut gate
and its `x` `red`; printout `text`, its cursor `cool`.

## Idle loop (8400 ms): one box, three lines

| ms | beat | ends |
| --- | --- | --- |
| 0 to 600 | pi's box `#` is lowered onto bay 7, its light steps up | |
| 600 to 1900 | line 1: cursor steps (150), post rises at col 14 a row at a time (300), the box is on the open side, so it slides 4 bays left, easing in and out (700), the post sinks (150) | moves |
| 1900 to 3500 | line 2: cursor (150), post rises at col 6 (300), the mirror at col 7 glints faint (200), the box leans toward it and the post turns `red` with an `x` over the box (600), post sinks (350) | near miss, stays |
| 3500 to 4900 | line 3: cursor (150), mirror `^` at col 13 lights (250), the box arcs over it from bay 3 to bay 9 (12 columns, 3 rows high, 900), lands (100) | hit |
| 4900 to 7400 | label `9` flares and settles, the box glows bright; held (`STILL` 6000) | |
| 7400 to 8400 | filed: the box's light steps down to dark and it is gone, the cursor runs back to line 1 | seam |

## Hover loop (11000 ms): every shelf at once

Starts with the band already on the shelf, `0` to `9` in `cool` over their labels.

| ms | beat |
| --- | --- |
| 0 to 700 | the manual on the desk flops open, the cursor jumps to line 1 |
| 700 to 2700 | line 1: post rises at col 14 and cuts the band (300); `789` turns `violet`, lifts a row (300), slides 4 bays left (800), settles on top of `345` (200); post sinks (400) |
| 2700 to 5100 | line 2: post rises at col 6 (300); `012` turns `ice` and folds over the mirror at col 7, one arc per box staggered 80 ms (0 to bay 6, 1 to bay 5, 2 to bay 4), each landing on its bay's stack and reading `2 1 0` (1300); post sinks (400) |
| 5100 to 7300 | line 3, no gate: mirror at col 13 lights (300), columns 3, 4 and 5 fold over it to 9, 8 and 7 as rigid stacks, outermost first, 150 ms apart (1500); bay 6 stays |
| 7300 to 9300 | a warm needle drops over bay 7 (300); its three boxes light bottom to top, 200 apart; then labels `5`, `9`, `1` light below, aisles lighting one by one (900) |
| 9300 to 9800 | held (`HOVER_STILL` 9500) |
| 9800 to 11000 | every box hops home to its own bay, staggered 60 ms, lights stepping back to `cool`; the needle lifts (seam) |

## Stills

```
_____________________     STILL (idle 6000): the box on
                          shelf 9 after the fold, label 9
                          flared warm
                   #
=====================
 0 1 2 3 4 5 6 7 8 9
=====================
 >a-4 if>6       _n_
  6-a if<3        o
  12-a     [M]   /|\
=====================
```

```
_____________________     HOVER_STILL (9500): the needle on
                          bay 7, its stack 5 9 1 lit warm,
               v          labels 1, 5 and 9 lit below
               1 2
             0 9 8 7
             6 5 4 3
=====================
 0 1 2 3 4 5 6 7 8 9
```

## Kit

All from `#lib/scene.js`: `Canvas` (`light` for the box, needle, labels and lit stack; `sprite`,
`set`, `line` for posts), `cellArc` for every fold and hop, `Beats`, `cellGlow` steps, the easing
curves, `place`, `scroll` for the forklift. No new kit part or tool.

## Questions

- **Short folds.** Two moves travel only 4 columns: box 2 folding to bay 4 on line 2, and column 5
  folding to bay 7 on line 3. The craft guide asks 8 columns for a thrown thing; I read these as one
  fold with the longer arcs beside them, not throws. Fine, or change the example so every fold is
  8 or more?
- **The manual gag.** The hover opens with the binder flopping open on the desk (700 ms) before the
  band runs. Keep it, or start straight on line 1?
- **Idle seam.** The filed box's light steps down to dark at the loop's end, then the next box is
  lowered in. It is a glow stepping off, not a fade, but say if you would rather the box hop back to
  bay 7.

## The developer's answers

1. Accept the two short folds as parts of one fold.
2. Keep the manual flopping open at the start of the hover.
3. The idle seam as planned is fine.
