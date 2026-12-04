# Unwrap plan: 2026 day 2, Fulminating Farmland

## The moment

**A crate of storm thunder, tied with the gold ribbon, rumbles and jolts on the flat car until the
ribbon snaps, then its front board tips forward on its bottom hinge and falls away toward the reader,
and the trapped lightning flashes out of the open crate as the code powers on inside it.**

Physical motion: a heavy plank board hinged at the bottom, shoved by what is inside, tipping and then
falling under its own weight.

## What is on screen (wrapped)

- **The board** fills the panel: vertical dark planks (mixes of `--bg`, `--line`, `--dim`, kept dark so
  the replay's line glow seeps through), nail heads in pixels, one stencilled pixel lightning bolt in
  the middle in `--dim`. Its top edge sits a little below the panel top, under a dark strip that is
  the crate's lid seen edge on, so the board's top edge is on screen when it starts to move.
- **The gaps** between planks: hairlines that carry the thunder's light (`--cool-mid` to `--cool-b`).
- **The ribbon**: gold (`--warm-a`, `--warm-b`), one band across, one down, a bow at the crossing.
  The tag hangs from the bow: `unwrap the code` (`--pixel`, warm) and `spoilers inside` (dim). Left
  out when `compact`.
- Everything on an integer grid with crisp edges, sized in container units, so the bolt, bow and nail
  heads read at 1440 by 900 and on the 340 px phone panel.

## Key poses

Each pose is built and recorded as a still (`extras-frames frozen --at`, both sizes) before any timing
work, with the force that shapes it and the depth cue that shows it.

| Pose | What the viewer sees | Force, depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | Board, ribbon, tag. Every 3.5 s the crate gives one small jolt (2 px, hard, no squash) and the gaps flicker light; the tag swings after it. | the thunder inside |
| **Hover / focus** | One jolt and the gaps brighten one tone (200 ms ease out), back on leave. | the thunder |
| **Anticipation** | Three growing jolts, gaps glowing `--cool-b`; the ribbon strains and snaps at the knot; the board leans in 2 deg. | the push from inside |
| **Main, midpoint** (about 45 deg) | Board tilted toward the reader: plank seams splay outward (keystone), its top end grain strip widens, its face lighter as it turns up into the sky light; a band of glowing code open above it. | gravity; keystone, edge strip, shading |
| **Open** | Board gone out the bottom edge; a few sparks rising and winking out over the lit code. | the lightning leaving |

## Beat table (2600 ms)

| Beat | Start ms | End ms | What moves |
| --- | --- | --- | --- |
| Rumble | 0 | 380 | Three jolts, each bigger (translate and 1 deg tilt, ease out); gaps step up the light ramp. |
| Ribbon snaps | 380 | 700 | Ribbon parts at the knot; its ends whip out and fall from the bottom edge (ease in); the bow hops off on an arc, the tag falls with it. |
| Wind up | 700 | 850 | Board leans in 2 deg, gaps flare. |
| **Anticipation total** | 0 | 850 | 33% (at most a third) |
| **Board falls** (main) | 850 | 2050 | 46%. `rotateX` on the bottom hinge, perspective origin above the middle. Timed by what the viewer sees: the top edge's screen position starts slowly and gathers speed (weight), crossing the frame over the beat and leaving through the bottom edge; angles solved from that, never passing a hidden back face. |
| Flash (quiet, overlaps) | 950 | 1250 | Ice white light floods the widening opening, flickers twice like lightning and fades (fast glow, no pop). |
| Code powers on (the panel's) | 1050 | 1750 | `onreveal` at 1050, when the opening is about 8% of the panel; `Code.svelte`'s 0.7 s `power` animation reads as the flash settling. |
| **Follow through** | 2050 | 2600 | 21%. The board hits the flat car out of frame: 8 pixel sparks jump up from the bottom edge on arcs and wink out along the light ramp; a last faint flicker. `onopened` at 2600; nothing moves after. |

The ribbon has left the frame before the board moves, so the cause of every move is on screen and
only one thing moves at a time.

## Build

- One file, `site/src/extras/2026/2/Unwrap.svelte`, props `{ opening, onopened, onreveal, compact }`.
  No kit changes, no new dependencies, no new colours, no red.
- CSS animations from one class set when `opening` turns true; one `animationend` on the last spark
  calls `onopened`, and `onreveal` fires from a keyframe event or a single timer cleared on destroy.
- Hover and focus via `:global(.present:hover)` and `:global(.present:focus-visible)`.
- `compact`: no tag, same beats; the calendar panel sets the playback rate.
- Reduced motion: the wrapped board as a still (no jolt, no flicker, no hover change), and
  `onopened` at once.
- Polish with `extras-frames` at 1440 by 900 and 390 by 844, cropped to `.code`: the bolt, bow and
  board top edge read on the phone, the board's face keeps visible depth cues at mid swing, sparks
  stay inside the frame until they wink out.
