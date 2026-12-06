# Replay plan: 2026 day 6, Obscured Airfield

**The picture:** the airfield tarmac in the fog, one plane in data coordinates (`Grid2D`, sparse
bounds, a gliding camera). On one side lies **the tangle**: every lamp the manual names, heaped in a
knot, with its wires. Parsing heaps the lamps up line by line. In part 1 the code never learns where a
lamp sits, only its `depth` from the edge, so lamps are pulled out of the heap onto **nested square
bands**, one band per depth, outer band first, until the one deepest lamp lights alone in the middle.
In part 2 lamps are pulled out onto a real **square lattice**: the corner, then the left column walked
down the edge, then every other lamp found where the wires of its left and upper neighbours meet, a
square closing with each one. Then the finished grid **turns a quarter and flips like a sheet** over
the field until lamps 1, 2 and 3 sit on their three marker pads, and the target lamp says where it
landed.

**Traced:** the one version, `2026/days/day06/Day06.kt`, copied to `extras/2026/day06/v1/Day06.kt`.

**Inputs:** `example-1` (9 lamps, a 3 by 3 grid; it runs both parts) and `mine` (1,681 lamps, 41 by
41, 1,576 manual lines).

| Run | Loop size | Steps (about) |
| --- | --- | --- |
| example-1 part 1 | 7 lines parsed, 9 lamps filtered, 9 pops, about 24 wire checks | 100 |
| example-1 part 2 | 7 lines parsed, 2 edge cells, 6 lattice cells, 8 orientations | 80 |
| mine part 1 | 1,576 lines, 1,681 pops in 21 depth bands | 80 |
| mine part 2 | 1,576 lines, 40 edge cells, 1,640 lattice cells, 8 orientations | 105 |

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at each return |
| `tray` | band at the bottom | `todo` in part 1, `tries` in part 2 |
| `main` | the rest | `airfield` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | the manual, typed (`TypedInput`) | | each parse | when the part's first loop starts |
| `airfield` | the plane: the heap, then the depth bands (part 1) or the lattice and the marker pads (part 2) | `input` | part 1 parse | never; part 2's parse empties its bands back to a dark tarmac |
| `todo` | the queue, a `Tape` of lamp chips, front on the left | `airfield` | line 41 | part 1 return |
| `tries` | 8 cards, one per orientation, each a small `L` tile turned or mirrored as that orientation does | `airfield` | line 93 | part 2 return |
| `result` | `Finish` | `airfield` | each return | next part's first step |

The heap sits beside everything the run touches (bands, lattice, pads and the grid's final place),
left of it on a wide stage and above it on a phone (`NARROW`). Lamps keep their heap spot from a seed
of their number (the example) or their arrival index (`mine`), so a seek always shows the same knot.

Colours, one job each: `dim` a lamp still in the heap and a slack wire; `mid` a placed lamp and a
taut wire; the depth bands step along the cool ramp, `deep` outside to `ice` inside; `warm` the lamp
the code holds now (`current`, `grid[here]`, the target); `violet` the three marker lamps and their
pads; `red` only a failed pad check.

## Part 1, phase `parse` (lines 29 to 31, called from 39)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 29 `Parse.parseOrThrow(line)` | 1 per manual line | The line lights in `input` and lifts off as `source` with its `targets`. |
| 30 `links.getOrPut(source) ... += targets` | 1 per manual line | `source` drops into the heap (if new) and a slack wire falls from it to each target, a new target lamp dropping in at its end. |
| 31 `for (target in targets) ... += source` | 1 per manual line | Each wire's far end clips onto its target with a small spark: the link counts both ways now. |

Watch: `source`, `targets`, `links.size`.

## Part 1, phase `depth` (lines 40 to 47)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 40 `links.keys.filter { links.onEdge(it) }...` | 1 per lamp | The lamp's wires light one by one, counted: under 4, it lifts out of the heap onto the next free seat of the outer band (depth 0); 4, it shakes and stays. |
| 41 `todo = ArrayDeque(depth.keys)` | 1 | `todo` rolls in along the bottom with one chip per outer lamp, in order. |
| 42 `while (todo.isNotEmpty())` / 43 `removeFirst()` | 1 per pop | The front chip leaves the tape; its lamp on the bands turns `warm`. |
| 44 `for (next in links.getValue(current))` | 1 per wire | A pulse runs along the wire from `current` to `next`. |
| 45 `if (next in depth) continue` | 1 per seen `next` | `next` already sits on a band: it blinks once, the wire goes slack again. |
| 46 `depth[next] = depth.getValue(current) + 1` | 1 per new `next` | `next` is pulled out of the heap along the wire onto the next free seat of band `depth + 1`. |
| 47 `todo += next` | 1 per new `next` | Its chip drops onto the end of `todo`. |

- A band seats lamps in the order they arrive, round the square from its top left corner: the code
  knows a lamp's depth, not its place, and the bands say so with a small `depth N` tag each. The
  bands fill outside in, as the queue does.
- Example: every step as above (9 pops, about 24 wire checks).
- Watch: `current`, `next`, `depth[next]`, `todo.size`, `depth.size` (the last two fold first).

## Part 1, phase `return` (line 50)

- **Finish beat:** a sweep runs band by band inward (`maxBy` reads every entry), the deepest lamp
  flares `warm` in the middle, lifts out with its number and lands in `result`: `part 1 = 6` on the
  example. Watch: `depth.maxBy { it.value }.key`.

## Part 2, phase `pads` (line 83 or 84, called from 101)

- One step on the branch that ran: three `violet` pads strike onto the plane at the `anchors`, each
  with its lamp number, rulers along two edges give their coordinates, and a tag for `target` (`7`, or
  `2026`) waits beside the pads. The bands from part 1 switch off (`shutOff`) first. Watch: `anchors`,
  `target`.

## Part 2, phase `parse` (lines 29 to 31, called from 102)

- As in part 1, the heap knotting up again. Familiarity plays it faster than the first time.

## Part 2, phase `grid` (lines 54 to 73)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 54 `size = sqrt(links.size...)` | 1 | The lamp count rolls into a square root: `size`. |
| 55 `check(size * size == links.size)` | 1 | A `size` by `size` frame of empty sockets strikes onto the tarmac at the origin. |
| 60 `grid[0, 0] = links.keys.first { ...size == 2 }` | 1 per lamp tried | The lamp tried counts its wires; the first with 2 is pulled into the corner socket. |
| 61 `for (y in 1..<size)` / 62 `unplaced(...).first { onEdge }` | 2 per edge cell | The cursor drops one socket; the lamp above's unplaced neighbours light; the first with under 4 wires is pulled into the socket, its wire pulling taut. |
| 65 `for (x in 1..<size)` | 1 per column | The cursor jumps to the top of the next column. |
| 67 `here = Point(x, y)` | 1 per cell | The cursor sits on `here`. |
| 68 `left = links.getValue(grid.leftOf(here)!!)` | 1 per cell | The left lamp's wires light `mid`, to every lamp in `left`. |
| 69 `above = grid.above(here)?... ?: left` | 1 per cell | The upper lamp's wires light `ice`; on the top row there is none and a ghost of `left`'s wires stands in. |
| 70 `grid[here] = unplaced(left intersect above).single()` | 1 per cell | The two sets meet at two lamps: the one already placed (diagonal) dims, the other is pulled out of the heap into `here`, and the little square closes, its four wires taut. |
| 73 `return grid` | 1 | The lattice glows once from corner to corner; the heap is empty. |

- Example: every step (2 edge cells, 6 lattice cells).
- Watch: `size`, `here`, `left`, `above`, `grid[here]` (`left` and `above` fold first).

## Part 2, phase `orient` (lines 91 to 94)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 91 `(firstLight, firstPosition) = anchors.entries.first()` | 1 | Lamp 1 in the grid and pad 1 pulse together; a dashed guide joins them. |
| 93 `.map { orientation -> Transform(...) }` | 1 per orientation | A card deals into `tries` with its `L` turned; on the field a ghost outline shows where the grid would lie with lamp 1 on pad 1. |
| 94 `.single { ... anchors.all { ... } }` | 1 per orientation | The grid turns (a quarter turn swings every lamp on an arc round the centre) or flips (squeezes edge on like a sheet and opens mirrored) into that card's pose and slides so lamp 1 sits on pad 1; lamp 2, then 3, drops onto its pad with a flare (`Crossing`), or misses in `red` and `all` stops there. The card gets a warm tick or a red cross. |

- The camera glides out (`CameraTween`) to hold the grid and the pads; on the example the grid flies
  about 20 cells from the origin to the pads.
- Watch: `firstLight`, `firstPosition`, `orientation`, `transform`.

## Part 2, phase `return` (lines 103, 104)

- 103 `grid.view(orient(...)).find(target)`: the grid swings back to the winning card's pose; the
  target lamp flares `warm` and two ruler lines run from it to its coordinates.
- 104 **Finish beat:** the coordinates lift off the rulers into `result`, `part 2 = 12,22` on the
  example, flare and hold. Watch: `point`.

## On the developer's input

The lamp numbers are the input: a numbered lamp or chip anywhere would print the manual. So on
`mine` no lamp carries a number.

- **Lamps and chips:** anonymous. `source`, `targets`, `current`, `next`, `left`, `above` and
  `grid[here]` are redacted in the watch; wires and counts show (they show the shape, not the
  numbers). `input` shows only the `TypedInput` secret snippet.
- **Wires:** the heap of 1,681 lamps paints on the grid's canvas; its wires need a pixel line (see
  question 1), otherwise `mine` shows lamps only, with the wire pulses on the detailed steps.
- **Parse:** one step per chunk of 100 lines on line 29 (16 steps), the heap filling by the count.
- **Part 1:** line 40 as one step (the 160 edge lamps lift onto the outer band in a `wave`), line 41,
  then the first two pops line by line, then one step per 40 pops on line 43 (about 42 rounds), each
  recording only how many seats each band has filled (`filled`), so the bands fill by count. The
  finish flares the centre seat; `result` and `depth.maxBy` are redacted.
- **Part 2:** the edge column plays its first 3 cells line by line, then 4 steps of 10 cells; column
  1 plays its first 3 cells line by line, then one step per column on line 65 (40 rounds), filling its
  41 sockets in a `wave`. The orientation tries play in full: the pads and lamps 1, 2 and 3 come from
  the code, and the grid's pose gives nothing away while the target's place is unknown.
- **The answer:** on line 103 the grid swings to its pose but no lamp lights and no ruler runs; the
  `2026` tag shows redacted coordinates. `point` and `result` are redacted.
- The traced copy decides detail with `// trace` helpers (`small(input)`, as day 2), not with
  `every`, so a detailed round is never cut into fragments. Rounds are marked with `roundMarks`.

## Kit parts

- `TypedInput`, `Finish`, `Tag`, `ActorTitle`, `Redact`, `WatchValue`.
- `Grid2D` with sparse bounds (the heap, the bands, the lattice and the field in one plane),
  `CameraTween`, `Pulse` and `Line` marks for wires, `Dot` and `Crossing` for the pad checks, `Cursor`
  for `here`.
- `Tape` (`followTape`) for `todo`; `hoist` for a lamp lifted out of the heap; `wave`, `shutOff`,
  `glowLevel` and the glow helpers; `rounds` for the pace hints.
- Day folder only: the heap layout, the band seating, the `L` cards, the tarmac dressing (fog, wet
  ground) and the orientation tween (see question 2).

## Questions

1. **Wires on `mine` need a kit addition.** `PixelCanvas.paint` draws cells and rects, not lines, and
   3,280 SVG wires are too many. Proposed: a `line(x0, y0, x1, y1, color)` in the painter (whole
   pixels, any day with a large graph can use it). Without it, `mine` draws the heap as lamps only.
2. **Where the orientation tween lives.** Moving a point set between two of the 8 orientations (a
   quarter turn on arcs, a mirror as a sheet squeezing edge on) is general; recommended in the kit
   (`motion/orient.ts`, a line in `kit.md`), or kept in the day folder if you would rather not grow
   the kit now.
3. **Part 1's picture.** Recommended: nested square bands seating lamps in arrival order, which
   shows the centre being found from the outside in but puts lamps on seats that are not their true
   places (each band is tagged `depth N`). Stricter: `Buckets`, one column per depth, which claims
   nothing about shape.

## The two sentences

The replay shows the tangle of runway lamps on the foggy tarmac being read wire by wire: in part 1
the lamps are pulled out by their depth from the edge onto nested bands until the centre lamp lights
alone, and in part 2 each lamp is pulled out where its left and upper neighbours' wires meet, closing
square after square, before the finished grid turns and flips over the field until the three marker
lamps sit on their pads.
It draws on `Grid2D` with a gliding camera (heap, bands, lattice and field in one plane), `Tape` for
the queue and `Pulse` for the wires, and its motion imitates a ground crew untangling cable: a lamp
lifted out of a heap on its wire, the wire pulling taut as it clicks into its socket, and a sheet of
lights turned and flipped over until its marks line up.

## Developer answers (approved plan)

1. Yes: add a whole pixel line(x0, y0, x1, y1, color) to the PixelCanvas painter, so mine draws its wires.
2. The orientation tween goes in the kit (motion/orient.ts, with a line in kit.md).
3. Part 1 uses the nested square bands, each tagged depth N.
