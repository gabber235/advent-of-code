# Unwrap plan: 2026 day 9, Peaceful Parlor

## The moment

**Behind the parlor counter the code lies under the soft serve machine's scorched mainboard, tied
with a gold ribbon. The borrowed screwdriver pries the knot and the ribbon springs off; the burnt
tiles mend one by one from the board's edges and pads inward, each forced trace clicking into place,
until the last corner snaps in and closes the loop. A bright current races once round the whole
circuit and meets its own tail, the machine shudders awake, and the board sinks down into the
machine while the code powers on behind it.**

Physical motion: a screwdriver levering a knot (a short twist, then the ribbon's tension letting
go), copper strokes drawing into tiles in waves like a crossword filling in, a spark running a
closed track, then a heavy board dropping away under its own weight.

## What is on screen (wrapped)

- **The board** fills the panel: a trace side in chunky art pixels, `crispEdges`, dark enough for the
  replay's line glow to show through (`--line` and `--dim` mixed toward `--bg`), a few mounting holes
  in the margin. In the middle sits a 10 by 7 tile grid, the same fixed hand drawn board at every
  size. Tile size comes from the panel (about 30 px on the 358 by 340 phone panel, capped near 44 px
  on desktop); the margin is plain board.
- **Pads**: six solid blocks (`--line`, a `--dim` rim), the rocks the loop goes round.
- **Intact traces**: about a third of the other tiles show their copper shape (`|`, `-` or one of the
  four bends), 2 art px strokes in `mid`, glow `off`.
- **Burnt tiles**: the rest, charred squares (`--dim` soot speckle on `--line`), shape lost.
- **The present**: a gold ribbon (`--warm-a`) both ways with a bow (`--warm-b` folds) and the tag
  `unwrap the code` (`gt-warm`) with a dim `spoilers inside`. No tag when `compact`.
- **The screwdriver**: off frame at the lower right until the unwrap starts (red handle `--red-a`,
  `--text` shaft), so the pry has its cause on screen.

The board is fixed art, checked once in the component's dev build to be one closed loop through
every non pad tile. It is not the example and never the input.

## Key poses (rough sketch)

`#` pad, `x` burnt, `|-` and `FJL7` traces, `*` current head, `S` screwdriver, `B` bow.

```
Wrapped              Pry (antic.)         Mending (main)       Loop closed (peak)   Open
x F x x # x x 7      x F x x # x x 7      F F - 7 # F - 7      F-*-7 # F-=7         board sinks
| x # x x - x x      | x # x x - x x      | x # | x - x |      | # | ~ - ~ |        out of the
x x x B x x J x      x x x   x x J x      L x x | x x J |      L 7 | F J ~ |        bottom, code
x - x | x x x J      x - x | x x \S       L - x J x x - J      L - - J ~ - J        lit behind
    tag                bow hops off       waves from edges     current races round
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | One burnt tile smoulders: its ember steps `off`, `faint`, `off` every 2.6 s (emitter `red`, the damage). Nothing else moves. | Still, a dead board. |
| **Hover / focus** | The screwdriver tip peeks in from the lower right 3 art px and back (200 ms). | "Start here". |
| **Pry** (anticipation) | The screwdriver arcs in, tip under the knot, twists 12 deg and back twice; the ribbon snaps and its arms slip off the sides; the bow hops off (squash on take off, it is soft) and falls out of the bottom. The screwdriver withdraws. | The tool is the cause. |
| **Mending** | Burnt tiles take their shape in waves outward from where certainty starts: first the tiles next to the board edge and the pads, then the next ring in. Each tile's soot clears in two steps while its copper draws from its two open ends to its middle (`steps(3)`), then steps `faint` and back to `off`. | Copper is hard: no squash, a 1 art px settle. |
| **Loop closed** (peak) | The last tile, near the middle, holds dark a beat, then snaps in. A spark head (`spark`, a few px) with an `ice` trail runs the whole loop once, each tile stepping `lit`, `bright`, `lit` as it passes, until it reaches its own tail; the whole loop then steps `bright`, `flare`, `bright`. | Light from the current, so the cause is on screen. |
| **Open** | The board shudders 1 art px left and right (the machine waking), then drops straight down out of the frame, slow at first. | Weight: ease in. |

Each pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before timing.

## Beat table (3400 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Screwdriver in | 0 | 180 | | Arc from the lower right, x ease out, y on its own element. |
| Pry twist | 180 | 440 | | Two twists of 12 deg on the tip. |
| Ribbon snaps, bow hops off (quiet) | 440 | 760 | | Arms slip out sideways, ease in; bow on an arc out of the bottom. Screwdriver withdraws 440 to 640. |
| **Anticipation total** | 0 | 600 | 18% | At most a third; the bow's fall overlaps the first wave as a quiet secondary. |
| Mending waves | 600 | 2000 | | About 40 burnt tiles in 5 waves, waves 220 ms apart, tiles in a wave 40 ms apart in reading order, each tile 200 ms. |
| Last tile | 2000 | 2160 | | Holds dark 80 ms after its neighbours, then snaps in. |
| Current runs the loop | 2160 | 2760 | | Head moves at a steady speed along the 64 tile path (linear, a steady run), trail of about 8 tiles stepping down behind it. |
| Loop flare | 2760 | 2920 | | `bright`, `flare`, `bright` via the glow helpers. |
| **Main total** | 600 | 2920 | 68% | At least 40%. |
| Shudder | 2920 | 3000 | | 1 art px left, right, back. |
| Board drops | 3000 | 3400 | | Straight down out of the frame, ease in. `onreveal` at 3000, so `Code.svelte`'s 0.7 s power on runs as the board clears. `onopened` when the drop finishes; nothing on screen after. |
| **Follow through total** | 2920 | 3400 | 14% | At most a quarter. |

One thing moves at a time: the screwdriver is gone before the first wave lands, the waves end before
the current runs, the current ends before the board moves. The ember stops at the click (it steps
down to `off`, never cut).

## Build

- One file, `site/src/extras/2026/9/Unwrap.svelte`, the usual props; no buttons of its own, no new
  colours, no new dependencies, no kit changes. Hover and focus through `:global(.present:hover)` and
  `:global(.present:focus-visible)`.
- The board is a small table in the component (tile kind per cell, wave per burnt cell, the loop
  order for the current). Waves are the burnt tiles' ring distance from the edge and the pads,
  worked out once from the table.
- Every move is a Web Animation (`element.animate`), so the year page's playback rate and the capture
  freeze hook reach it. `onreveal` and `onopened` come from finish events, never `setTimeout`. Parts
  that rest hidden (the spark, the trail, the copper of burnt tiles) use `fill: 'forwards'` with a
  first keyframe equal to their rest state, the day 7 trap.
- Glows (ember, tile settle, trail, loop flare) come from `surface/glow.ts` with emitters `red` and
  `ice`, so they step and never pop or change hue.
- `compact`: no tag; same board, smaller tiles, every beat kept. The grid and screwdriver keep inside
  `clipInsets` (`site/src/lib/unwrap/clip.ts`) while the board fills the box.
- Reduced motion: the wrapped still (ember `off`), no hover change; `Code.svelte` opens at once.
- Polish: key pose stills, a strip of one idle period before any action, then
  `extras frames frozen /2026/9 --do hover:.present --do click:.present --crop .code --every 80 --for 3500`
  and one `extras frames real /2026/9 --do hover:.present --do click:.present --crop .code --reduced --seek --video`,
  at 1440 by 900 and 390 by 844, plus the year page's panel if day 9 shows there. Every lint finding
  gets a verdict.

## Left out on purpose

- The panel unscrewing and swinging off: a door beat before the board would push past 3.5 s and
  split the eye between two openings. The screwdriver keeps the moment.
- The printer pricing the board, and the ice cream swirl: extra beats, and the swirl would sit over
  the code. The replay and the panel scene can carry them.
- Showing part 1 and part 2 apart (deduced tiles, then the guessed rest): one kind of mending reads
  better in 1.4 s than two.

## Questions

- Trace colour: copper drawn in teal (`mid`) with an `ice` current keeps gold for the ribbon alone.
  Would you rather have warm copper traces (`warm`) and accept gold doing two jobs?
- No kit part is missing (`clipInsets` and the glow helpers exist). Two known tool gaps from the day 7
  postmortem still stand: there is no shared unwrap animation helper (the component writes its own,
  as days 5 to 8 did), and the tools cannot mount a `compact` unwrap for a day without results, so
  the compact version may ship unwatched as on days 6 and 7. Build anyway, or wait for a tool fix?

## Developer's answers (approved 2026-12-10)

- 1. Trace colour: teal traces (`mid`) with an `ice` current; gold stays for the ribbon alone.
- 2. Build anyway. The compact unwrap that the tools cannot show goes in the known issues list.
