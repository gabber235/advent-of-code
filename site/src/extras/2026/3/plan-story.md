# Story beat plan: 2026 day 3, Foggy Forest

## The beat

**In the foggy forest you hold up the tree map; a square of four trees lights up on it, the guide
Elf taps the sheet, and the square turns on its centre into a diamond while an Elf bottles the
dripping petrichor.**

What changed since the last beat (day 1, the dusty shed):

- The train has left the shed: its box car and flat car stand on rails that run into the trees.
- The flat car carries a new top row of **thunder crates** `[*]` from the farm (day 2 has no beat,
  so this is where its cargo first shows).
- **You** appear for the first time, kneeling with the map held over your head.
- The **guide Elf** (brimmed hat `_^_`, scarf `~`) is no longer chasing her hat; she points.

## Still frame (STILL = 10400 ms)

72 x 18. The diamond is lit, the old square's corner trees still glow faintly where the corners
left, a drop is falling into the jar.

```
 /\    /\    /\    /\    /\    /\    /\    /\    /\    /\    /\ /\ /\
                           :     :     :     :     :     :     /  \  :
                           :     :     :     :     :     :    /    \ :
                           :  .-------------------.:     :    `-||-' :
                     . ~. ~:~~| A   .   A   .   A |. ~. ~:~~ ~ .||. ~. ~
                           :  |       /   \       |:     _______||   :
 __        __   [*][*][*]  :  | .   /   .   \   . |:     :     :||   :
|  |      |  |  [#][=][%]  :  |   /           \   |:     :     :||   :
|  |      |  |  [#][=][%]  :  | A   .   A   .   A |:     :     :||   :
|  |      |  |  [#][=][%]  :~~|   \           /   |. ~. ~:~' ~ .||. ~. ~
|  |      |  |  [#][=][%]  :  | .   \   .   /   . |:     :     :||   :
|__|______|__| |_________| :  |       \   /       |:     :     :||   :
(o)(o)  (o)(o)- (o)(o)(o)  :  | A   .   A   .   A |:     :     :||   :
===========================:  '-------------------':     :(_)  :||   :
                                       | |          _^_    ^
                                       \O/          \o~   \o/
                                        |            |\    |
 ,   ,   ,   ,   ,   ,   ,   ,   ,   , / \   ,   ,  / \  ,/ \,   ,   ,
```

The same map earlier in the loop, with the axis square lit:

```
.-------------------.
| A-------A-------A |
| |               | |
| | .   .   .   . | |
| |               | |
| A   .   A   .   A |
| |               | |
| | .   .   .   . | |
| |               | |
| A-------A-------A |
'-------------------'
```

## Blocking

| Who or what | Where (cols, rows) | Notes |
| --- | --- | --- |
| Box car, flat car | 0 to 25, rows 6 to 12; rails row 13 | Sprites copied from the day 1 beat; engine off frame left. Flat car top row becomes `[*][*][*]` (warm). |
| Far trunks | every 6 cols from 27, rows 1 to 13, `dim` | Neat spacing hints "planted". |
| Fog | bands on rows 4 and 9 (`~ .`, `dim`/`line`) | Drifts right; thins and thickens over far trunks. Passes behind the map, the near tree and the figures. |
| Map sheet | 30 to 50, rows 3 to 13, opaque | A 5 x 5 lattice of points 4 cols and 2 rows apart; trees `A` on the 3 x 3 even points (a planted grid). |
| You | 39 to 41, rows 14 to 17 | Arms up holding the sheet's bottom edge; never moves. |
| Guide Elf | 52 to 54, rows 14 to 17 | Points up left at the sheet edge; steps one col in and out. |
| Near tree | trunk 64 to 65, canopy rows 0 to 3, branch row 5 from 57 | The drip falls from the branch tip at col 59. |
| Jar Elf | 58 to 60, rows 14 to 17; jar row 13 | Jar held above the head row (craft rule). A basket of full jars at its feet, cols 61 to 65, rows 16 to 17. |

Every mark on the map stays inside the sheet. The square's lines run on the lattice rows and
columns; the diamond's lines (slope 2 cols per row) pass only over bare points `.`, never over a
tree. The turn moves the four corners **along the square's own edges** to the edge midpoints, so
every frame of the turn is a true tilted square and no line crosses a tree.

## Choreography (PERIOD = 24000 ms)

| ms | Motion |
| --- | --- |
| always | Fog drifts on the running clock (like the day 1 snow), so it carries across the loop seam. Quiet secondary. |
| 0 to 1500 | Quiet. |
| 1500 to 1900 | The middle thunder crate rumbles: jitters one col and back twice, a `'` spark above, warm to hot to warm. |
| 2600 to 3400 | The four corner trees light one after another, clockwise, 200 ms apart, each stepping `dim`, `mid`, `warm`, `hot`. |
| 3400 to 4400 | The square traces itself clockwise from the top left corner, 250 ms per edge, lines `warm`. |
| 4400 to 6800 | Hold. |
| 6800 to 7000 | Guide Elf anticipation: crouches back one frame. |
| 7000 to 7600 | Guide Elf steps one col left and raises her arm `\o~`. |
| 7600 to 7800 | She taps: the sheet's right edge flashes `hot` and settles (a hard thing, no squash). |
| 7800 to 9400 | The square turns: corners slide along the edges to the midpoints, ease in and out, a 0.15 unit overshoot. The corners leaving the old trees leave them `warm` (the ghost). |
| 9400 to 9700 | Overshoot settles; the four midpoint trees reach `hot` as the corners land. |
| 9700 to 12700 | Hold the diamond; the ghost trees fade `warm` to `mid` by 11000. STILL sits here. |
| 12700 to 13500 | Diamond fades down the ramp: lines and corners `hot`, `warm`, `mid`, `dim`, gone; trees back to `mid`. |
| 13500 to 14300 | Guide Elf lowers her arm and steps back. |
| 14500 to 17600 | Three drops (14500, 15800, 17100) swell on the branch tip, fall 8 rows under gravity into the jar, `ice`. Each landing raises the fill one step. |
| 17800 to 18400 | The flip lid swings shut over the jar, a small twist wobble of one col. |
| 18400 to 19200 | The jar glows `ice` with a halo and settles. |
| 19400 to 20400 | The Elf moves the jar right, then down into the basket (never across its own body), and it sinks out of sight among the full jars. |
| 20400 to 21000 | The Elf lifts an empty jar back to the start pose. |
| 21400 to 23400 | A slow puff of steam rolls in from off frame left over the box car and thins into the fog band. |
| 23400 to 24000 | Quiet; `frame(24000)` equals `frame(0)`. |

No two main lines overlap; only the fog runs under everything.

## Build notes

- Module `site/src/extras/2026/story/3.ts` exporting `cols`, `rows`, `PERIOD`, `STILL`, `frame`
  (the `Beat` contract); seeded randomness only.
- Copy the `BOXCAR` and `FLATCAR` sprites and the guide Elf and working Elf rows from the
  day 1 beat (commit `0ce8287`, `site/src/extras/2026/story/1.svelte`).
- Watch at `/kit/story?year=2026&day=3` with `extras-frames --text pre`, playing and still, both
  sizes.

## Questions for the developer

1. **The squares play on the map, not in the forest.** A side view cannot draw a square on the
   ground without its lines crossing trunks, so the trees in the scene only set the mood and the
   held map carries the puzzle. Recommended. Or: light four real trees in the fog as well (two
   places lighting at once splits the eye).
2. **The earlier beats.** The day 1 beat lives only on an unmerged branch (old Svelte form) and day
   2 has no beat. This plan copies day 1's sprites and shows day 2 only as thunder crates. If day 2
   gets a beat later, "since yesterday" changes. Fine to go ahead as is?

## Approved by the developer

Approved as planned. The squares play only on the held map. Day 2 shows only as thunder crates on the flat car.
