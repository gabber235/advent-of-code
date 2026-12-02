# Replay kit

The parts a day's `Replay.svelte` is composed from. The design is in `docs/extras/kit.md`; the
contract a replay meets is in `docs/extras/roles/replay.md`. Import everything from `#lib/replay/index.js`.

## Timeline (`timeline/`)

- `trace.ts`: the trace file types, `traces.inputs(year, day)` and `traces.load(year, day, input)` (lazy, one file per input), and `selectRun(trace, { part, version })` (falls back to the newest traced version of the part).
- `schedule.ts`: `schedule(steps, hints)` gives each step its time on screen: `hold` makes a step linger, `same` speeds up runs with no visible change, `budget` squeezes a long run; `indexAt` finds the step at a time.
- `player.svelte.ts`: `Player` plays a schedule (play, pause, step, seek, speed, loop); `{@attach player.keys}` on a focusable root gives space, arrows (shift for 10), Home and End while focused; `autoplay()` does nothing under reduced motion. `?step=N` opens every run paused on step N until the reader plays or steps.
- `keyframes.ts`: `keyframes(steps, initial, fold, { every, clone })` folds state over steps with a snapshot every N, so `at(i)` is at most N folds away and playing forward is one fold.
- `codeLink.svelte.ts`: `CodeLink`, shared by a replay and the code panel: the replay `attach`es its run and calls `show(index)`; the panel reads `lit` (one or more lines) and calls `pick(line)` to seek to the first step on it; `live` only while the panel shows the traced version, `follow()` asks the page to switch.
- `redact.ts` and `Redact.svelte`: `hide(value, mine)` swaps a private value for a hidden marker that keeps nothing of it, not even its length; `<Redact {value} />` draws a hidden one as shimmering, scrambling phosphor glyphs.
- `InputSwitch.svelte`: example 1, example 2, mine; shown only when there is more than one; `?input=` picks one.
- `deepLink.ts`: `readDeepLink` reads `?step=` and `?input=`.
- `Controls.svelte`: step back, play or pause, step forward, a scrub bar with ticks at `marks`, the step count and the speed.

## Motion (`motion/`)

- `motion.ts`: `EASE` and `DURATION` tokens from aurora.css and the craft guide, `easeOut`, `easeIn`, `steps`, `cubicBezier`, `tween`, `arc` (x eases out, y rises and falls), `stagger`, `glowLevel` and `glow`; each takes `reduced` and then gives the resting state. `prefersReducedMotion` is re-exported from `svelte/motion`.

## Surfaces (`surface/`)

- `PixelCanvas.svelte`: crisp square cells at the largest whole size that fits, with a phosphor bloom and scanlines; `paint(p)` draws in cells (`cell`, `rect`, `grid` for a dense grid through a palette, `alpha`) and reruns when what it reads changes. Colours may be Aurora tokens such as `--cool-a`.
- `AsciiGrid.svelte`: text cells in VT323, coloured per character by `tone` (`dim`, `cool`, `mid`, `ice`, `warm`, `hot`, `red`, ...), with an optional blinking block `cursor`.

## Spaces, marks and meters

- `space/README.md`: Grid2D, Voxels, Plane and the plane shapes, plus the shared position interface.
- `space/STRUCTURAL.md`: Tape, Ring, NumberLine, Stacks, Tree, Graph, Table, Buckets, Machine. From the root barrel, the tape's `follow` is `followTape`, the number line's `Span` type is `SpanData` and the table's `Cell` is `TableCell`.
- `mark/README.md` and `mark-structural/index.ts`: everything drawn into a space, including `Span` and `Pulse`.
- `meter/README.md`: Counter, Plot, Sparkline, Progress, Gauge, Tally, Result.
- `/kit` shows every part's demo; `/kit?t=<ms>` freezes them for frame strips.
- `extras-frames` captures frame strips and motion reports of any page, frozen or at real speed; see `docs/extras/tools.md`.
