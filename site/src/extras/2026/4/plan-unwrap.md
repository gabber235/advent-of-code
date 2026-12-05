# Unwrap plan: 2026 day 4, Perilous Pier

## The moment

**The port's fussy old printer, taught a four colour pattern, runs along the storm scoured barcode
that hangs over the container door, stamping its pattern again and again until every grey gap takes
a colour; its blade snips the last, cut short pass, the freed barcode swings down on its one remaining
hanger and drops away, and the code powers on inside the container.**

Physical motion: a print carriage hopping along a rail and stamping, then a hanging sheet cut loose at
one corner swinging down like a pendulum and falling.

## What is on screen

- **The barcode** fills the panel: 22 tall vertical bars of equal width, a hanging sheet of
  container label. The colours repeat the printer's pattern **green, yellow, blue, orange**
  (`--cool-a`, `--warm-a`, `--cool-b`, `--warm-b`, the same token per colour as day 2's rainbow),
  drawn dark (mixed toward `--bg`) so the replay's line still glows through.
- **The scoured gaps**: 8 bars in three stretches (bars 3 to 5, 10 to 12, 17 and 18) are grey static,
  `--dim` and `--line` noise in whole art pixels.
- **The rail**: one thin steel row along the top. The sheet hangs from it on **two hangers**, one at
  each top corner.
- **The printer**: a small boxy carriage parked on the rail at the left, four pips on its face showing
  its pattern (unlit while wrapped), a tiny blade folded at its right side.
- **The tag** hangs from the sheet's lower right corner: `unwrap the code` (warm, `--pixel`) and a dim
  `spoilers inside`. Left out when `compact`.

All sizes come from the panel (`cqmin`, whole art pixels, `crispEdges`), so 22 bars, the pips and the
blade read at 1440 by 900 and on the 390 by 844 phone (wrapped panel capped at 340 px).

## Key poses (rough sketch)

Letters are bar colours (g y b o), `.` is grey static, `[P]` the printer, `|` a hanger.

```
Wrapped                          Anticipation
=|[P]===================|=       =|[P]*==================|=
 g y . . . y b o g . . . o       g y . . . y b o g . . . o
 g y . . . y b o g . . . o  ...   pips light g, y, b, o; carriage
 g y . . . y b o g . . . o        winds back a hair
                     [tag]

Peak (last trip, blade drops)    Open (follow through)
=|=================[P]x|=        =|================[P]===
 g y b o g y b o g y b o g y       \  code powering on
 every gap filled, known bars       \ in the wedge the
 clicked; 2 of 4 colours stamped     \ swinging sheet leaves
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | Scoured barcode, printer parked, tag hanging. The grey gaps flicker as static (`steps()`, a two frame flicker every 700 ms). | Gravity: tag hangs straight. |
| **Hover / focus** | The printer's pips blink once in order and the carriage nudges 1 art px (200 ms ease out), as if warming up. | |
| **Anticipation** | Pips light one by one in pattern order; the carriage winds back 2 art px. | The pull back before a hop. |
| **Main action** | Six trips, each four bars long: hop, press, the four bars below take the pattern. Grey bars glow up from static to colour; known bars click (a short warm flash). The sixth trip is cut short at the right edge: two colours, then the blade drops and snips the right hanger. | Hard carriage: no squash; a 1 art px press down on landing. |
| **Open** | Freed at the right, the sheet swings down round its left hanger, an arc that bares the code from the top right in a widening wedge, then leaves the frame to the lower left. The tag swings with it. The rail and printer lift off the top. | Gravity: the sheet speeds up as it falls (ease in). Its free end draws an arc. |

## Beat table (total 2880 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| **Anticipation**: taught the pattern | 0 | 560 | 19% | Pips light in steps, 110 ms apart; carriage winds back 2 art px (ease out) |
| **Main action**: print run | 560 | 2160 | 56% | Six trips of about 267 ms each, never overlapping: hop four bars (120 ms, ease out), press and stamp (147 ms, bars fade to colour, known bars flash). Last trip stamps two bars, blade drops and snips the right hanger (2000 to 2160) |
| Code powers on (the panel's own, quiet) | 2160 | 2860 | | `onreveal` at the snip; the panel's `power` animation in `Code.svelte` runs behind the sheet |
| **Follow through**: swing and drop | 2160 | 2880 | 25% | Sheet rotates round its top left hanger 0 to 90 deg, ease in (gravity), and is off the panel at 2880. Rail and printer lift up out of the top (2500 to 2880, quiet). `onopened` at 2880, nothing moves after |

The swing is a flat 2D rotation (no 3D faces), so nothing can blink edge on. The print run and the
swing never overlap: the sheet holds still until the blade has cut (the cause is on screen).

## Contract and calm version

- `site/src/extras/2026/4/Unwrap.svelte` only; no kit changes, no new dependencies. Props
  `{ opening, onopened, onreveal, compact }`; no buttons of its own; one timer for `onopened`, cleared
  on destroy. Hover and focus through `:global(.present:hover)` and `:global(.present:focus-visible)`.
- `compact`: no tag; the print run and swing stay, at the panel's faster playback rate.
- Reduced motion: the wrapped still (static frozen, pips unlit), no hover nudge, and `onopened` at once.
- Polish: `extras-frames frozen` with `--at` stills of every key pose first, then
  `extras-frames real /2026/4 --do hover:.present --do click:.present --crop .code --reduced --seek
  --video`, at 1440 by 900 and 390 by 844.
