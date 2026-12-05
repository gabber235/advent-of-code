# Unwrap plan: 2026 day 5, Rhythmic Factory

## The moment

**An Elf's finger jabs three odd keys on the fancy microwave (the screen goes 0, 7, 56, then flicks
to 70 in octal), hits the door button, the latch pops and the door swings out toward the reader on
its left hinge while the oven light comes on inside, which is the code powering on, and a puff of
magic smoke escapes.**

Physical motion: a hard, hinged appliance door released by a sprung latch and swung open on its
hinge, as microwave doors open.

## What is on screen (wrapped)

- **The door** fills the panel with a dark margin of 3 art px on every side, so its top and bottom
  edges are always in the frame and its keystone shows when it turns (day 3 postmortem). The left
  three quarters is the window: dark glass (mixed toward `--bg`) with a `--line` dot mesh, dark enough
  for the replay's line glow to show through. Square corners, a 1 art px `--dim` rim.
- **The keypad strip** sits on the door's right quarter (it is a fancy microwave): at the top a
  four digit screen in `--cool-a` pixel segments showing a lone `0`, below it six keys with small
  pixel icons for their tricks (digit, ×, ÷, a→b, oct, ⌫), and at the bottom a wide door button.
  Keys are `--line` with `--dim` icons; a pressed key lights `--cool-mid`.
- **The present**: a small gold bow (`--warm-a`, `--warm-b`) stuck on the door's top right corner,
  and the tag hanging on a string from the door's edge below the keypad: `unwrap the code` (`--pixel`,
  warm) and `spoilers inside` (dim). The tag is left out when `compact`.
- **The finger**: an Elf's finger (one `--cool-b` mitten cuff, a `--text` fingertip), off frame at
  the right until the unwrap starts, so every key press has its cause on screen.

Everything is drawn in whole art pixels sized from the panel (`crispEdges`), so the digits, key icons
and bow read at 1440 by 900 and in the 340 px tall phone panel.

## Key poses (rough sketch)

`#` door rim, `.` mesh, `[n]` keys, `F` the finger.

```
Wrapped (idle)              Anticipation (press 3)       Main, mid swing (~45 deg)     Open
+----------------+--+       +----------------+--+        +\                 code       code lit
|. . . . . . . . | 0|       |. . . . . . . . |70|        | \  keystone:     lighting   in full,
|. . . . . . . . |[]|       |. . . . . . . . |[]|        |  \ far (hinge)   up behind  violet
|. . . . . . . . |[]|       |. . . . . . . . |[]|<F      |  | edge short,   the door   puffs
|. . . . . . . . |[]|       |. . . . . . . . |[]|        |  | near edge                rising,
|. . . . . . . . |==| tag   |. . . . . . . . |==|        |  / tall, edge                fading
+----------------+--+       +----------------+--+        | /  strip wide              
                                                         +/
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | The `0` blinks in steps every 1.2 s, like a microwave whose clock nobody set. | None; the tag hangs straight under gravity. |
| **Hover / focus** | One key dips 1 art px and lights `faint`, the screen digit flares once (200 ms). | A press. |
| **Anticipation** | The finger arcs in from the right edge and jabs three keys; each key dips and lights, the screen steps 0 → 7 → 56 → 70 (the octal flick changes all digits in one `steps()` jump). Then the finger presses the door button and the door tugs in 1 art px at its free edge. | The finger's push; hard keys, no squash. |
| **Peak** (latch pop) | The free edge springs out about 6 deg; light leaks round the door's edges as the code powers on behind it. | The latch spring. |
| **Main, midpoint** (45 deg) | The door turns toward the reader on its left hinge: its near (right) edge taller than the hinge edge, top and bottom edges slanted in the frame, a drawn edge strip (the door's thickness, `--dim`) widening on the free side, the face darker by angle (light from the upper left). The tag lags behind on its string. | Gravity on the tag; keystone, edge strip, shading. |
| **Open** | The door has swung past edge on and out of the left edge (a drawn back face, gasket rim in `--line`, for the frames past 90 deg). Violet puffs of magic smoke rise from the top of the lit code and fade out. | Smoke rises and swells (soft). |

Each pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before any
timing work.

## Beat table (2960 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Finger in | 0 | 160 | | Finger arcs in from the right edge to the digit key (x ease out, y on its own element). |
| Three presses | 160 | 640 | | 160 ms each: dip and light the key (60 ms), the screen steps to its new number, hop to the next key. |
| Door button and tug | 640 | 960 | | Finger presses the door button (the screen flashes `70` twice), withdraws to the right (quiet); the door's free edge tugs in 1 art px, then pops out 6 deg at 960. |
| **Anticipation total** | 0 | 960 | 32% | At most a third. |
| `onreveal` | 960 | | | At the latch pop: the oven light comes on. `Code.svelte`'s 0.7 s `power` runs behind the door (quiet). |
| **Door swings** (main) | 960 | 2240 | 43% | `rotateY` on the left hinge, toward the reader, 6 to 120 deg, perspective origin in from the hinge, depth about 3× the panel width so the near edge does not balloon. Timed by what the viewer sees: most of the time spent between 10 and 70 deg, ease out toward edge on, then it gathers speed past 90 and leaves the frame on the left. The tag swings on its string, lagging (overlapping action). |
| **Follow through**: magic smoke | 2240 | 2960 | 24% | Five or six violet and orchid pixel puffs curl up from the top of the opened oven on arcs, swelling as they rise, stepping down `lit`, `faint`, `off`, and leave or fade by 2960. `onopened` on the last puff's `animationend`; nothing moves after. |

## Build

- One file, `site/src/extras/2026/5/Unwrap.svelte`, props `{ opening, onopened, onreveal, compact }`;
  no buttons of its own, no new colours, no new dependencies. Hover and focus through
  `:global(.present:hover)` and `:global(.present:focus-visible)`.
- Every beat is a CSS animation started by one class when `opening` turns true. `onreveal` comes from
  the latch pop's `animationend` and `onopened` from the last puff's, never a `setTimeout`, so the
  year page's faster playback rate (`PanelUnwrap.svelte` sets it on the animations) speeds both up and
  no timer outlives the motion.
- `compact`: no tag, no key icons (plain keys), same beats; the door and its swing stay. Kept inside
  the comic panel's slanted clip (see questions).
- Reduced motion: the wrapped still with a steady `0`, no blink, no hover change; `Code.svelte` opens
  at once without playing it.
- Polish: key pose stills first, then
  `extras frames frozen /2026/5 --do hover:.present --do click:.present --crop .code --every 80 --for 3200`
  and `extras frames real /2026/5 --do hover:.present --do click:.present --crop .code --reduced --video`,
  at 1440 by 900 and 390 by 844, plus the year page's panel. Every lint finding gets a verdict.

## Questions

1. **Slanted panel clip.** On the year page the comic panel clips the unwrap to a slanted shape. Day
   4 measures that clip inside its own `Unwrap.svelte` (`measureClip`, about 40 lines) so its props stay
   inside. Day 5's finger and keypad need the same. Should that move into a shared helper (for example
   `site/src/lib/unwrap/clip.ts`, with a line in `kit.md`, day 4 switched to it on its own pull request
   first), or should day 5 skip it and keep a wider margin in `compact`? I will not copy it without a
   decision.
2. **Keypad on the door.** Putting the keys on the door (not the cabinet) lets one object leave the
   frame and bare the whole code. A cabinet side strip would stay over the code's right edge and need
   its own exit. I plan the keys on the door unless you prefer otherwise.

## Developer decisions

1. Keys on the door. 2. Move the slanted panel clip measurement into a shared kit helper (for example site/src/lib/unwrap/clip.ts, with a line in kit.md) and use it for day 5; leave day 4 on its own copy, it moves over later on its own pull request.
