# Unwrap plan: Dusty Shed

## The moment

**The shed's rusty side door, tied with a ribbon, groans inward on stiff hinges, and a wedge of
daylight spills across the dark inside, where the code list resolves out of black as the eyes adjust.**

The reader stands outside in the snow. The door is the present; the code is what the shed holds.

## Key poses

| Pose | On screen |
| --- | --- |
| **Wrapped** (rest) | Dark weathered planks fill the panel, vertical, pixel drawn. Two iron hinge straps on the left, a latch on the right. A gold ribbon loops over the latch with a bow; the tag hangs from it: **unwrap the code** (`--pixel`, warm) and *spoilers inside* (dim). A cobweb in the top right corner. A few snow pixels blow sideways past. |
| **Idle** | Snow drifts by slowly; the tag sways a little in the wind. Nothing else moves. |
| **Hover / focus** | The latch lifts a notch and the door gives a 2 deg tug outward and back (200 ms), as if testing it. |
| **Anticipation** | Latch up, ribbon slack and sliding off it. The door tugs outward 3 deg and judders against the rust; flakes of rust drop from the hinges. |
| **Peak** | Door swung in to about 60 deg, seen in perspective: its latch edge far and small. Light wedge across the floor, dust motes swirling in it, the cobweb snapped and its strands swinging. Behind, the code glowing too bright and blurred. |
| **Open** | Door at the hinge as a thin dark sliver, the light softened into the code's own glow. The sliver and the light fade together; the code stands clear. |

## Beat table (2600 ms)

| Beat | Start ms | End ms | What moves |
| --- | --- | --- | --- |
| Anticipation | 0 | 550 | Latch lifts (0 to 220). Door tugs out to 3 deg and judders twice. Rust flakes fall. |
| Ribbon and tag fall (quiet, secondary) | 180 | 730 | Ribbon slides off the latch, tag follows; both fall out the bottom, ease in, the ribbon bending as it drops. |
| **Main action: the swing** | 550 | 2010 | Door rotates inward 3 to 84 deg on the left hinge, ease out toward edge on. Two short hitches (about 20 and 45 deg) for the rusty groan, slowdowns, never reversals. |
| Light and dust (quiet, secondary) | 620 | 2110 | The wedge of light widens from the latch side as the gap grows; about 14 motes puff off the frame and drift on arcs, only inside the light. Cobweb stretches from 600 and snaps at 950, swings, passes one in between pose at 1180, swings back and hangs. |
| Code powers on (the panel's own) | 1010 | 2290 | The panel's `power` animation in `Code.svelte` (`.opening .source`): brightness and blur settle, which reads as eyes adjusting. The panel schedules it at 550 for its default unwrap, behind a door that is still shut, so this unwrap moves it to the first hitch, when the gap is wide. |
| Follow through | 2010 | 2290 | Door bumps the inner wall: 84 back to 78 deg. Cobweb strands settle. |
| Settle | 2290 | 2600 | Light fades into the code's glow; the door sliver dims out. `onopened` at 2600. |

Budget: anticipation 21%, main 56%, follow through and settle 23%. Nothing changes after 2600.

## How it is built

- **One file**, `site/src/extras/2026/1/Unwrap.svelte`, with `{ opening, onopened }`. No kit changes.
- **Door**: a full panel layer, `rotateY` from `transform-origin: 0 50%`, perspective in from the hinge
  toward the middle, sized to the panel with container units so it holds at 1440 by 900 and on the
  340 px phone panel. Overshoot stays under 90 deg, no `backface-visibility` blink.
- **Planks and props**: planks as a CSS gradient on whole pixels; hinges, latch, bow, cobweb, rust
  and motes as small SVG pixel sprites (`crispEdges`), scaled by whole steps of the panel size.
- **Colours**: wood from dark mixes of `--bg`, `--line` and `--dim`, kept dark so the replay's line
  glow seeps through; ribbon and tag on `--warm-a` and `--warm-b`; daylight on `--cool-b`. No new
  colours.
- **Hover**: the panel owns the button, so hover and focus use `:global(.present:hover)` and
  `:global(.present:focus-visible)` from inside the component.
- **Timing**: CSS animations from one class set when `opening` turns true, and one `animationend`
  on the settle layer calls `onopened` once. No timers left after it.
- **Reduced motion**: the wrapped door as a still (snow and tag frozen, no hover tug); the panel
  already skips `opening` and opens at once.

## Checks before hand back

`extras-frames frozen` and `real --reduced --seek --video` on `/2026/1`, cropped to `.code`, at both
sizes: the latch, ribbon and hinges read on the phone, the door never leaves its hinge, no blink at
edge on, motes stay inside the light.
