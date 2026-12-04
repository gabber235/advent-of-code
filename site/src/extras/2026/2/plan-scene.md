# Scene plan: 2026 day 2, Fulminating Farmland

## The idea

- **Mechanism:** the robot reads its program one colour at a time and rolls ahead to the nearest
  waypoint of that colour, so the distance depends on the order.
- **Twist (hover):** the same tiles in a better order. At every stop the robot picks the colour that
  sends it furthest: its own colour is a full lap (6), the colour just behind it is next best (5).

## Panel

```json
{ "size": "wide", "title": "Fulminating Farmland" }
```

A long straight rainbow line wants width, not height. Core **48 by 4**: 22 px on a desktop, 16 px at
full phone width.

## The made up example

Program tiles: **o v r o**. The robot starts on red, waypoint 0. Waypoint `k` has colour `k mod 6`
(`r o y g b v`), one every 2 columns, with `-` track between.

| loop | order | hops | stops at waypoint | total |
| --- | --- | --- | --- | --- |
| idle (part 1) | o v r o | 1, 4, 1, 1 | 1, 5, 6, 7 | **7** |
| hover (part 2) | r v o o | 6, 5, 2, 6 | 6, 11, 13, 19 | **19** |

Hover by hand, following the code's greedy pick:

- on **r**, tiles {o, o, v, r}: r is 6, v 5, o 1. Takes **r** (full lap).
- on **r**, tiles {o, o, v}: v is 5, o 1. Takes **v** (next best).
- on **v**, tiles {o, o}: o is 2. Takes **o** (only choice).
- on **o**, tile {o}: o is 6. Takes **o** (full lap).

Waypoint 19 is at column 40, so the whole run fits in the core with no scrolling.

## What is on screen

| row | what |
| --- | --- |
| 0 | the **program tape** (4 colour letters) riding above the robot; the **odometer** fixed at the right |
| 1 | the **robot** `o[y]o`: wheels and a face that shows the colour it is heading for |
| 2 | the **rainbow track**, waypoints `dim` at rest, lit in their colour once passed |
| 3 | crop rows `,w,w` |

- Colours as in the replay (`colors.ts`, imported): r `red`, o `hot`, y `warm`, g `cool`, b `ice`,
  v `rose`.
- **Lit trail:** every waypoint the robot rolls over lights in its colour and stays lit. Its length
  is the comparison: 7 lit at idle, 19 at hover, laps showing as repeated rainbows.
- **Idle mark (hover only):** a faint stake `|` in `dim` on row 1 at column 16, right above
  waypoint 7, where the idle run stopped. One character, no colour, no label, no flare: a pencil
  tick, not a goal flag. It fades in during the hover's start beat (with the tiles, 400 ms), the
  robot rolls over it on its second stop (6 to 11) and draws on top, and it stays visible through
  the hold, so the hold shows the stake at 7 and the robot at 19 with the lit gap between. It fades
  out with the rewind. The idle loop never shows it.
- Around the core: the track and crops carry on left and right; storm clouds drift above with a
  thunder catcher that takes one quiet strike per idle loop (only during the hold); more crop rows
  below, with a gust rippling through them.

## Beats

One stop (both loops):

| beat | ms |
| --- | --- |
| read: the tile glows hot, the face types its letter, the target waypoint glows | 400 |
| hover only, scan: a highlight runs over the remaining tiles and lands on the best | 360 |
| anticipation: robot rocks back 1 column | 120 |
| roll: ease in and out, wheels spin `o 0`, trail lights, odometer ticks per waypoint | 200 + 250 per waypoint |
| brake: overshoots 1 column, settles | 150 |
| water: the waypoint flares hot and settles to its colour; the used tile fades dim | 380 |

Time is distance in both loops (same roll speed), so the hover run is visibly longer.

| loop | start | stops | hold | rewind | total |
| --- | --- | --- | --- | --- | --- |
| idle | tiles glow back up, 400 | 1500, 2250, 1500, 1500 | 1000, odometer `07` | robot rolls back, trail and odometer count down, 900 | **9050** |
| hover | 400, the idle mark fades in at 7 | 3110, 2860, 2110, 3110 | 1200: the trail flares end to end (40 ms per waypoint), odometer `19` hot | 1200 | **13990** |

## Stills (reduced motion)

`STILL`, the idle hold: the robot at 7, 7 waypoints lit, all tiles used.

```
               ovro                           07
              o[o]o
v-r-o-y-g-b-v-r-o-y-g-b-v-r-o-y-g-b-v-r-o-y-g-b-
,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w
```

`HOVER_STILL`, the hover hold: the robot at 19, three rainbows lit, the idle mark at 7.

```
                                       ovro   19
                |                     o[o]o
v-r-o-y-g-b-v-r-o-y-g-b-v-r-o-y-g-b-v-r-o-y-g-b-
,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w,w
```

## Choices made

- **No near misses:** nothing in this day misses or fails. The idle loop's equivalent is the short
  hops ending short at 7, and the hover's hit is reaching 19.
- **The tape is not reordered on screen.** Tiles cannot swap in one row without crossing each other,
  and the code also picks from a pool of counts. So in the hover the reading highlight jumps out of
  order (r, v, o, o) instead.
- **No goal flag.** The trail length and the odometer carry the comparison; the dim idle mark at 7
  only shows where the idle run ended, so the jump to 19 reads on first watch.
