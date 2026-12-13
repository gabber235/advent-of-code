# Replay kit design

A replay is composed, not written from scratch. The kit is a small grammar: a **timeline** of steps,
one or more **spaces** that place data on screen, **marks** drawn into those spaces, **meters** at the
side, and **motion** that every part shares. **Recipes** combine these for the shapes Advent of Code
keeps coming back to. A day's replay picks a recipe or two, sets them in the puzzle's world (sprites,
colours, words from the story), and adds only what is truly unique to that day.

## Why these parts

A survey of 87 solved days (2022 to 2025) tagged what each day's code is about:

| Shape | Days |
| --- | --- |
| 2D grid | 32 |
| graph | 11 |
| tick by tick simulation | 11 |
| string matching | 11 |
| agents moving | 7 |
| depth first search, backtracking | 7 |
| sorting, ranking | 7 |
| polygons, geometry | 7 |
| breadth first search | 6 |
| hash buckets | 6 |
| ranges on a number line | 5 |
| cycle detection | 5 |
| memoized recursion | 5 |
| Dijkstra, A* | 4 |
| falling under gravity | 4 |
| trees | 4 |
| a tape (1D list) | 4 |
| flood fill | 4 |
| equation solving | 4 |
| bit operations | 4 |
| interpreters, registers | 3 |
| stacks, queues | 3 |
| DP tables, matrices, 3D voxels, rings | 2 each |

The most common pairs are grid with moving agents, grid with simulation, grid with BFS, grid with
geometry, and grid with Dijkstra.

## Layers

### 1. Timeline (`timeline/`)

- `loadTrace(day, input)`: the trace for an input, with key frames every N steps so seeking is fast.
- `player`: play, pause, step, scrub, speed, loop; keyboard (space, arrows, home, end); a step can
  carry a hold time so important moments linger. The transport's back and forward buttons step one
  at a time while paused; while playing they jump to a chapter's start (`forward`, `back`, given the
  chapter marks) and play on, and their labels say which. `schedule` paces by familiarity: a kind of step
  (its line) plays slowly the first times, faster on every repeat, and slow again when something
  new runs; it speeds up gradually and slows down at once. A day marks its repeats with `round`
  (the car a step loads, the tree it surveys); a few rounds play in full (`show`, by default
  `pickRounds`: the first, and the most telling from the middle and from near the end), the rest
  skim in speed ramps whose speed the budget picks, so a run lands at about 55 s by construction.
  No step plays under `SEEN` (50 ms), and nothing is ever skipped, faded or dimmed: when even
  that does not fit, groups of neighbouring steps (`group`, each round by default) from the middle
  of a ramp merge into one beat each, which plays the group's combined change as one move and takes
  at least `BEAT` (100 ms). When one beat a round still does not fit, neighbouring skimmed rounds
  join into one beat, up to `JOIN` (3) rounds a beat. Two things never merge: a step that `opens` a
  chapter (no round or group runs across one) and a closing round, the last of each repeat and of
  each `part`. The floor and the budget never fight in silence: when every other skimmed group is
  merged and the run would still pass 60 s, the groups of the rounds the day picked to show merge
  too, and `fit` on the schedule says where the time went (held steps, closing rounds, the rest).
  `paceProblems` says when a run breaks the rules (past 60 s, with that breakdown; a step under
  50 ms; a merged step with no beat of 100 ms; a jump to fast) and notes a run past its budget, one
  that joins rounds, or one that merges picked rounds. `site/src/extras/pace.test.ts` checks every
  traced input and version of every day with no way around it: a day folder with a trace needs a
  `staging.ts`, its `Replay.svelte` must pass that file's `pace`, every run is 30 to 60 s, a run
  under 30 s needs an entry in the day's `short` with its reason (a listed run that is no longer
  short fails), and no chapter start or closing round merges.
- `codeLink`: the current step lights its line in the code panel; a click on a line seeks to its
  first step. Several lines (a call and its body) can light at once.
- `inputSwitch`: example, example 2, the developer's input. A choice never wraps, and its colours meet
  WCAG AA on the panel (`timeline/contrast.test.ts`).
- `redact`: the style for hidden input lines and answers (a scrambled glyph block that shimmers), and
  helpers that apply it. `redactWidth(boxPx, { per, min, max, reserve })` sizes a block from its box
  alone: one glyph per `per` px of what is left after `reserve`, between `min` and `max`. Use this
  instead of a hand written `Math.max(a, Math.min(b, Math.floor(w / n)))`.
- `rounds`: a day's round keys and shown rounds for its pace hints. `roundMarks` / `roundKeys` mark
  each step's round from rules: the step that `opens` one (with its group, such as a loop), the steps
  `inside` it, the ones it `skip`s and goes on after, and the steps it `breaks` at (a new part always
  ends it). `firstRounds(rounds, { first, also })` gives the first round of each repeat that `first`
  takes and every round `also` takes. Use these instead of walking the steps with counters by hand
  for `round` and `show`.

### 2. Surfaces (`surface/`)

How things are drawn. Every space can render on any surface that fits its size.

- `PixelCanvas`: crisp cells on a canvas with the CRT glow; thousands of cells at 60 fps. Its painter
  (and Grid2D's, in data cells) draws a straight `line` of whole cells (`pixelLine`, the same cells
  from either end), for the links of a big graph where an SVG line per link would be thousands of
  elements (2026 day 6's wires).
- SVG: no layer of its own; a space (`Tree`, `Graph`, `Plane`) or a renderer draws its shapes, paths
  and lines in its own `<svg>`.
- `AsciiGrid`: character cells in VT323, for text maps and the comic page's panel scenes. A cell
  can carry a light's glow step (`AsciiFrame.glows`, `glow` prop): faint at half strength, bright and
  flare with a stronger halo in the cell's own colour.
- `AsciiBeat`: plays a `Beat` (a pure `frame(t)` with `PERIOD` and `STILL`, in `beat.ts`) on an
  `AsciiGrid` scaled to its box. A day's panel scene (`site/src/lib/scene.ts`) is its cousin: a
  pure `frame` that also takes the grid and the hover, played by `PanelScene` in big type.
  - `PanelScene` draws the new picture in over the last, a row at a time over 200 ms like a CRT
    beam, when the pointer comes or goes (not under reduced motion); under the freeze hook a hover
    and its draw in start at 0, as every motion does.
  - A scene may offer `cores` beside its `core`: other arrangements of the same picture (the parts
    stacked for a narrow panel). `fitCore` picks the one that lands at the biggest font in the box
    (`core` on a tie) and `frame` gets it as `grid.core`. On a phone or tablet the comic page grows
    the panel to `narrowHeight`: the height the scene asks for at the panel's width, at up to 22 px
    and never under 16 px, which `PanelScene` reports as `need`.
  - A scene draws on `Canvas` (`site/src/lib/scene.ts`): `set` a glyph with a tone and, for a light,
    a glow step; `sprite` (a null row leaves what is under it); `line` (`asciiLine`); `light`
    (`cellGlow` with its halo on blank cells). Use `line` instead of stepping a rope cell by cell, and
    `light` instead of picking halo glyphs and tones by hand.
  - `site/src/lib/scene.ts` also exports every kit part a scene reaches for (the easing curves, the
    shared maths `clamp01`, `within`, `lerp` and `wrap`, `Beats`, `cellArc`, `carryAt`, `cellGlow`,
    `shade`, `lightAt`, `asciiLine`, `TONES`), so a scene imports
    them all from `#lib/scene.js`. Its own helpers:
    - `place(grid, core, { dy, spare })`: where a core sits centred on the grid. Use this instead of
      `Math.floor((grid.cols - core.cols) / 2)` and its row twin (`spare: 'above'` for `Math.ceil`).
    - `scroll(t, length, { period, ms })`: how far repeating scenery (fog, clouds, spray) has drifted,
      a whole number of lengths per loop so the seam never jumps. Use this instead of `floor(t / ms)`,
      which jumps at the seam unless the loop is a whole number of steps; read the pattern at
      `wrap(x - scroll(...), length)`.
    - `spriteSize(rows)`: a sprite's cells, for `place`. Use this instead of measuring rows by hand.
    - `Beats` (`motion/beats.ts`): a loop's beats end to end; `PERIOD = loop.length`, `STILL =
      loop.held` (the middle of the beat passed to `hold`) and `beatAt(t)` for the beat playing. Use
      this instead of a `PERIOD` and a `STILL` kept as numbers beside the beats (2026 day 4).
  - Scene checks (`site/src/lib/scene-check.ts`): pure checks of a scene's exports and frames, from
    what critics kept catching by hand: moments, seam, fit at 390 px and on a desktop, the caption on
    a phone, palette tones, a still mid move, and per cell over both loops a blink (`vanish`), a glow
    that dips, changes hue or jumps, and an element that pops in or out. `site/src/extras/scene.test.ts`
    runs them on every day's scene, as `pace.test.ts` does for pacing; the craft guide lists the
    thresholds ([Checked for every scene](craft.md#checked-for-every-scene)).
- `AsciiScene`: composes an ASCII frame from layers (`back`, `scenery`, `inside`, `front`, `fx`) with
  per sprite masks of walls and windows, so a thing sits inside a box or passes behind scenery, dimmed,
  by design; its `mask()` is the obstacle mask for `cellArc`, `glow()` draws a light with a halo in its
  emitter's colour, and `line()` puts a straight line cell by cell (a rope behind a fence, dimmed).
- `AsciiSprite`: multi row text sprites with named poses that keep one footprint, `flipX`, tumble
  cycles, and a tone per glyph or per sprite.
- `asciiLine` (`line.ts`): the cells of a straight line between two cells, one glyph per step (`-`,
  `|`, `\`, `/`), one cell per column on a shallow line, the same cells from either end; `lineShare`
  draws its first part, whole cells only, for a line drawing in like a beam.
- Glow (`glow.ts`), the one glow rule of the craft guide (Light) as code: a glow is an emitter tone
  plus a step (`off`, `faint`, `lit`, `bright`, `flare`; `glowStep` from a `glowLevel`). `cellGlow(level,
  emitter)` gives a character cell its tone, step and halo rings, all in the emitter's tone (`warm` for
  a light with no colour of its own); in CSS, `glowColor` (the emitter's token at a strength),
  `textGlow` (a `text-shadow`), `glowFilter` (a bloom and halo `filter`) and `flareFilter` (the
  brightness past full while `glowLevel` overshoots). They take a palette tone, never a raw colour, so
  a glow cannot take another hue. The stage's `Finish`, `Tag` and `shutOff` flare and glow through
  them. Below full, `shade(tone, level)` is the dark half of the same steps: a thing climbs `line`,
  `dim`, `mid` to its own tone as its light comes up (use this instead of a tone ramp of your own),
  and `lightAt(light, t, lagMs, period)` reads a light curve a moment back, wrapping over the seam,
  for parts that answer the light late (use this instead of `wrap(t - lag, period)` by hand).
- HTML over the others: chips, tags and titles are stage parts (`Tag`, `ActorTitle`, below), laid
  over a renderer's picture in plain HTML.

### 3. Spaces (`space/`)

Each maps a data position to a screen position and knows its own bounds, zoom, and pan.

| Space | For |
| --- | --- |
| `Grid2D` | maps, mazes, sand, robots; sparse or dense, fixed or growing, optional wrap |
| `Voxels` | 3D cubes in an isometric view |
| `Tape` | a 1D list, a stream with a sliding window, a disk |
| `Ring` | a circular list, a dial |
| `NumberLine` | ranges, splits, merges, huge numbers on a log axis; `focusAxis` (linear inside a focus, log tails out to both domain ends, negatives included) for a lamp lit stretch of a huge line (2026 day 11) |
| `Stacks` | columns of crates, queues |
| `Tree` | directory trees, expression trees, call trees (tidy layout) |
| `Graph` | nodes and edges with a seeded, stable layout (layered or force) |
| `Table` | DP tables, matrices, worksheets |
| `Buckets` | hash maps, counters by key |
| `Plane` | continuous geometry: polygons, lines, intersections |
| `Machine` | registers, a program counter, memory, an output screen |

### 4. Marks (`mark/`)

Drawn into any space, by position.

- `fill` and `heat`: a cell or node coloured by state or value.
- `sprite`: a pixel sprite (an elf, a crate, a robot) with facing and a walk cycle.
- `agent`: a sprite that moves between positions with a fading `trail`.
- `path`: a route, drawn as it is found or all at once, by a beam with a bright `spark` head sized to the line (at most 0.6 cell); `head={false}` draws a quiet outline (a border) without it.
- `frontier`: the edge of a search, glowing as it advances; `visited` behind it, dimmed.
- `beam`: a ray that travels, splits, and bounces.
- `region`: an outlined area with its perimeter.
- `span`: an interval bar on a number line.
- `pulse`: a signal moving along an edge.
- `cursor` and `highlight`: what the code is looking at now.
- `ghost`: the previous state, fading, so change is visible.
- `particles`: sparks, snow, scraps, for secondary action.
- `hues`: the six rainbow hues (`HUES`, `RED` to `VIOLET`, as a `Color` enum names them) with a letter,
  an Aurora tone and a CSS ink each (`HUE_LETTER`, `HUE_TONE`, `HUE_INK`, `isHue`), so a colour looks
  the same across the year (violet is `--violet-a`). Use this instead of a day's own colour table.

### 5. Meters (`meter/`)

At the side of a scene: `counter` (rolling digits, redactable), `plot` and `sparkline`, `progress`,
`gauge`, `tally` (stars, marks), `result` (the running answer; redacted on the developer's input).
A counter's `tone` takes any Aurora tone name, so counters side by side that count different things
can be told apart by colour.

### 6. Motion (`motion/`)

Shared by all parts, built from the craft guide: easing tokens, `tween`, `spring`, `arc` (thrown
things), `stagger`, `glowLevel` (a light fading in too bright and settling; draw it with the glow
helpers in `surface/glow.ts`), `scan` (a beam drawing rows), `type` (typewriter), `squash`. Each
respects reduced motion.

- Easing curves (`curves.ts`), one name each; every curve takes 0 to 1, clamps, and runs 0 to 1. Use
  these instead of a copy in the day:
  - `quadIn`, `cubicIn`, `cubicOut`, `quadInOut`, `cubicInOut`, `smoothstep`: the polynomial curves
    a character grid scene uses, named by shape. The CSS bezier `easeOut` and `easeIn` above stay for
    the DOM and `easeInOut` is a half cosine, so a scene that wrote its own `easeIn` as `x * x * x`
    wants `cubicIn`, not the kit `easeIn`.
  - `cruise(u, ms, ramp)`: a motor's move, ramping up and down over `ramp` ms at an even top speed
    between, the ramps the same length however long the move (a crane, a train).
- `hoist` and `clearance`: a carried thing lifts straight up above the tallest thing between its two
  rests (plus a margin), travels, and lowers, in cells or pixels on any surface; `trip` gives one
  carrier one trip at a time. `Stacks` flies its crates with it.
- `carryAt` and `carryAll` (`carry.ts`): a value handed from one actor to another by a carrier, in a
  space both share: it rests on the giver, is hoisted over the obstacles between them (`carryClear`)
  and lands on the taker, and `holder` (`from`, `carrier`, `to`) says who draws it at every moment, so
  it is never drawn twice or missing; `carryAll` makes several handoffs one trip at a time and
  `carryBox` feeds `sweepOverlaps`. The stage has no carrier layer yet, so a day takes both ends from
  `view.place` and draws the carried item itself.
- `sweepOverlaps`: a test helper that samples a move and lists every moment a moving box overlaps a
  resting box it does not belong to, the craft rule as a test.
- `Grow` and `SizeTween`: a part whose size follows its content (a counter gaining a digit, a tally
  starting a group, a tree gaining a level) glides to its new size with the craft easing instead of
  jumping; a change mid move carries on from the size shown and never moves back. `Grow` measures and
  wraps any content; `SizeTween` tweens a size a part computes itself.
- `SoftGlow` (in `mark/`): glows on SVG marks with no box edge, a blur over the whole picture or a
  round gradient, in the emitter's colour (`currentColor`: set `color` to `glowColor(emitter)`); never
  a CSS `drop-shadow` on a thin SVG shape.
- `cellArc`: a throw on a character grid that raises its peak until it clears an obstacle mask, steps
  at most one cell per axis per frame and changes column on at least two thirds of its frames. Use
  this instead of a hand rolled flight path for anything thrown; a crane that lifts, travels and
  lowers in straight legs is `hoist` with `cruise`.
- `clamp01`, `within`, `lerp`, `wrap` (`motion/maths.ts`): the shared maths every renderer needs
  (`within(t, start, span)` is a part of a move's local time; `wrap` lives here and `space/ring.ts`
  re-exports it), and `along(points, f)` walks a path of straight legs by length. Use these instead
  of a day's own copies in its geometry module.
- `orient` (`motion/orient.ts`, a namespace): the 8 ways a grid lies (`orientation(turn, mirror)`, as
  2x2 matrices, y down) and the move between two poses (`orientAt(from, to, pivot, p, t)`): a turn
  swings every point on an arc round the pivot, a mirror flips the sheet over one axis, squeezing edge
  on (`depth`) and opening mirrored, while the pivot glides to its new place. Use this instead of
  lerping each point straight from one pose to the next, which shrinks a turning grid through its
  middle (2026 day 6's grid turning over the field).
- `shutOff(t)`: an actor leaving like a picture tube switching off (down to a bright line, then a
  dot, then dark), as `sx`, `sy`, `bright`, `fade` and ready `transform` and `filter` strings; pass
  `view.leaving ? view.t : 0`. Use this instead of the four lines of squash and fade maths.

### 7. Recipes (`recipe/`)

Ready combinations a day starts from and dresses up, exported as the `Recipe` namespace
(`<Recipe.Search>`), each with a demo on `/kit`. A recipe only wires parts together: it takes plain
data for the current step (never a trace or a puzzle name), lays its parts out in `Scene` (the stage,
then a meters row that wraps at phone width), and adds no motion of its own. Every layer can be
dressed, swapped or dropped: each part takes pass through props (`gridProps`, `tapeProps`, ...), and
what a day restyles is a snippet with a default (`ground`, `marks`, `overlay`, `agent`, `faller`,
`crate`, `optic`, `line`, `hit`, `meters`). A recipe is short enough to copy into a day and edit.

| Recipe | Parts | Fits |
| --- | --- | --- |
| `Search` | Grid2D, frontier, visited, path, cursor, counter | BFS, Dijkstra, A*, longest path |
| `Simulation` | Grid2D, agents with trails, ghost, tick counter | robots, rope, elves, guards |
| `Gravity` | Grid2D, agents falling (`mode: 'fall'`) that squash as they land, counter | sand, rocks, bricks |
| `Flood` | Grid2D, frontier, regions with perimeters, counters | flood fill, regions, inside and outside |
| `Beams` | Grid2D, optics, beam with a soft trail by passes, counter | light, tachyons, rays |
| `Cycle` | any space (`children`) beside a Ring of seen states, the period braced (`arc`) | repeating states, LCM of loops |
| `Ranges` | NumberLine, spans that split and merge, rules in lanes below, counters | seed maps, intervals, ID ranges |
| `Machine` | Machine (registers, listing and counter, memory Tape, screen), step counter; thin | interpreters, VMs, circuits |
| `Memo` | Tree of calls, cache hits that fold branches, counters; thin | memoized counts, DP by recursion |
| `Table` | Table filling cell by cell with arrows from its sources, progress; thin | DP tables |
| `Rank` | Tape of cards carried into order (`carry: 'hoist'`), a frame on the compared cards, counters | sorting, ranking, top N |
| `Stacks` | Stacks (a crane lifts, carries and drops), counter and progress; thin | crate moves, queues |
| `Merge` | Graph with cluster rings that flow together, a spark on the joined edge, counters; thin | union find, nearest pairs |
| `Window` | Tape with a sliding window and its reader head, counters; thin | streams, unique runs |
| `Solve` | Plane, beam drawn lines, a flare and cross where they meet, counter | linear systems, intersections |

Thin recipes are little more than one part plus its meters; they exist so every shape starts the same
way. `Merge` uses a Graph only: clusters on a Plane (nearest pairs by distance) would need cluster
rings in Plane, which no day has asked for yet.

Parts grown for recipes: Agent's `fall` mode and `soft`; Stacks' `crate` snippet; NumberLine glides
its height when lanes change; Ring's `arc` (a brace over a run of places, drawn in by the beam) and
new keyed items struck onto the rim; Tape's `carry: 'hoist'` (`carryPlan`: a run shifting one place
slides, every other moved cell is lifted over the rest, two crossing carried cells in two lanes);
Ring and Tape fade tone changes.

### 8. Stage (`stage/`)

Every replay is built on the stage: chapters of the developer's run, first proven on 2026 day 2
(`site/src/extras/2026/2/`, the worked example). A short staging script names
**phases** (a part and the lines that open it), the **actors** that `enter`, `move` between slots and
`leave` when a phase begins (an actor can be born `from` another), and the code's variables to
**watch** by their names in the code; a watched value holds until the trace gives a new one, within its part
(each part is a new call, so the watch starts empty there and shows only what that part traced). A
watched entry may say when its value `lands` in a step's move (`{ name, lands: (step) => 0.8 }`: a
count ticks as its chip lands, a sum shows as the finish prints it, never before) and on which steps
it is `unset` (a chunk of many values at once holds no one value, so the watch shows `·`, not the
last value; 2026 day 5), and on which steps it `shows` at all (a loop's variables only while the
code runs inside the loop, so the row has room for them there; 2026 day 10). Slots
default to `source`, `main` and `side`; a script may declare its own (`slot`, `band`, `fill`).
`stageAt(script, steps, i)` is a pure fold, so seeking always shows the same stage. The stage sequences
a phase change itself (leavers go, then the rest reflow and movers move, then entrances, a born actor
after its parent), so each renderer gets its own beat as `view.t` and a day sets no timings; `wave`
staggers items inside a beat. A phase skipped over (an example only part 2 reads) runs its cues
unseen and stays dark in the chapter line. `StageReplay` plays it with the chapter line, the watch and
the transport, and a day registers one renderer snippet per actor kind (kit parts such as `Ring`
inside). `Ring` gained a hop count (`arc.hops`): a clockwise run from one item to another, outside the
items, marked +1, +2, … Every example `aoc trace` writes (`example-N`) is a selectable input.
Aurora tones gained `rose` (`--red-b`) for a sixth hue. When a day's versions build different things,
`StageReplay` takes one script per version (`script={{ 1: v1, 2: v2 }}`, `forVersion`), and plays
the one for the version the code panel shows (2026 day 1).
A step stays in the phase showing when that phase covers its line, so one line of code can open
two phases in turn (2026 day 3: a `findAll` and the `sumOf` after it share a line).
`wave` lands every item at the end of its beat (a rounding error once left the
last of 49 flying counts standing over the result's digits). The chapter line always fits its row
(`barFit`): titles fold to numbers, then the current one loses its lines, then each other part folds
into one tab; a title or line slides over its own measured width, so it never holds whole and then
shuts in a frame. The watch is one row of fixed height: long names shorten, then entries a script
marks `{ name, fold: true }` fold away (the rest keep their whole names), then names shorten again; a
leaving entry fades before its room shuts. New names are fitted before they show (a hidden row
measures their values), so an entry the fit folds away never flashes in and overflows the row. When
even the tightest level overflows (2026 day 4's five names on a phone), the entries past the edge fold
into a `+N` chip whose tooltip names them (`fitCount`), so no name or value is ever cut. An entry
marked `{ name, full: true }` is never shortened: where its row has no room it folds into that chip
whole (2026 day 12, whose `table[spot.side, to]` and `steps[…]` read alike once cut), and
`StageReplay`'s `stacked` stands every name over its value at every width, as on a phone, so a row
of long names holds more of them whole (its row is a little taller on a wide stage). The input
switch folds to one example with arrows beside the developer's input when its row does not fit, with
two examples as with more (2026 day 7's `example 1`, `example 2` and `mine` were cut beside the
chapter line on a phone); the folded switch names the example by its number (`ex 2`).
`PHONE` (`stage/phone.ts`) is the phone layout box: the room the kit's labels get on a 390 px phone,
measured on the day page, with the type sizes and font advances the labels use.
`site/src/extras/phone.test.ts` checks every day's watch rows (each entry alone, and each phase's row
as the fit rules lay it out), its fold tag and its input switch against it, with each day's own names,
values, inputs and folds, and fails when a kit label would overflow its box.
Grid2D's `overlay` snippet also gets `scale`, the CSS scale the zoomed world carries now (it steps as
the drawn cell rounds to the next whole px): overlay text sized `px / scale` keeps its px size through
every zoom instead of shrinking or jumping with it.
Grid2D draws a board whole when it fits `WHOLE_BOARD_PX` at the zoomed cell size (`viewWindow`), so
its drawn box only grows, shrinks or slides with the camera; a crop to the cells in view made it
grow and shrink back in a sawtooth through every zoom; zoomed in, the window's edges fade (wider as
the zoom grows), so a glow never stops at its hard edge. A board of big flat tiles (blocks) takes
`fade="cells"`: whole cells dim by how near the edge they stand, each flat, since a soft mask across
tiles of different tones ends in a hard column where it meets the next tile. The grid's `follow` and the tape's `follow` keep the focus near the middle: still while it stays
in the middle 60% of the view, centred again once it would enter the outer fifth on any side. `CameraTween` glides a camera to each new
target from the view and speed on screen, gliding the rectangle in view (`viewRect`) so every edge
moves one way while it closes in, pans or opens out; a step shorter than the glide bends it, never
restarts it (2026 day 3's block camera). `SizeTween` takes a `min` for values in other units.

`stageSchedule` is the stage's pacing as a pure function, checked for every day and input by
`site/src/extras/pace.test.ts` (a day's `staging.ts` exports its script as `default`, its hints as
`pace`, hints or a function of the run and its version, `pace(steps, { version })`, and any runs
allowed under 30 s as `short`, each with its reason). A step's `part` is on the step, so a day paces
its parts differently by `step.part` and its versions by `version` (2026 day 3 gives v1, which traces
more statements per try, a shorter ordinary step). A chapter's first step holds and is never cut, and
each part's last round plays (the stage passes `opens` and `part` to `schedule`; a day cannot turn
either off); a day's `hold` adds its own
moments and never shortens a chapter's, and a step it holds moves for its whole hold (a sweep through
many poses). The stage's move into a step never outlasts the step at any speed (`stageMove`), and a
renderer gets its length as `view.ms`, so it can drop a flourish too short to see. Speed ramps are on
by default, one stretch per chapter (a day's `ramp` keys its own): when a run is too long for the
budget, its skimmed steps ease down from their own pace, fly at the speed the budget solves for and
ease back up at the stretch's end, and a line running for the first time inside a ramp keeps its own
slower pace. A held step or a shown round splits a ramp, so a run slows into it. A shown round too
long for the budget skims too, and merges into beats only when the run would otherwise pass 60 s.
Nothing is skipped or faded: a merged group plays as one beat, a move from the stage before its
first step to the stage after its last (`StageReplay` gives the renderer that `prev`), so every
step's result lands; a day marks finer groups with `group` (the pin checks of one tree). Through a
merged beat the watch plays its steps in equal sub beats, each value landing (`lands`) on its own
sub beat, never all at the beat's end. A merged step reached by stepping by hand plays its move as
long as its beat (`moveOf`), never in no time.
A step's own motion length is `move` (`first`, and the `least` its repeats and ramps may take it to).
Its `beat` is the least it takes inside a merged beat, where its renderer plays a short version
(2026 day 1: the crane rides once to where the beat leaves it and each load drops or is pressed in
place); a renderer knows it plays a beat when `view.prev.index` is before `view.now.index - 1`.

Parts a renderer builds an actor from, each absorbed from what the first four days of 2026 drew by
hand:

- `titled(view.size, band = TITLE)`: an actor's box as a title band (`TITLE`, 24 px) over a body,
  with the body's rect and centre (`mid`). Use this instead of `LABEL + (h - LABEL) / 2`.
- `ActorTitle`: the title in that band, `name` then dimmed `: type` and ` · note`, each of which can
  fold away (`typeShown`, `noteShown`), at the top or the `bottom` of the box, with an `opacity`. Use
  this instead of a `.label` span and its CSS.
- `Collapse`: a piece of a label that slides shut over its own width and fades when there is no room
  for it, keeping its spaces. Use this instead of a `max-width` transition with a `.hide` class.
- `TypedInput`: the puzzle input as an actor. It types itself in over 80% of its entrance (`TYPING`)
  behind a cursor, switches off with `shutOff` as it leaves, and on the developer's input reveals its
  `secret` snippet left to right at the body's centre. The day lays its characters out (`at`, `cell`)
  and draws each typed one (`char`), with `over` on top. Use this instead of an input renderer's own
  typing, cursor and switch off.
- `Finish`: the answer beat. A warm frame (`draw` traces it in), the title with the part, the answer
  at the body's centre after `part N =` on odometer wheels (hidden on the developer's input), a landing
  (`land`, `grow`), one flare and a fade as it leaves. `value` is the number shown now, so a day can
  roll it up as counts land; `answer` stands in for the wheels for a moment, and `over` draws the
  tags flying into the sum. Use this instead of a day's own `Result.svelte` shell.
- `Tag`: a small tag over a picture, a solid `plate` ringed in its tone or a tinted `chip`, centred on
  `x`, `y`, kept whole inside a box it is given (`within`, `keepIn`) so a phone slides it in from the
  edge, with an extra `transform`, a `glow` (a brightness, so a tag handed between actors keeps its
  size) and a `z`. Use this instead of a hand styled `.tag` or `.badge` span (2026 day 3's `×N`
  badge reads on a plate inside the map with it).
- `WatchValue` draws a rainbow hue (`'VIOLET'`) as its colour chip, alone at a fixed width with the
  name in the tooltip, or with the name beside it (`named`). Use this instead of a `value` snippet that
  draws its own chip.
- `NARROW` (560 px of stage width) is the one phone breakpoint: the kit's slots and CSS use it (a test
  keeps the CSS in step), and a renderer compares `view.size.w < NARROW`. Use this instead of a
  breakpoint of its own.
- `view.stage` is the whole stage's size in px: with `slotRects(script.slots, used, w, h)` a renderer
  finds where it would stand in another set of slots, so it can keep one layout while a neighbour
  comes and goes (2026 day 7's field keeps its picture, scaled, when a result takes the top). Use this
  instead of working the stage's size out from other actors' places.

Aurora tones gained `deep` (`--cool-c`), `violet` (`--violet-a`), `orchid` (`--violet-b`) and the
white highlight `spark` (`--spark`), with a `gt-violet` gradient; `craft.md` lists every tone and its job.

### Unwrap parts (`site/src/lib/unwrap/`)

- `clipInsets(el)` (`clip.ts`): how far the nearest ancestor's four point `clip-path: polygon(...)`
  (a comic panel's slanted frame on the year page) cuts into `el` on each side, in px, rounded out;
  `polygonInsets` does the sums for a given path and boxes. A `compact` unwrap keeps its props inside
  those insets while its backdrop fills the box. Use this instead of measuring the clip in a day's
  `Unwrap.svelte` (2026 day 4 still has its own copy).

## Rules for growing the kit

- A day adds to the kit only what another day could use, with a line in this file.
- Parts take data and positions, never puzzle specific names.
- Every part has a still state for reduced motion and works at phone width.
- Every part follows the craft guide's Continuity rules: it animates only on a real change (an
  equal value from a refreshed source is no change), carries a change mid move on from what it shows,
  keeps its size steady or glides it, and folds text it has no room for instead of cutting it.
