# Replay plan: 2026 day 10, Icy Expanse

**The picture:** the frozen lake from above, the maze of time crystals showing through clear ice.
Each region from the input is one pane of ice on the lakebed: violet crystal walls, pale ice
corridors, the robots, and their shelter hatches. In part 1 a search glows out from one robot at a
time through the ice, ring by ring along the corridors, until it touches a hatch. A beam then runs
back from the hatch to the robot, and its length drops into the region's tally. In part 2, cracks of
light run out from every hatch and leave each corridor tile holding its distance home, a cool heat
map under the ice. Then the radio starts trying broadcasts. First one command is shown in full: the
whole group lurches the same way, some robots glide and some bump a wall. After that, every state
the search pops shows as faint ghost robots, and the "at least N moves" counter climbs. At the stop,
the winning broadcast plays back: the whole flock is herded move by move until every hatch lights at
once and the crystals flare.

**Traced:** the one version, `2026/days/day10/Day10.kt` as of commit 52518e9, copied to
`extras/2026/day10/v1/Day10.kt`. The line numbers below are that file's.

**Inputs:** `example-1` to `example-3` (one region each: 3, 4 and 3 robots), `example-4` (all three
regions, so the product is real), and `mine` (5 regions, 26 robots, from 33×9 up to 97×49). Each
example plays both parts.

| Run | Work (counted with a scratch model) | Steps (about) |
| --- | --- | --- |
| example-1 part 1 / 2 | 3 searches of 9 to 13 rings / 51 tiles flooded, 120 states popped, 21 moves | 45 / 220 |
| example-2 part 1 / 2 | 4 searches / 68 tiles, 121 states, 16 moves | 55 / 250 |
| example-3 part 1 / 2 | 3 searches, one 24 rings / 93 tiles, 1,261 states, 34 moves | 65 / 320 |
| example-4 part 1 / 2 | the three above, back to back | 165 / 680 |
| mine part 1 / 2 | 26 searches, up to 1,100 tiles / 7k to 154k states per region | 70 / 190 |

## How the trace reaches the code

Most lines are one-line expression bodies, and the searches live in the library (`bfs`, `aStar`).
So the traced copy hooks onto the results:

- A `.also { ... } // trace` line goes after lines 23, 25, 30, 31, 34, 36, 58 and 91. Each one
  continues that line's expression; days 1, 4 and 7 already do this.
- Trace lines go inside the block bodies at lines 41 to 46, inside the neighbours lambda before
  line 57, and inside `move` (lines 70 to 87).
- **Rings from the result.** `bfs` returns every tile it reached with its distance. So the line 30
  hook emits one step per distance ring, in the order BFS reached them, plus the frontier left in
  the queue.
- **A mirror of the A\* costs.** The neighbours lambda gets only `state`. A `// trace` map next to
  it applies `aStar`'s own rule (cost of `state` + 1, keep the lower), so each popped state's cost
  is known exactly. The same map keeps each state's parent, so the hook after line 58 can walk the
  winning broadcast back from the stop state.
- A `// trace` flag `small`, set in the line 23 hook (`input.length < 1000`), decides whether
  positions are recorded at all.

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `main` | the rest | `lake` |
| `tray` | band at the bottom | `ledger` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | `TypedInput`, the blocks of the map | | each parse | the step after line 23's last row |
| `lake` | the regions as ice panes on one `Grid2D`, packed to the stage's shape (side by side when wide, stacked on a phone). The camera glides to the active region (`CameraTween`, `follow`). | `input` | part 1 parse | never; part 2 parse re-stamps it in place |
| `ledger` | one row per region. Part 1: robot chips with their `stopDistance`, then the sum. Part 2: `cost`, `estimate`, states popped, robots home k/n | `lake` | first line 25 of each part | each return, into `result` |
| `result` | `Finish`, `part N = a × b × c` | `ledger` | each return | next part's parse |

Colours, one job each:

| Tone | Job |
| --- | --- |
| `line`, `dim` | the ice floor |
| `violet`, `orchid` | crystal walls (a slow, stepped glitter) |
| `cool` → `mid` → `ice` | search rings in part 1; the distance heat in part 2, brighter nearer a hatch |
| `deep` | ghost robots of popped states |
| `warm` | the robots and the current robot |
| `hot` | a hatch with a robot in it |
| `rose` | a robot bumping a wall |
| `spark` | the final flare, a few pixels |

## Part 1, phase `parse` (line 23)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 23 `input.blocks().map { block -> block.grid().map { _, ch -> parseSpot(ch) } }` | 1 per map row | `input` types in. Row by row, left to right in a `wave`, each character drops into its tile and becomes its `Spot`: `#` grows into a crystal, `.` clears to ice, `S` opens a hatch, `@` unfolds a robot. A blank line between blocks splits off the next pane, sliding apart. |

Watch: `block` (shown as its size, `19×7`), `ch`.

## Part 1, phase `search` (lines 25, 30, 31, 34)

For each region, in order:

| Line | Step | What the developer sees |
| --- | --- | --- |
| 25 `findAll(Spot.Robot)` | 1 per region | The camera settles on the region. Its robots blink in reading order, and one empty chip per robot slides into its `ledger` row. |
| 30 `bfs(robot, stop = { this[it] == Spot.Shelter }) { walkableNeighbors(it) }` | 1 per ring | Ring `d` of tiles lights `cool` around the robot (frontier). The ring before settles to `mid` (visited). The light flows only along corridors, never through crystal. On the ring that holds a hatch, the hatch flashes and the search stops. Tiles already queued past it show as a faint frontier. |
| 31 `.stopDistance!!` | 1 per robot | A beam (`path`) draws from the hatch back to the robot through decreasing distances, a tick per tile. Its length lifts as a `Tag` and drops into the robot's chip. The rings fade to a ghost of where the search went. |
| 34 `robots.sumOf { ... }` | 1 per region | The chips' numbers roll together into the region's sum (`8 + 8 + 12 = 28`). |

Watch: `robot`, `stopDistance`, `sumOf` (marked `fold`). Pace: `round` per robot, `group` per robot's
rings; hold each region's first stop.

## Part 1, phase `return` (line 36)

- **Finish beat:** the region sums lift from the `ledger` and multiply into `result`
  (`part 1 = 28`; on `example-4`, `28 × 36 × 48 = 48384`). It flares and holds. The beams stay as
  dim ghosts until part 2's parse clears them.

## Part 2, phase `parse` (line 23)

- The same rows, quicker. The `lake` stays where it is and re-stamps tile by tile; part 1's ghosts
  fade out as their rows pass.

## Part 2, phase `flood` (lines 41, 42, 43, 50)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 41 `for (shelter in findAll(Spot.Shelter))` | 1 per hatch | That hatch lights. |
| 42 `bfs(shelter) { walkableNeighbors(it) }` | 1 per hatch | A crack of light runs out from the hatch through its whole maze, ring by ring inside the step. Each tile it passes floats its distance just above the ice. |
| 43 `steps.merge(point, distance, ::minOf)` | 1 per tile, in the loop's own order | That tile's floating number sinks into the ice as heat. Where the tile already holds a smaller number, the new one bounces off. The examples never have this; it shows only if a maze holds two hatches. |
| 50 `val stepsToShelter = stepsToNearestShelter()` | 1 per region | The finished heat map breathes once. |

Watch: `shelter`, `point`, `distance`. Pace: `round` per hatch.

## Part 2, phase `search` (lines 25, 53, 57, 70 to 87, 58)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 25, 53 `Robots(robots.toSet())` | 2 per region | The robots blink. Their positions gather into the start state, shown as a small card in the `ledger`. |
| 57, first popped state of the first region only | 1 per direction | The radio crackles a direction. Then, inside `move`: |
| 70, 71 `newRobots`, `changed = false` | 1 each per direction | An empty outline per robot. `changed` is off. |
| 73 `val nextSpot = robot + direction` | 1 per robot | An arrow from the robot to `nextSpot`. |
| 74 `nextSpot in newRobots` | 1 per robot | The arrow's tip checks the outlines, which never hold a robot in these mazes (separate mazes never collide). |
| 78 to 80 `!grid.canMoveTo(nextSpot)` | 1 per blocked robot | The robot leans into the crystal, squashes (`rose`) and springs back. It stays. |
| 83, 84 `newRobots.add(nextSpot)`, `changed = true` | 1 each per moving robot | The robot glides one tile. `changed` lights. |
| 86 / 87 `return null` / `Robots(newRobots)` | 1 per direction | A command that moved nobody fizzles. Any other leaves its new positions as a `deep` ghost state fanned out beside the start. |
| 57, every popped state after that | 1 per state, or 1 per chunk | The popped state's robots appear as `deep` ghosts in their mazes, the newest brightest. The `ledger` shows its `cost` and `estimate` (`fewestStillNeeded(state)`). The "at least" counter (`cost + estimate`) climbs one level at a time, and a `robots home k/n` meter shows how close this state is. |
| 58 `.stopDistance!!` | 1 per move of the winning broadcast | **The playback.** All robots lurch the same way at once. Blocked ones bump, a robot in a hatch steps back out when nothing stops it, and the move count rolls toward `stopDistance`. On the last move every hatch lights `hot` together and the crystals flare. |

- **Chunks:** within each "at least" level, the first 4 popped states get a step each. The rest
  come in chunks of 4, 8, 16 and so on, each step showing all of its chunk's ghosts at once. Nothing
  is dropped: every popped state lands on screen, and the steps go down from 1,261 to about 110 on
  `example-3`.
- Watch: `state.robots` (fold), `fewestStillNeeded(state)`, `direction`, `robot`, `nextSpot`,
  `changed`, `stopDistance`.
- Pace: `round` per direction in the first pop, per "at least" level after it, and per move in the
  playback. Hold the first bump, the first level rise, and the last move.

## Part 2, phase `return` (line 91)

- **Finish beat:** each region's move count lifts into `result` and multiplies (`part 2 = 21`; on
  `example-4`, `21 × 16 × 34 = 11424`). It flares and holds, with every hatch still lit.

## On the developer's input

The maze **is** the input, and each region's numbers multiply into the answers.

- **Lake:** each region is a frosted pane at its true size, sized as `W×H`, with redaction
  shimmer instead of tiles. No wall, robot or hatch position is recorded or drawn.
- **Parse:** 1 step per region.
- **Part 1:** 1 step per robot at line 30, with the tiles searched (`distances.size`) as a count on
  its chip. Line 31's `stopDistance`, every sum, and the result are redacted.
- **Flood:** lines 41 and 42 get 1 step per hatch, with the tiles reached as a count. Line 43 gets
  1 step per hatch (the merge as a whole). Line 50 gets 1 step per region.
- **Search:** there is no `move` detail and no playback. Line 57 is recorded at popped states 1, 2,
  4, 8 and so on, plus the stop: about 18 steps a region, with states popped and robots home as
  counts. `estimate` shows as a share of the start's estimate. `cost` and "at least" are hidden,
  because at the stop they equal the region's answer. Line 58 lights every hatch at once, with
  `stopDistance` redacted.
- The trace holds no positions, distances, costs, sums or results for `mine`.

## Kit parts

- `Recipe.Search` for part 1 (Grid2D, frontier, visited, path, cursor, counter); `heat` for the
  distance map; `ghost` for popped states; `agent` with `trail` for the robots and the playback;
  `Tag`, `TypedInput`, `Finish`, `Counter`, `Sparkline` (the "at least" climb), `Progress`,
  `Redact`, `CameraTween`, `rounds`, `squash`, `glowLevel`, `wave`.
- Day folder only: the crystal, hatch and robot tiles; the region packing; the frosted pane for
  `mine`.

## Questions

1. **Playback (recommended: yes).** The code never builds the winning broadcast; `aStar` returns only
   costs. The replay rebuilds it from the trace's parent mirror. When two winning states tie, it
   shows one of the shortest broadcasts, perhaps not the very state the queue stopped on. The
   alternative is no playback: hatches light at the stop and nothing moves.
2. **Chapters on `example-4`.** Stage phases only move forward, so regions 2 and 3 of `example-4`
   flood inside the `search` chapter. The lines still light correctly. Accept that, or approve a kit
   change that lets a phase reopen when its first line comes back after a later phase in the same
   part (a test in `stage.test.ts` and a line in `kit.md`).
3. **Lighting a helper with its caller (optional kit change).** `CodeLink` can light extra lines,
   but `StageReplay` gives a staging script no way to name them. With a small change, line 30 could
   light 27 (`walkableNeighbors`) too, line 78 could light 64, and line 57 could light 51. Without
   it, only the hooked line lights.
4. **`mine` shows** region sizes, robot counts, tiles searched and states popped exactly, and
   everything else as above. Confirm.

## The two sentences

The replay shows the frozen lake with its crystal mazes under the ice. Searches glow out from each
robot to the nearest hatch in part 1. In part 2 the distance map cracks out from every hatch, the
radio tries broadcasts that send the whole flock lurching against the walls, and at the end the
winning broadcast herds every robot home together.
`Recipe.Search` on `Grid2D` draws part 1, with `heat`, `ghost` and `agent` for part 2. The motion
imitates light spreading through ice and small robots rolling, bumping and settling into hatches,
and the robots, hatches and crystal walls are all on screen.

## Developer's answers (approved 2026-12-10)

- 1. Playback: yes, rebuilt from the trace's parent mirror; a tie may show another shortest broadcast.
- 2. Accept that regions 2 and 3 of example-4 flood inside the `search` chapter. No kit change.
- 3. Skip the optional kit change; light only the hooked line.
- 4. Confirmed: mine shows region sizes, robot counts, tiles searched per robot and states popped; everything else hidden.
