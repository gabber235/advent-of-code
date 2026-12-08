# Unwrap plan: 2026 day 8, Word Pass

## The moment

**At the station in the mountain pass the code sits behind the warden's steel gate, tied shut with
a gold ribbon that is really a paper tape with a three letter seed printed at its left end. A
bracket drops onto the seed and the word grows: letters lift out of the bracket, cross in the air,
and land mirrored on the blank tape, faster and faster until the tape is full. The lock slot on the
gate swallows the whole word, its lamp steps up to bright, and the heavy gate rolls aside on its
rail into the rock while the code powers on in the hall behind.**

Physical motion: letters thrown on short arcs from a window onto the end of a tape (mirrored, so
their arcs cross over each other), a tape yanked into a slot, then a heavy slab starting slowly on a
rail and rolling out of the frame.

## What is on screen (wrapped)

- **The gate** fills the panel: a riveted steel slab in chunky art pixels (`--line` plates, `--dim`
  rivets and seams, toward `--bg`), `crispEdges`, dark enough for the replay's line glow to show
  through. A toothed rail runs along its bottom edge with one cog (`--dim`) at the lower left.
- **The lock** on the gate's right edge: a narrow slot with a small lamp above it (emitter `cool`,
  idle at `off`).
- **The ribbon tape** runs across the gate at mid height, from the left edge into the slot: a gold
  band (`--warm-a`, one art px of `--warm-b` along its lower edge) divided into square tiles. The
  first three tiles carry the seed `e l f` in `--pixel` (dark ink on the gold); the rest are blank. A
  bow (`--warm-b` folds) sits on the tape a little right of the middle.
- **The tag** hangs from the bow: `unwrap the code` (`gt-warm`) and a dim `spoilers inside`. No tag
  when `compact`.

Tile size comes from the panel's short side (about 22 px on the 358 by 340 phone panel, capped near
36 px on desktop), so the tape holds about 14 tiles on a phone and more on desktop. The letters are
fixed art, never the input.

## Key poses (rough sketch)

`[e]` lettered tile, `[ ]` blank tile, `B` bow, `^` bracket, `|>` slot, `o` lamp.

```
Wrapped                     Bracket on (antic.)         Copying (main)              Tape full               Gate rolls (open)
                         o                           o                           o                       o
[e][l][f][ ][B][ ][ ][ ]|>  [e][l][f][ ][ ][ ][ ][ ]|>  [e][l][f][e][ ][ ][ ][ ]|>  [e][l][f][e][f][l][f]|>  code  |[e][l]...|>
 ^                           ^^^                         .--'  '--.                                          lit   | gate slides
     tag                     bow hops off                [e][l][f][e][f][l][ ][ ]                                  | out left
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | The tape's tag sways 1 art px in the mountain wind (2.8 s loop); the lamp breathes `off`, `faint`, `off` every 3.2 s. | Still, heavy steel. |
| **Hover / focus** | The bracket peeks down 2 art px over the first tile and back (200 ms). | "Start here". |
| **Bracket on** (anticipation) | The bow hops off (squashes on take off, it is soft) and falls out of the bottom of the frame; the bracket drops onto tile 1 on a short arc and lands with a 1 art px overshoot. | The window is the cause of every copy after it. |
| **Copying** | Each step, a copy of the window's letters lifts, the letters cross in the air (the leftmost source flies farthest on the highest arc, so no two arcs touch) and land on the next blank tiles; the bracket then slides one tile on and stretches one tile wider. Steps 1 to 3 are shown slowly (1, 2 and 3 letters); the rest speed up until the tape reaches the slot. | Letters are hard: no squash, a 1 art px settle on landing. |
| **Tape full** (peak) | The bracket lifts off; the tape is yanked right into the slot and its left end runs out through it; the lamp steps `faint`, `lit`, `bright`, `flare`, back to `bright`. | The lock takes the word: the cause of the gate moving. |
| **Gate rolls** (open) | The gate jolts 1 art px right (unlatching), then rolls left on its rail, slow at first, the cog turning with it, and leaves the frame at the left; a few dust puffs kick up from the rail and fall out of the bottom. The code powers on behind. | Weight: a slow start, speeding up. |

Each pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before timing.

## Beat table (3400 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Lamp wakes (quiet) | 0 | 200 | | `off` to `faint`. |
| Bow hops off (quiet) | 80 | 480 | | Secondary, overlaps the bracket. |
| Bracket drops onto tile 1 | 160 | 560 | | Arc down, x ease out, y on its own element, 1 art px overshoot. |
| **Anticipation total** | 0 | 560 | 16% | At most a third. |
| Copy step 1 (1 letter) | 560 | 920 | | Lift and land 280 ms, bracket slides and stretches 80 ms. |
| Copy step 2 (2 letters) | 920 | 1240 | | The two letters cross in the air. |
| Copy step 3 (3 letters) | 1240 | 1500 | | |
| Fast steps to the slot | 1500 | 1800 | | Each step shorter than the one before (about 120 ms down to 60 ms), every letter still lands; the last step's letters past the slot go straight into it. |
| Tape yanked into the slot | 1800 | 2080 | | Bracket lifts off (quiet, 1800 to 1900); tape slides right, ease in, its left end exits through the slot. Lamp steps up 1960 to 2160. |
| Gate jolt and roll | 2080 | 3000 | | Jolt right 2080 to 2160; roll left ease in from 2160 until fully out of the frame at 3000; cog turns linearly with the travel. `onreveal` at 2200, as the gate's right edge first clears the panel's right edge, so `Code.svelte`'s 0.7 s power on runs behind the gate. |
| **Main total** | 560 | 3000 | 72% | At least 40%. |
| Dust settles | 3000 | 3400 | 12% | Puffs kicked up along the rail during the roll drift down and out of the bottom of the frame. `onopened` when the last puff leaves; nothing on screen after. |

Everything leaves the frame before `onopened`, so nothing pops when `Code.svelte` removes the
component. One thing moves at a time: the bow is gone before the first copy, the bracket is gone
before the yank, the tape is gone before the gate moves.

## Build

- One file, `site/src/extras/2026/8/Unwrap.svelte`, the usual props; no buttons of its own, no new
  colours, no new dependencies, no kit changes. Hover and focus through `:global(.present:hover)` and
  `:global(.present:focus-visible)`.
- The tile count comes from the measured width; the copy steps are computed once from the seed and
  that count (window start and length grow by one per step), so every letter on the tape follows the
  story's rule.
- Every move is a Web Animation (`element.animate`), so the year page's faster playback rate and the
  capture freeze hook both reach it. `onreveal` and `onopened` come from finish events, never
  `setTimeout`.
- The lamp's glow comes from the kit's glow helpers (`surface/glow.ts`, emitter `cool`), so it steps
  and never pops or changes hue.
- `compact`: no tag; tiles scale down so the tape still holds at least 9 tiles; two slow copy steps,
  then the fast ones, the yank and the roll. The lock and the tape keep inside `clipInsets`
  (`site/src/lib/unwrap/clip.ts`) while the gate fills the box.
- Reduced motion: the wrapped still (lamp `off`, tag at rest), no hover change; `Code.svelte` opens
  at once.
- Polish: key pose stills first, then
  `extras frames frozen /2026/8 --do hover:.present --do click:.present --crop .code --every 80 --for 3500`
  and one `extras frames real /2026/8 --do hover:.present --do click:.present --crop .code --reduced --seek --video`,
  at 1440 by 900 and 390 by 844, plus the day's panel on the year page (`compact`). Every lint
  finding gets a verdict.

## Left out on purpose

- The warden's refusal and part 2's leap of a hundred trillion letters: a refusal before the gate
  opens adds a beat and pushes past 3.5 s. The replay and the panel scene carry them.
- Neutrino flashes in the hall: the hall behind the gate is the code panel itself, so flashes would
  sit over the code and vanish when the component goes.

## Questions

- The seed on the tape is the fixed word `elf`, not the example's seed. Fine, or prefer plain
  unlabelled glyph blocks?
- No kit part or tool is missing: `clipInsets` and the glow helpers exist, and Web Animations need
  nothing new.
