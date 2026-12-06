# Scene plan: 2026 day 6, Obscured Airfield

## Panel

`{ "size": "tall", "title": "Obscured Airfield" }`. Core 21 by 14 cells, the same box as days 3 to 5,
so it should land near 22 px on a desktop and 16 px on a phone (to be measured). One core; no stacked
arrangement.

## Mechanism and twist

- **Mechanism:** the lamps with fewer than four wires light first, because those are the grid's rim;
  pulled out of the knot, they spread into a square and drag the one dark lamp, tied in on every side,
  into the middle, where the light reaches it last. That last lamp is the centre.
- **Twist (hover):** the square is right, but it might be turned or mirrored. The sheet turns and
  flips until lamps 1, 2 and 3 sit in their painted marks. Two marks can match a mirrored sheet; only
  the third catches it. Then the lamp the crew asked about lights up where it really belongs.

## The made up example

A 3 by 3 grid of lamps, each lamp drawn as its number tag (a digit). Lamps sit 6 columns and 3 rows
apart (square on screen, as day 3's trees are), with wires `-----` and `|` between neighbours. Lamp
5 sits in the centre and stays there through every turn, because a square always turns about its
centre.

Positions are `(x, y)` from the centre, with y growing downward. Marks: `[1]` at (1,0) right middle,
`[2]` at (-1,0) left middle, `[3]` at (1,-1) top right. The lamp asked about is 6.

```
S0, as idle unfolds it    S1, after a quarter turn    T, after a top over bottom flip
  6  1  3                   9  7  6                     8  4  3
  7  5  4                   2  5  1                     2  5  1
  9  2  8                   8  4  3                     9  7  6
```

Checked by hand. Clockwise on screen is `(x,y) -> (-y,x)`; every lamp of S0 lands where S1 shows it
(6 goes from (-1,-1) to (1,-1), 2 from (0,1) to (-1,0), and so on). The flip is `(x,y) -> (x,-y)`.
Marks are checked in order 1, 2, 3, stopping at the first miss, as the code's `all` does:

| try | `[1]` (1,0) | `[2]` (-1,0) | `[3]` (1,-1) | ends |
| --- | --- | --- | --- | --- |
| S0 at rest | holds 4 | | | miss on the first mark |
| S1 after a quarter turn | 1 | 2 | holds 6; 3 sits right under it, mirrored | miss on the third: the near miss |
| T after the flip | 1 | 2 | 3 | holds; lamp 6 lights at (1,1), bottom right |

Part 1 in the same grid: all eight lamps around the edge have 2 or 3 wires, 5 has four, so the edge
lights first and the light reaches 5 one step later. Nothing comes from a puzzle input or the puzzle's
own example (its grid, ids and anchor spots are not used).

## How the moves play

Lamps that are dark are `dim` digits; lit lamps are `warm` through `Canvas.light`. Wires are `line`
while slack, `mid` once taut, always drawn with `Canvas.line` between the two lamps' current cells,
so the knot loosens by itself as lamps move. The ground crew's mitten (`w`, `text`, as day 5's) is the
cause of every move: it grips a lamp one cell up and left of it and rides with it. Marks are painted
on the tarmac in `violet`: brackets around the slot and the number one cell outside the grid edge.
A mark that holds the right lamp steps up to `bright` violet; a wrong one turns `red` with an `x` in
the painted number's place, as day 3's pegs do.

- **Turn:** every lamp moves on a circle about lamp 5 (angle in square units, then times 6 across and
  3 down, rounded to cells), 900 ms, ease in and out, like day 3's swing. At 45 deg the corners reach
  8 columns and 4 rows out, inside the core.
- **Flip:** a sheet turned over about an axis through lamp 5: each lamp's distance from the axis
  scales by `cos`, so the rows close in, cross and open the other way, 900 ms. The edge on pose (all
  lamps on the axis row, drawn as a `=====` sheet edge) holds 150 ms, so the lamps hidden there are
  gone longer than the vanish check's 70 ms. Digits never mirror; the tags hang the right way round.

## Loops

**Idle, 8800 ms.** The tangle: the nine lamps scattered over the core's middle (about 17 by 9 cells),
every wire crossing at least one other. The build picks the spots; each corner rests at least 6
columns from its slot so its pull reads as travel.

| beat | ms |
| --- | --- |
| the tangle rests; the wind rattles two wires one cell and back (anticipation) | 0 to 500 |
| edge lamps light one by one, 90 ms apart, `faint` then `lit`; lamp 5 stays dim | 500 to 1300 |
| four corner pulls, 600 each: mitten to the lamp (150), a tug one cell back (100), drags it to its corner slot on an eased curve (350). An edge lamp glides to its slot 100 ms after its second corner lands, pulled by both wires (follow through) | 1300 to 3700 |
| lamp 5, alone and dark, is drawn to the middle by its four wires going taut | 3700 to 4300 |
| a spark (`*`, `warm`) runs in along each of the four wires from the edge lamps | 4300 to 5100 |
| lamp 5 flares, steps to `bright`, settles at `lit` (`STILL` = 5900) | 5100 to 6700 |
| the edge lamps step back down to dim; lamp 5 last | 6700 to 7300 |
| a gust (`'` `,` drifting right) crosses and tosses the lamps back to their tangle spots, right to left as it passes, ease in | 7300 to 8500 |
| rest | 8500 to 8800 |

Main action (lighting, pulls, centre, spark): 52%. Reset and rest: 24%.

**Hover, 9900 ms, loops.** Starts from S0 untangled, lamp 5 lit, as idle leaves it.

| beat | ms |
| --- | --- |
| the three marks paint on, 120 ms apart (typed) | 0 to 400 |
| try S0: `[1]` checks, holds 4, turns red | 400 to 1150 |
| mitten grips lamp 6 (top left), tugs back, turns the sheet a quarter clockwise | 1150 to 2200 |
| try S1: `[1]` bright, `[2]` bright, `[3]` holds 6 and turns red while lamp 3 blinks red just below it; held 700 | 2200 to 3500 |
| mitten grips the top edge, tugs up, flips the sheet top over bottom | 3500 to 4550 |
| try T: the three marks step to bright, 300 apart, then all flare together | 4550 to 5850 |
| lamp 6 flares gold at the bottom right; its slot's corners light (`HOVER_STILL` = 6500) | 5850 to 7250 |
| the runway's edge lights (scenery, `ice`) come on outward from the grid, 80 ms apart | 7250 to 8050 |
| lights step down, marks wipe, and the sheet flips corner over corner back to S0 (one move: `(x,y) -> (-y,-x)`, axis from top right to bottom left) | 8050 to 9650 |
| rest | 9650 to 9900 |

Main action (tries, turn, flip, reveal): 69%.

## Still frames

`STILL`: idle, S0 laid out, the edge lit, lamp 5 flaring. `HOVER_STILL`: T held, all three marks
bright, lamp 6 gold. Rough sketch of `HOVER_STILL` (core columns 0 to 20, lamps at 4, 10, 16):

```
     ___                      tower edge in the fog (scenery, outside the core)
    |:::|   .  .   .
            8-----4----[3] 3  painted 3 beside its slot
            |     |     |
            |     |     |
         2 [2]----5----[1] 1
            |     |     |
            |     |     |
            9-----7-----6     6 gold, haloed
     _____________________    runway edge
     o   o   o   o   o   o    edge lights, ice, lit in hover
```

Around the core: fog drifting through in `dim` (`scroll`), the control tower's grey flank looming at
the left in `line`, the wet runway edge and its row of edge lights, dim at idle. Nothing else moves
while a lamp or the sheet does.

## Kit

Everything needed exists in `#lib/scene.js`: `Canvas` (`line`, `light`, `sprite`), `place`, `scroll`,
`Beats`, `quadInOut`, `cubicOut`, `lerp`. The turn and flip are a few lines of day local maths, like
day 3's swing. No new kit part or tool.

## Questions

1. **Grid size.** A 3 by 3 grid fits a tall panel through a 45 deg turn, but its rim is all one ring,
   so idle's light takes one step inward. A 5 by 5 grid would show the light working in ring by
   ring (edge, then inner ring, then centre), but turned 45 deg it needs about 24 columns: a
   `splash` panel (48 by 14). Day 1 already holds one of the year's one or two splashes. The plan
   takes 3 by 3 in `tall`.
2. **Try order.** The code tries all eight orientations in a fixed order (four turns, then each
   mirrored) and shifts the grid so lamp 1 always lands; the scene keeps the centre fixed and shows
   three tries a person would make (as it lies, a quarter turn, a flip). Fine, or follow the code's
   order (five tries, the fifth a corner over corner flip, about 3 s longer)?
3. **No near miss in idle.** Part 1 floods in from the edge rather than searching, so idle has no
   misses; the beat that builds is the knot loosening around the one dark lamp left. Fine?

## Developer answers (approved plan)

1. 3 by 3 grid in the tall panel.
2. Three tries a person would make (as it lies, a quarter turn, a flip), not the code's order.
3. No near miss in idle is fine; the loosening knot carries it.
