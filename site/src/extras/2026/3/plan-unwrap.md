# Unwrap plan: 2026 day 3, Foggy Forest

## The moment

In the fog, the surveyor's string around four trees on the Elves' folded tree map twists from a
square into a diamond and slips off, and the map's two folded halves swing open like a gatefold while
the code powers on behind them.

Physical motion: a string looped round four pegs, twisted until it slides off, then a folded paper
map springing open on its two creases.

## What is on screen

- **The map** fills the panel. It is dark green paper (the default unwrap's paper tones, so the
  replay's line still glows through) with a faint grid of dots for bare ground and small pixel trees
  scattered over it, some standing in a suspiciously neat row.
- **The fold**: the map is folded as a gatefold, two halves meeting at a seam down the middle. Each
  half shows a thin lighter edge along the seam so it reads as paper with thickness.
- **The four corner trees**: a square of four trees centred on the seam, two on each half, about 36%
  of the panel's shorter side across. They are the present's knot.
- **The string**: the gold ribbon, run as a square frame round the four trunks. Its top and bottom
  sides cross the seam, so it is what holds the halves shut. A small petrichor jar hangs from the top
  right corner as the gift tag, with the short label `unwrap the code` and a dim `spoilers inside`
  under it.
- **The fog**: two soft bands of pixel fog (three tones of `--dim` to `--ice` at low opacity) drift
  across the lower third and behind the tag, never over the label text.

Everything is drawn on an integer grid with crisp edges and sized from the panel (`cqmin`), so the
trees, string and jar read at 1440 by 900 and on the 390 by 844 phone, where the wrapped panel is
capped at 340 px tall.

## Key poses

| Pose | What the viewer sees |
| --- | --- |
| **Wrapped** (idle) | Folded map, gold square of string round four trees, jar tag, fog bands drifting slowly sideways (linear loop, about 14 s per pass). |
| **Hover** | The string tightens a hair and the four corner trees brighten one tone (200 ms ease out); back on leave. |
| **Anticipation** | The four corner trees flare gold at once; the string square winds back 6 deg the wrong way, and the two halves pinch a little toward the seam. |
| **Peak** | The square snaps round to a 45 deg diamond (the part 2 tilt); its corners slide off the trunks, the string goes slack and drops with the jar out of the bottom of the frame. |
| **Open** | Free of the string, both halves swing outward on their outer edges in 3D, overshoot toward edge on and settle back, then slide out of the frame; the fog bands are pushed off sideways by the draft; the code has powered on behind. |

## Beat table (total 1600 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Trees light (quiet, overlaps) | 0 | 160 | | Four corner trees glow up the tone ramp, fade in, no pop |
| Wind up | 60 | 300 | | String square rotates to -6 deg (ease out); halves pinch to scaleX 0.99 |
| Twist and slip | 300 | 520 | | Square rotates -6 to 45 deg (ease out, a small overshoot to 48 and back); string drops with the jar under weight (ease in), leaving the frame |
| **Anticipation total** | 0 | 520 | 32.5% | at most a third |
| **Swing** (main action) | 520 | 1200 | 42.5% | Halves rotateY from 0 to 84 deg, ease out toward edge on, so the readable 10 to 70 deg range takes most of the time; perspective origin in from each hinge toward the middle |
| Code powers on (quiet, overlaps) | 600 | 1100 | | Beam opens from the seam outward with a brief phosphor flare, like the default |
| **Follow through** | 1200 | 1600 | 25% | Halves settle 84 back to 74 deg, then slide out past the panel edges; fog bands drift off sideways; `onopened` at 1600, nothing moves after |

No face passes 90 deg, so nothing blinks with `backface-visibility`. The string drop and the swing do
not overlap: the halves wait until the string has cleared them (the cause is on screen).

## Contract and calm version

- `site/src/extras/2026/3/Unwrap.svelte` only, no new kit code, no new dependencies. Props
  `{ opening, onopened }`; no buttons of its own; one timer for `onopened`, cleared on destroy.
- Under `prefers-reduced-motion: reduce`: the fog stands still, hover does nothing, and if `opening`
  turns true `onopened` is called at once. The wrapped still is the folded map with the string and tag.
- Polish pass with `extras-frames frozen` and `real --reduced --seek` on `/2026/3`, cropped to
  `.code`, at both sizes; hover, focus and click checked under reduced motion.

## Approved by the developer

Approved as planned. Main action: the gatefold swing (not the fog clearing). Tag: the petrichor jar hangs as the gift tag.
