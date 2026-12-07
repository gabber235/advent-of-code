# Unwrap plan: 2026 day 7, Lava Flows

## The moment

**At the foot of the volcano the code lies buried under a crust of ash marked with a giant X (the
present's gold ribbon, crossed corner to corner). The backup shovel is pulled out of the heap of
banded rocks, swung up over the crossing and driven in. It levers once, the ribbon snaps, lava cracks
race out along the X's arms to the corners, and the four ash slabs between them tip down into the pit
and slide away. The code powers on in the lava light.**

Physical motion: a spade driven into a frozen crust and levered, cracks running out from where it
bit, then four heavy slabs hinged at the pit's rim tipping in and sliding off under their own weight.

## What is on screen (wrapped)

- **The ash crust** fills the panel: chunky dithered ash in whole art pixels (`--line` and `--dim`
  toward `--bg`, `crispEdges`), dark enough for the replay's line glow to show through.
- **The X**: two gold ribbons (`--warm-a`, one art px of `--warm-b` along one side for depth) run
  corner to corner, with a small bow (`--warm-b` folds) where they cross. The ribbon is the treasure
  map's X, so the reader knows where to dig.
- **The rock heap** at the lower right: four or five banded metamorphic rocks (`--dim` with `--mid`
  bands) with the shovel's blade sunk in it and its handle (`--text` shaft, `--cool-mid` grip)
  sticking up. The tag hangs from the grip: `unwrap the code` (`gt-warm`, `--pixel`) and a dim
  `spoilers inside`. No tag when `compact`.
- **One lava crack** near the left edge, a short jagged line under the crust in `hot`, idling at
  `faint`.

Sizes come from the panel's short side, so the shovel and heap read on the 358 by 340 phone panel and
do not shrink to a speck on the wide desktop one. The X always runs exactly corner to corner.

## Key poses (rough sketch)

`.` ash, `\ /` ribbon, `B` bow, `@` rock, `T` shovel, `=` lava crack.

```
Wrapped              Wind up (antic.)     Bite and lever       Cracks lit (peak)    Slabs in (open)
\. . . . . . . . /   \. . . . . . . . /   \. . . . . . . . /   \= . . . . . . =/    +--------------+
.\. . . . . . . /.   .\. . . T . . . /.   .\. . . . . . . /.   .\= . . . . . =/.    |\            /|
. .\. . . . . /. .   . .\. . /. . . /. .  . .\. . T . . /. .   . .\=. . . .=/. .    | \  code    / |
. . .\. .B. ./. .    . . .\. B . ./. .    . . .\. |. ./. .     . . .\=. .=/. .      |  ) lit   (  |
. . . /. . .\.  T    . . . /. . .\. . .   . . ./. ~ .\. .      . . . /=.=\. .       | /        \ |
. . ./. . . .\.@@    . . ./. . . .\.@ @   . . /. . . .\@@      . . ./=. .=\.        |/          \|
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | The lava crack breathes `faint`, `lit`, `faint` every 2.6 s (stepped glow); now and then an ash flake drifts down across the crust. | Still, heavy ground. |
| **Hover / focus** | The shovel wiggles in the heap (2 art px tilt, 200 ms) and one rock clinks 1 art px aside. | A nudge, "pull me out". |
| **Wind up** (anticipation) | The shovel tugs twice, comes free (two rocks roll aside on short arcs), flies up on an arc to over the crossing and rears back, blade high. The bow hops off the crossing (squashes on take off, it is soft) and falls out of the frame. | The pull out and the rear back are the anticipation of the bite. |
| **Bite and lever** | The blade drives into the crossing and stops dead (a hard hit), an ash puff flies out on arcs; the handle levers back once, the ribbon snaps at the crossing and its four ends spring back along the arms. | The cause of everything after is on screen. |
| **Cracks lit** (peak) | Lava cracks draw out from the crossing to all four corners along the ribbon lines (stepped, like a beam drawing), each stepping `off`, `faint`, `lit`, then `bright` with a `flare` as they reach the corners. The shovel withdraws up and out of the frame at the lower right. | Light from the cracks, emitter `hot`. |
| **Slabs in** (open) | The four triangular slabs, each hinged on its own panel edge, tip down into the pit (perspective, the point toward the centre shrinking away), overshoot and rock back, then slide off outward. The code shines through the opening X. | Foreshortening; they fall away under weight. |

Each pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before timing.

## Beat table (3000 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Shovel tugs free, arcs up, rears back | 0 | 600 | | Two tugs (0 to 200), free and two rocks roll (200 to 300), arc to the crossing (300 to 520, x ease out, y up then down on its own element), rear back (520 to 600). |
| Bow hops off (quiet) | 120 | 440 | | Secondary, overlaps the tug. |
| **Anticipation total** | 0 | 600 | 20% | At most a third. |
| Bite | 600 | 720 | | Blade drives in, ease in, stops dead. Ash puff flies out on arcs 600 to 1000 (quiet, a few particles, straight ahead). |
| Lever, ribbon snaps | 720 | 960 | | Handle tips back 20 deg and returns; ribbon ends spring back along the arms with a small overshoot. |
| Cracks race to the corners | 900 | 1300 | | Drawn in `steps()` of whole art px from the centre; glow steps up behind the tip. Shovel withdraws 1000 to 1400 (quiet arc out of the frame). `onreveal` at 1300, so `Code.svelte`'s 0.7 s power on runs behind the slabs. |
| Slabs tip in | 1300 | 2300 | | `rotateX` (top, bottom) and `rotateY` (left, right) on each slab's outer edge, 0 to 84 deg, ease out toward edge on, staggered 60 ms clockwise from the top. The cracks' lava light lights the slabs' inner edges. |
| **Main total** | 600 | 2300 | 57% | At least 40%. |
| Rock back | 2300 | 2480 | | 84 back to 74 deg, ease out. |
| Slide off | 2480 | 3000 | | Each slab slides out across its own edge and out of the frame, ease in. `onopened` when the last one finishes; nothing moves after. |
| **Follow through total** | 2300 | 3000 | 23% | At most a quarter. |

No slab passes edge on and comes back (it peaks at 84 deg), so nothing blinks. The shovel is gone
before the slabs move, so one thing moves at a time.

## Build

- One file, `site/src/extras/2026/7/Unwrap.svelte`, the usual props; no buttons of its own, no new
  colours, no new dependencies, no kit changes. Hover and focus through `:global(.present:hover)` and
  `:global(.present:focus-visible)`.
- The crust is one SVG pattern in art px. Each slab is a layer with a triangle `clip-path` (centre to
  two corners) holding the same crust and ribbon drawing, so the seams line up exactly until they part;
  its `transform-origin` is its outer edge, with perspective on the parent, origin at the centre.
- Every move is a Web Animation (`element.animate`), so the year page's faster playback rate and the
  capture freeze hook both reach it. `onreveal` and `onopened` come from finish events, never a
  `setTimeout`, so no timer outlives the motion.
- Glow levels for the idle crack and the four cracks come from the kit's glow helpers (`surface/glow.ts`,
  emitter `hot`), so they step and never pop or change hue.
- `compact`: no tag; the X, the shovel, the bite, the cracks and the slabs stay. The heap and the
  shovel keep inside `clipInsets` (`site/src/lib/unwrap/clip.ts`) while the crust fills the box.
- Reduced motion: the wrapped still (crack at `faint`, no flakes), no hover change; `Code.svelte` opens
  at once.
- No input appears: the X, the rocks and the cracks are fixed art.
- Polish: key pose stills first, then
  `extras frames frozen /2026/7 --do hover:.present --do click:.present --crop .code --every 80 --for 3100`
  and one `extras frames real /2026/7 --do hover:.present --do click:.present --crop .code --reduced --seek --video`,
  at 1440 by 900 and 390 by 844, plus the day's panel on the year page (`compact`). Every lint finding
  gets a verdict.

## Left out on purpose

The barrel of quantum uncertainty and part 2's lines pulling in to the X: a barrel rising out of the
pit would add a beat and push past 3.5 s, and it would cover the code it should reveal. The replay and
the panel scene can carry the X found by its neighbours.

## Questions

None. The plan needs no kit part or tool that does not exist (`clipInsets` and the glow helpers are in
the kit; Web Animations need nothing new).
