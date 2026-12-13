# Unwrap plan: 2026 day 12, Unfathomable Workshop

## The moment

**The code lies under the workshop's schematic: a square of room letters tied with the gold ribbon
along the line from the front door to receiving. The ribbon slips off, every letter blooms into its
little room of walls and floor, doorways locking into line, and you carry your crate along the
shortest way from the front door on the left to receiving on the right. Receiving lights up warm,
then the workshop folds itself back up: its rows of rooms fold onto the middle row like a
concertina, that row squeezes to the one glowing line you walked, and the line runs into receiving's
lamp and goes out, while the code powers on where the workshop was.**

Physical motion: letters swelling and snapping into rooms (a beam drawing rows), a carrier walking a
maze, then a folded paper plan collapsing on its seams, the way a picture tube squeezes to a line
and a dot.

## What is on screen (wrapped)

- **The sheet** fills the panel: dark schematic paper (`--bg` toward `--deep`) with a faint `--line`
  grid, whole art pixels, `crispEdges`, dark enough for the replay's line glow.
- **The recursive room**, centred and square: a fixed 5 by 5 grid of letters (`--pixel`, `cool`),
  four kinds that differ partly by case, for example:

  ```
  W s w S w
  s W S w s
  w S s W S
  S w W s w
  w S s w W
  ```

  Made up here, never the example or the input. Each kind has its own fixed 5 by 5 room of walls
  (`--dim`, a `--line` edge) and floor (`--bg`), with an open doorway in the middle of each side, so
  every room joins its neighbours. The component checks once in its dev build that the plan (25 by
  25 tiles) has a path from the left door of the middle row to the right one, and finds the shortest
  path with a BFS over the fixed data, so the walk that plays is the real shortest path.
- **The doors**: a small notch on the plan's left edge (the front door) and one on the right
  (receiving, a lamp emitter `warm`, idle `off`).
- **The ribbon**: a gold band (`--warm-a`, one art px of `--warm-b` on one side) across the middle
  row, door to door, and one down the middle column, with a bow (`--warm-b` folds) where they cross.
  The tag `unwrap the code` (`gt-warm`) and a dim `spoilers inside` hang from the bow. No tag when
  `compact`.

Tile size is the plan's side over 25, rounded down to whole px: about 12 px on the 358 by 340 phone
panel (plan 300 px, rooms 60 px, letters about 40 px tall), capped at 18 px on desktop.

## Key poses (rough sketch)

`[` front door, `]` receiving, `=` ribbon, `B` bow, `#` walls, `@` you, `.` trail, `*` lamp.

```
Wrapped          Ribbon off       Unfolding (main)   Walked (peak)      Folding (open)
 W s w S w        W s w S w        ### ### s w S w    ### ### ### ###   (rows 0, 4 fold in)
 s W S w s        s W S w s        #.# #.# ### w s    #.. ..# #.# #.#   ===============
[w=S=B=W=S]      [w S s W S]      [... #.@ ### ...   [... ### ..# ...*]  ....@........*
 S w W s w        S w W s w        ### ### S w w      #.# #.. ..# #.#   ===============
 w S s w W        w S s w W        ### s w S W        ### ### ### ###   line, then dot, out
     tag           bow drops        waves from [        receiving lit
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | One letter at a time hums: steps `off`, `faint`, `off` (emitter `violet`, the folded space), walking the grid in reading order, 3 s loop. The tag sways 1 art px. | Still, a sheet of promises. |
| **Hover / focus** | You peek in at the front door 3 art px and back (200 ms). | "Start here." |
| **Ribbon off** (anticipation) | The sheet jiggles 1 art px; the bow hops off (squash on take off, it is soft) and falls out of the bottom on an arc; the bands slip off their edges, ease in. | The present opens first. |
| **Unfolding** | Rooms unfold in waves outward from the front door (by room distance, 7 waves): each letter swells a step and goes `faint` violet, then its room draws in over it row by row (`steps(5)`, a beam drawing rows) as the letter fades by steps; its doorways tick `faint` once as they meet a neighbour's. | Walls are hard: no squash, a 1 art px settle. |
| **Walk** | You (`ice`, a 1 tile body with a 1 tile crate above, never on wall rows) enter the front door and walk the shortest path at a steady pace, turning at every corner, a trail of `mid` footprints behind. | The carrier is the cause of the trail. |
| **Receiving lit** (peak) | You step into receiving; its lamp steps `lit`, `bright`, `flare`, back to `bright`. | The quest ends. |
| **Folding** (open) | Rows 0 and 4 fold on their seams onto rows 1 and 3 (scaleY from the seam, shading a step darker as they foreshorten), then those onto the middle row; the middle row squeezes to one line of the trail (`mid`, stepping to `lit`); the line runs right into the lamp, and the lamp steps down to `off`. | Paper folding on hinges; light from the one lamp. |

Each pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before timing.

## Beat table (3450 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Jiggle | 0 | 160 | | 1 art px left, right, back. |
| Bow hops off, bands slip away | 120 | 560 | | Bow on an arc (x ease out, y up then ease in); bands ease in off their edges. |
| **Anticipation total** | 0 | 560 | 16% | At most a third. |
| Unfolding waves | 560 | 1660 | | 7 waves 110 ms apart, rooms in a wave (at most 5) 40 ms apart, each room 260 ms. |
| Walk | 1660 | 2460 | | Steady along the path (linear, a steady walk), about 40 tiles. |
| Receiving lit | 2460 | 2620 | | Lamp to `flare` and back to `bright`. |
| **Main total** | 560 | 2620 | 60% | At least 40%. |
| Fold outer rows | 2620 | 2840 | | Ease in on the seams. `onreveal` at 2620, so `Code.svelte`'s 0.7 s power on shows above and below as the rows fold away. |
| Fold onto the middle row | 2840 | 3060 | | Same. |
| Squeeze to the line | 3060 | 3240 | | Row to a 1 art px line, trail stepping `lit`. |
| Line into the lamp, lamp out | 3240 | 3450 | | Line shortens to the right; lamp steps `bright`, `lit`, `faint`, `off`. `onopened` at 3450; nothing on screen after. |
| **Follow through total** | 2620 | 3450 | 24% | At most a quarter. |

One thing moves at a time: the ribbon is gone before the first wave lands, the last room is in
before you step in, you are still before the lamp flares, the lamp is done before the first fold.
The idle hum steps down to `off` at the click, never cut.

## Build

- One file, `site/src/extras/2026/12/Unwrap.svelte`, the usual props; no buttons, no new colours, no
  new dependencies, no kit changes. Hover and focus through `:global(.present:hover)` and
  `:global(.present:focus-visible)`. Drawn in SVG with `crispEdges`.
- The letter grid and the four room shapes are fixed data in the component; waves (room distance
  from the front door) and the walk (BFS) are worked out from them once.
- Every move is a Web Animation (`element.animate`), so the year page's playback rate and the capture
  freeze hook reach it. `onreveal` and `onopened` come from finish events, never `setTimeout`. Parts
  that rest hidden (rooms, you, the trail, the line) use `fill: 'forwards'` with a first keyframe
  equal to their rest state.
- Glows (letter hum, doorway ticks, lamp, line) from `surface/glow.ts`, emitters `violet`, `cool`,
  `warm` and `mid`, so they step and never pop or change hue.
- `compact`: no tag, no hover peek; the same plan, smaller tiles, every beat kept. The plan keeps
  inside `clipInsets` (`site/src/lib/unwrap/clip.ts`) while the sheet fills the box. Letters may go
  below 10 px there; they are drawing, not text to read, so a `small` lint finding there is intended.
- Reduced motion: the wrapped still (hum `off`, tag at rest), no hover change; `Code.svelte` opens at
  once.
- Polish: key pose stills, then
  `extras frames frozen /2026/12 --do hover:.present --do click:.present --crop .code --every 80 --for 3500`
  and one `extras frames real /2026/12 --do hover:.present --do click:.present --crop .code --reduced --seek --video`,
  at 1440 by 900 and 390 by 844. Every lint finding gets a verdict.

## Left out on purpose

- More than one level of unfolding (a letter splitting into letters before it becomes a room): at
  60 px a room cannot show 25 readable letters, and two kinds of bloom do not fit in 1.1 s.
- The train, the Elves at their benches and the cargo: the panel is the plan; the scene and the
  replay can carry the procession.
- A step counter: a number on top of the walk competes with the walker for the eye.

## Questions

- The reveal folds the plan into a line and a dot, which echoes the picture tube switching off.
  Keep it, or dive the camera through the receiving door instead (the walls rushing out past the
  edges as the code powers on in receiving's light), which nothing earlier this year does either?
- You walk in `ice` and receiving glows `warm`, so gold stays the ribbon's and the lamp's alone
  (the ribbon is gone before the lamp lights). Fine, or would you rather the walker carry a gold
  crate?
- No kit part is missing (`clipInsets`, the glow helpers and Web Animations cover it). Two known tool
  gaps still stand: there is no route that mounts a `compact` unwrap for a day without results, so
  the compact version may ship unwatched as on earlier days, and the seek check fails every unwrap
  for the tool's own reason (2026 day 9 postmortem). Build anyway and list both as known issues?

## Decisions (approved by the developer)

1. Reveal: keep the fold into a line and a dot.
2. The walker in `ice`; gold stays the ribbon's and the lamp's alone.
3. Build anyway, and list the two tool gaps (compact unwrap unwatched, seek check) as known issues.
