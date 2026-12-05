# Replay kit

The parts a day's `Replay.svelte` is composed from. The design is in `docs/extras/kit.md`; the
contract a replay meets is in `docs/extras/roles/replay.md`. Import everything from `#lib/replay/index.js`.

## Timeline (`timeline/`)

- `trace.ts`: the trace file types, `traces.inputs(year, day)` and `traces.load(year, day, input)` (lazy, one file per input), and `selectRun(trace, { part, version })` (falls back to the newest traced version of the part).
- `schedule.ts`: `schedule(steps, hints)` gives each step its time on screen: `hold` makes a step linger, `move` gives a step its own length and `least`, `kind` paces by familiarity (slow the first `learn` times a kind plays, faster on each repeat down to `fast`, slow again for a new kind), `round` marks the rounds of a repeat and `show` picks the few that play in full (default `pickRounds`), and the rest skim in speed ramps (`ramp` keys the stretches) whose speed the `budget` picks; when even `SEEN` (50 ms a step) does not fit, whole skimmed rounds are cut, each run of them folded into its last step (`fold`, `FOLD` ms) that `StageReplay` crossfades over. `paceProblems` lists what breaks the pace rules (past `LIMIT`, a step under `SEEN`, a speed up past `SPEEDUP`, a cut with no fold); `indexAt` finds the step at a time.
- `player.svelte.ts`: `Player` plays a schedule (play, pause, step, seek, speed, loop); `{@attach player.keys}` on a focusable root gives space, arrows (shift for 10), Home and End while focused; `autoplay()` does nothing under reduced motion. `?step=N` opens every run paused on step N until the reader plays or steps.
- `keyframes.ts`: `keyframes(steps, initial, fold, { every, clone })` folds state over steps with a snapshot every N, so `at(i)` is at most N folds away and playing forward is one fold.
- `codeLink.svelte.ts`: `CodeLink`, shared by a replay and the code panel: the replay `attach`es its run and calls `show(index)`; the panel reads `lit` (one or more lines) and calls `pick(line)` to seek to the first step on it; `live` only while the panel shows the traced version, `follow()` asks the page to switch.
- `redact.ts` and `Redact.svelte`: `hide(value, mine)` swaps a private value for a hidden marker that keeps nothing of it, not even its length; `<Redact {value} />` draws a hidden one as shimmering, scrambling phosphor glyphs.
- `InputSwitch.svelte`: example 1, example 2, mine; shown only when there is more than one; `?input=` picks one.
- `deepLink.ts`: `readDeepLink` reads `?step=` and `?input=`.
- `Controls.svelte`: step back, play or pause, step forward, a scrub bar with ticks at `marks`, the step count and the speed.

## Motion (`motion/`)

- `motion.ts`: `EASE` and `DURATION` tokens from aurora.css and the craft guide, `easeOut`, `easeIn`, `steps`, `cubicBezier`, `tween`, `arc` (x eases out, y rises and falls), `stagger` and `glowLevel` (drawn with `surface/glow.ts`); each takes `reduced` and then gives the resting state. `prefersReducedMotion` is re-exported from `svelte/motion`.
- `hoist.ts`: carrying, in cells or pixels (y down, or `yUp` for rows from the floor). `clearance(boxes, fromX, toX, { width, height, margin, yUp })` is the anchor y that keeps a carried box above everything between two rests; `hoist(from, to, t, { clear, yUp, lift, lower })` lifts straight up to it, travels and lowers, each leg leaving and arriving at rest (`easeInOut`) with its share of the time from its length (`hoistLegs`). `trip(t, i, n, gap)`, `tripWindow` and `tripAt` give one carrier one trip at a time. `sweepOverlaps(poseAt, resting, samples)` is a test helper: every sampled moment a moving `Box` overlaps a resting one of another `group`.
- `carry.ts`: a value handed between two actors by a carrier. `carryAt(handoff, t, { reduced })` gives the item's anchor (on the giver at 0, hoisted over `obstacles` by `carryClear`, on the taker at 1) and its `holder` (`from`, `carrier`, `to`), so exactly one part draws it; `carryAll` runs several one trip at a time; `carryBox` is the item's box for `sweepOverlaps`.
- `size.ts`, `size.svelte.ts` and `Grow.svelte`: a size that glides instead of jumping. `retargetSize(move, to, now, ms)` starts a soft spring from the size and speed shown at that moment, so a change mid move never jerks back or stalls, and `sizeAt` reads it; `SizeTween(read, duration)` runs it on the frame clock (frozen aware, still under reduced motion); `<Grow axis anchor>` measures its content and tweens its own box, for any part whose size follows its content (Counter, Tally and Result use it; Tree and Buckets tween their own sizes with `SizeTween`).
- `cellArc.ts`: `cellArc(from, to, { peak, mask, width, height, top })` is a throw on a character grid: a parabola whose peak rises until the flyer's footprint clears `mask` (a `CellMask`, such as `AsciiScene.mask()`), stepping at most one cell per axis per frame and changing column on at least two thirds of its frames (it throws when the ends are too close for that). `at(t)` gives the cell; `cells` holds one per frame.

## Surfaces (`surface/`)

- `PixelCanvas.svelte`: crisp square cells at the largest whole size that fits, with a phosphor bloom and scanlines; `paint(p)` draws in cells (`cell`, `rect`, `grid` for a dense grid through a palette, `alpha`) and reruns when what it reads changes. Colours may be Aurora tokens such as `--cool-a`.
- `AsciiGrid.svelte`: text cells in VT323, coloured per character by `tone` (`dim`, `cool`, `mid`, `ice`, `deep`, `warm`, `hot`, `red`, `rose`, `violet`, `orchid`, `spark`, ...; see the palette in `docs/extras/craft.md`), with an optional blinking block `cursor` and a light's glow step per cell (`glow`: faint, bright and flare in the cell's own colour).
- `beat.ts` and `AsciiBeat.svelte`: a `Beat` is a pure `frame(t)` with `PERIOD` and `STILL`; `AsciiBeat` plays one scaled to its box. `AsciiBeat.demo.svelte` is the quality bar for beats: it composes the three parts below with `cellArc` and `hoist`.
- `scene.ts`: `AsciiScene(cols, rows, layers?)` composes a frame inside `frame(t)` from layers drawn in order (default `back`, `scenery`, `inside`, `front`, `fx`). `put(layer, x, y, text | rows | drawable, { tone, mask, behind, soft, glow })`; a mask marks walls (`#`) and windows (any other mark), and a thing put with `behind: 'dim'` shows through windows dimmed; `soft` draws only on empty cells (snow, halos). `glow(layer, x, y, level, core, emitter)` draws a light with its halo in the emitter's colour (`cellGlow`), `line(layer, from, to, options, share)` a straight line (`asciiLine`), `mask(...layers)` gives an obstacle `CellMask`, and `frame()` the `AsciiFrame`.
- `line.ts`: `asciiLine(from, to)` gives the cells of a straight line, a glyph per step (`-`, `|`, `\`, `/`), the same cells from either end; `lineShare(cells, share)` its first part, for a line drawing in.
- `glow.ts`: the one glow rule (craft guide, Light) as code. A glow is an emitter tone plus a step (`GLOW_STEPS`: off, faint, lit, bright, flare; `glowStep(level)`). `cellGlow(level, emitter = 'warm')` is a character cell's tone, step and halo rings, all in the emitter's tone; `haloCells(n)` the cells of ring `n`. In CSS: `glowColor(emitter, strength)`, `textGlow(emitter, { alpha, radius, level })`, `glowFilter(emitter, level)` and `flareFilter(level)` (brightness only past full).
- `sprite.ts`: `AsciiSprite(poses, { tone, glyphs, solid, masks })` holds multi row poses that must share one footprint (it throws otherwise); `pose(name, { flipX })` mirrors with `/ \ ( ) < > [ ] { }` swapped, `cycle(names, t, { laps })` steps a tumble or a walk.
- `ascii.ts`: `TONES` and the `Tone` type, `toneRuns` (a row cut into runs of one tone), and the halo glyphs (`+`, then `·`).

## Recipes (`recipe/`)

Ready combinations of parts for the shapes days keep coming back to (kit.md, section 7), exported as one namespace: `<Recipe.Search>`, `<Recipe.Rank>`. Each takes plain data for the current step, lays its parts out in `Scene.svelte` (the stage, then a meters row that wraps at phone width) and adds no motion of its own; every part has pass through props (`gridProps`, `tapeProps`, ...) and what a day restyles is a snippet with a default (`ground`, `marks`, `overlay`, `agent`, `faller`, `crate`, `optic`, `line`, `hit`, `meters`). `Search`, `Simulation`, `Gravity`, `Flood`, `Beams` sit on Grid2D; `Cycle` puts any space beside a Ring of seen states; `Ranges` on NumberLine; `Machine`, `Memo` (Tree), `Table`, `Stacks`, `Merge` (Graph) and `Window` (Tape) are thin wrappers of one part with its meters; `Rank` carries Tape cards into order; `Solve` meets lines on a Plane. Each has a demo on `/kit`.

## Spaces, marks and meters

- `space/README.md`: Grid2D, Voxels, Plane and the plane shapes, plus the shared position interface.
- `space/STRUCTURAL.md`: Tape, Ring, NumberLine, Stacks, Tree, Graph, Table, Buckets, Machine. From the root barrel, the tape's `follow` is `followTape`, the number line's `Span` type is `SpanData` and the table's `Cell` is `TableCell`.
- `mark/README.md` and `mark-structural/index.ts`: everything drawn into a space, including `Span` and `Pulse`.
- `meter/README.md`: Counter, Plot, Sparkline, Progress, Gauge, Tally, Result.
- `/kit` shows every part's demo; `/kit?t=<ms>` freezes them for frame strips.
- `extras-frames` captures frame strips and motion reports of any page, frozen or at real speed; see `docs/extras/tools.md`.
