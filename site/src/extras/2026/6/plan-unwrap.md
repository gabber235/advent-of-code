# Unwrap plan: 2026 day 6, Obscured Airfield

## The moment

**On the fog bound tarmac a ground crew Elf's mitten grabs the loose cable end of the tied up tangle
of lamps and yanks; the ribbon slips off, the knot springs open and its lamps fly out to their
places on a square lattice, corners first, then edges, wires pulling taut, until the centre lamp
lands and flares; the lamps light up ring by ring, burning holes in the fog through which the code
powers on, and the finished grid of runway lights lies back flat onto the field and slides away.**

Physical motion: a sprung knot of cable yanked open (lamps thrown out on arcs, each pair still
joined by its wire), then runway lights burning through fog, then a lattice tipping back on its
bottom edge like a sheet laid on the ground.

## What is on screen (wrapped)

- **The fog** fills the panel: two layers of chunky dithered fog pixels (`--line` and `--dim` mixed
  toward `--bg`), dark enough for the replay's line glow to show through. Drawn in whole art pixels,
  `crispEdges`.
- **The tangle** in the middle: 25 dark lamps (a 3 by 3 art px housing in `--line`, a `--dim` lens)
  bunched in a small heap, and the 40 wires of a 5 by 5 square lattice drawn between them. Because
  each wire joins the two lamps it will join in the grid, the heap's crossing wires are the tangle
  (1 art px lines, `--cool-mid`), and the same wires pull straight when the lamps reach their places.
- **The present**: a gold ribbon (`--warm-a`) round the heap with a bow (`--warm-b` folds) on top;
  one loose cable end hangs out of the heap toward the lower right, the tag on it: `unwrap the code`
  (`gt-warm`, `--pixel`) and a dim `spoilers inside`. The tag is left out when `compact`.
- **The mitten**: a ground crew Elf's mitten (`--red-a`, a `--text` cuff), off frame at the lower
  right until the unwrap starts, so the yank has its cause on screen.

The lattice is square (the story's square grid) and centred, about 70% of the panel's height, so it
fits the 340 px phone panel (lamp spacing about 55 px there) and the wide desktop panel alike.

## Key poses (rough sketch)

`o` dark lamp, `*` lit lamp, `@` centre flare, `~` fog, `M` mitten.

```
Wrapped (idle)          Yank (anticipation)     Lattice laid (peak)     Open
~~~~~~~~~~~~~~~~~~~~    ~~~~~~~~~~~~~~~~~~~~    ~~o---o---o---o---o~    code lit, the grid
~~~~~~~ \bow/ ~~~~~~    ~~~~~~~ bow hops ~~~    ~~|   |   |   |   |~    of lights lying
~~~~~~ (oXoXo) ~~~~~    ~~~~~~ (oXoXo)  ~~~~    ~~o---o---@---o---o~    back as a runway
~~~~~~ (XoXoX)~~~~~~    ~~~~~ (XoXoX)----M~~    ~~|   |   |   |   |~    field, sliding
~~~~~~~~~~~~\ [tag]~    ~~~~~~ knot leans ~~    ~~o---o---o---o---o~    out the bottom
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | Fog drifts sideways, slow and steady (linear loop, the two layers at different speeds). One lamp in the heap is being tested: every 2.4 s it steps `off`, `faint`, `off`. | The tag hangs straight. |
| **Hover / focus** | The heap shudders 1 art px and the tested lamp blinks `faint` once (200 ms). | A nudge. |
| **Anticipation** | The mitten arcs in from the lower right, grips the loose end and tugs it back 2 art px; the heap leans 1 art px toward the pull. The ribbon slips and the bow hops off (squash on take off, it is soft), falling out of the bottom of the frame. | The pull. Lamps are hard: no squash. |
| **Peak** | All 25 lamps sit on the lattice, every wire taut; the centre lamp lands last and flares (`faint`, `lit`, `bright`, `flare`, back to `lit`). | Each lamp lands with a 1 art px overshoot outward. |
| **Lights on** | Lamps step to `lit` ring by ring out from the centre; round each lamp the fog burns away in widening steps of whole art px with a dithered rim, the holes meet, the code powers on behind. | Light from the lamps, so the cause is on screen. |
| **Open** | The lit lattice tips back on its bottom edge toward lying flat (perspective, the top row shrinking and closing up), a field of runway lights, then slides down out of the frame. | Keystone and foreshortening; it falls away under weight. |

Every pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before any
timing work.

## Beat table (3300 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Mitten in, grip, tug | 0 | 440 | | Mitten arcs in (x ease out, y on its own element) to the loose end (0 to 240), tugs back 2 art px (240 to 440); the heap leans. |
| Ribbon slips, bow hops off (quiet) | 300 | 640 | | Overlaps the tug as a secondary action. |
| **Anticipation total** | 0 | 640 | 19% | At most a third. |
| Lamps fly out (main) | 640 | 2120 | | Each lamp leaves the heap on an arc to its lattice place (520 ms flight, x ease out, y up then down). Starts staggered 40 ms in reading order: 4 corners, then the 12 edge lamps round the rim, then the 8 inner ones, the centre last (starts at 1600, lands at 2120). Wires follow their two lamps every frame: slack curves while either end flies, straight once both land. Each lamp steps `off` to `faint` on landing. The mitten withdraws (quiet). |
| Centre flare, `onreveal` | 2120 | 2360 | | The centre lamp flares and settles to `lit`; `onreveal` fires as it lands. `Code.svelte`'s 0.7 s `power` runs behind the fog. |
| Lights ripple, fog burns off (main) | 2120 | 2720 | | Rings 1 and 2 step to `lit` 120 ms apart; each lamp's fog hole grows in `steps()` of whole art px. Edge lamps' holes grow farther, so the margins beside the square clear too. No fog left at 2720. |
| **Main total** | 640 | 2720 | 63% | At least 40%. |
| **Follow through**: lie back, slide away | 2720 | 3300 | 18% | `rotateX` on the bottom edge, 0 to 78 deg, perspective origin in from the hinge, ease out toward edge on (2720 to 3080), then a slide down out of the frame, ease in (3080 to 3300). `onopened` when the slide finishes; nothing moves after. |

The lattice never passes edge on and never comes back, so nothing blinks. The fog is gone before the
lattice moves, so only one thing moves at a time.

## Build

- One file, `site/src/extras/2026/6/Unwrap.svelte`, props `UnwrapProps`; no buttons of its own, no
  new colours, no new dependencies, no kit changes. Hover and focus through `:global(.present:hover)`
  and `:global(.present:focus-visible)`.
- **Wires that follow their lamps.** A CSS keyframe cannot keep a line joined to two moving ends.
  The component computes each lamp's arc once (heap place, lattice place, start time) and samples it
  at about 16 points; each lamp gets those as Web Animations keyframes (`element.animate`), and each
  wire gets keyframes for its translate, rotate and length taken from its two lamps at the same
  sample times (a slack wire is drawn as a two segment line sagging at its middle). Web Animations
  show up in `getAnimations`, so the year page's faster playback rate and the capture freeze hook
  both reach them.
- The fog is one SVG in art px units with a mask of 25 holes (one per lamp) scaled in `steps()`, and a
  checker pattern for the dithered rim; the idle drift is a linear loop on the two layers.
- The lamps' glow levels come from the kit's glow helpers (`surface/glow.ts`, emitter `warm`), so they
  step and never pop.
- `onreveal` and `onopened` come from animation finish events (the centre lamp's landing and the
  slide), never `setTimeout`, so no timer outlives the motion.
- `compact`: no tag; the mitten, the yank, the lattice and the fog burn stay. The lattice and mitten
  keep inside `clipInsets` (`site/src/lib/unwrap/clip.ts`) while the fog fills the box.
- Reduced motion: the wrapped still (fog at rest, the tested lamp off), no hover change;
  `Code.svelte` opens at once.
- No input appears: the lattice is a plain 5 by 5 with no lamp numbers.
- Polish: key pose stills first, then
  `extras frames frozen /2026/6 --do hover:.present --do click:.present --crop .code --every 80 --for 3400`
  and one `extras frames real /2026/6 --do hover:.present --do click:.present --crop .code --reduced --seek --video`,
  at 1440 by 900 and 390 by 844, plus the year page's panel. Every lint finding gets a verdict.

## Left out on purpose

Part 2's turn and flip (marker lamps 1, 2 and 3 settling on their marks) would add a fourth beat and
push past 3.5 s; the replay and the panel scene can carry it.

## Questions

None. The plan needs no kit part or tool that does not exist (`clipInsets` and the glow helpers are
in the kit; Web Animations need nothing new).

## Developer answers (approved plan)

No questions; approved as written.
