# Scene plan: 2026 day 1, Dusty Shed

## The idea

- **Mechanism:** a gantry hook takes the shed's crates one at a time and stacks each one on its
  code's pile, so the plentiful codes grow tall. A level beam then comes down from above, and the
  first three piles it touches (the tallest) are lifted onto the train's three flat cars.
- **Twist (hover):** the beam rises from the floor instead. The first three piles it touches are
  the lonely single crates at the far end of the shed, and the hook walks the long way to load those.

The shed, the hook, the stencilled crates and the flat cars are the same as the replay's (hook on a
rail, crates with codes on them, cars at the floor), so the panel and the replay look like one world.

## Made up example

12 crates, one digit codes (nothing from the puzzle or its example):

```
arrival   6 3 6 1 6 3 2 3 9 1 8 3
piles     6:3  3:4  1:2  2:1  9:1  8:1     (in order of first arrival, left to right)
```

Checked by hand: 6 arrives 1st, 3rd, 5th (3); 3 arrives 2nd, 6th, 8th, 12th (4); 1 arrives 4th,
10th (2); 2, 9, 8 once each. 12 in all.

- Part 1, tallest three: **3, 6, 1** (4, 3, 2). The fourth is 1 tall, so no tie.
- Part 2, shortest three: **2, 9, 8** (1 each). The fourth is 2 tall, so no tie.
- The near miss: pile 6 leads from the first crate; 3 draws level on crate 8 and takes the lead only
  on crate 12, the last one.

## The tries

**Idle (part 1), 10 000 ms**

| Beat | ms | What happens |
| --- | --- | --- |
| Door opens | 0 to 700 | The rusty door on the right swings in, a wedge of light widens across the floor; the train and the empty floor come out of the dark (tones step `dim`, `line`, `mid`). |
| Counting | 700 to 5500 | 12 trips of 400 ms: a crate slides into the doorway, the hook drops, lifts it clear of every pile, carries it left and sets it on its pile. A lamp above the leading pile glows; it stays on 6 through the tie on crate 8, and on crate 12 it dims on 6 and lights on 3. |
| Beam down | 5500 to 6500 | A level beam (`-`, `ice`) steps down one row per 200 ms. Each pile it reaches lights warm: 3, then 6, then 1. Three lit, the beam flashes `hot` and stops one row above the singles, which stay dim. |
| Loading | 6500 to 8600 | Three trips of 700 ms: the hook lifts each lit pile whole, heaviest first, and sets it on a flat car, farthest car first so nothing passes over a loaded car. |
| Ready | 8600 to 9100 | The engine puffs steam and the cars jolt one cell and back. |
| Door shuts | 9100 to 10 000 | The door swings shut, the light narrows, everything steps back down to `dim`; the cargo and the singles step out with the dark. `frame(10000)` is `frame(0)`. |

Main action (counting, beam, loading): 79%.

**Hover (part 2), 6 600 ms, loops**

| Beat | ms | What happens |
| --- | --- | --- |
| Door opens | 0 to 500 | Light widens; the six full piles come out of the dark (counting was just seen in idle). |
| Beam up | 500 to 1400 | The beam starts at the floor and steps up. At the first row it reaches the tops of 2, 9 and 8; they light one after another, left to right. Three lit, it flashes and stops; pile 1 stands one row above it (the near miss). |
| Long walk | 1400 to 4100 | Three trips of 900 ms: the hook carries each single crate from the far end of the shed past the tall piles to a car, then comes back. |
| Hold | 4100 to 5300 | The three lonely crates sit warm on the cars; the tall piles dim to `line`. |
| Ready | 5300 to 5700 | The engine puffs, the cars jolt. |
| Door shuts | 5700 to 6600 | Dark again, the loop restarts. |

Main action (beam, long walk): 55%.

**Reduced motion:** `STILL` = 6400 (beam stopped, 3, 6, 1 lit, singles dim below it).
`HOVER_STILL` = 4600 (the three singles on the cars, the tall piles dimmed).

## The still, roughly

Core 48 by 14. Engine and three flat cars on the left, six piles in the middle, the door on the right.

```
================T===============================   rail and trolley
                |                                   hook cable
                J                                   hook, parked over the cars
                                                    room for a lifted pile (4 rows)


                            o                       lamp over the leader (warm)
                            [3]                |    lit warm
                        [6] [3]                |    lit warm
                   -----[6]-[3]-[1]------------|    the beam, stopped (ice, flashing)
  _n_                   [6] [3] [1] [2] [9] [8]|:.  singles dim; light and snow at the door
 |___|=[__]=[__]=[__]   _______________________|.:  engine, empty cars, floor
  o o   oo   oo   oo
================================================   track
```

- Crates are 3 cells (`[6]`), piles 4 cells apart. A lifted pile hangs in rows 2 to 5, clear of the
  lamp row and every pile.
- Around the core: roof trusses above, the track running on both sides, dim stacks of other
  containers and cobwebs along the walls, dust motes drifting in the light from the door, snow
  blowing past outside when the grid is wider than the core.

## Panel

```json
{ "size": "splash", "title": "Dusty Shed" }
```

`splash` because this is the year's opening panel and the train is its hero; a 48 by 14 core holds
the hook's lift height, the piles and the train in one row. It should land at 22 px or more on a
desktop panel and fill the phone's width at 16 px; the build reports both.
