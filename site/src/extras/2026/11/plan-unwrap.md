# Unwrap plan: 2026 day 11, Sprawling Warehouse

## The moment

**In the warehouse the code sits in a dusty carton on a pallet, tied with the gold ribbon, its
shipping label asking for bay 314. You run the program by hand on the label: the register's needle
slides up a line, jumps over a mirror line to its reflection, and is stopped by a gate that stays
shut. The needle lands on the bay's notch, the notch lights, a forklift's forks slide into the
pallet, lift it with a shudder of dust, and drive the carton off to the left while the code powers
on where it stood.**

Physical motion: a counter needle gliding and leaping across a scale, a gate bar dropping shut,
then forks sliding into a pallet and a heavy load carried off under its own weight, dust drifting
down after it.

## What is on screen (wrapped)

- **The carton** fills the panel. The palette has no brown, so it is dark board (`--bg` toward
  `--line`) with faint vertical corrugation flutes in `--line`. A strip of `--dim` packing tape runs
  across the top seam, with a thin layer of dust specks (`--dim`) along the top edge and the label.
  A warm wash from the top (the hanging lamp, out of frame) lights the upper third. Whole art pixels,
  `crispEdges`. The paper stays dark enough for the replay's line glow.
- **The pallet**: a band along the bottom with two dark fork slots.
- **The ribbon**: gold bands across and down (`--warm-a`, one art px of `--warm-b` on one side),
  crossing below the label, with a bow and the tag `unwrap the code` (`gt-warm`, `--pixel`) and a
  dim `spoilers inside`. No tag when `compact`.
- **The shipping label**, upper middle, `--text` outline on dark: `BAY 314` (`--pixel`), a three
  digit register (`120`, rolling drums), and below it a scale from 100 to 340:

  ```
  BAY 314                 [120]
  |----|--------:--|----|-*--|
  100  ^      200  :  300  314
       needle      264 (mirror)
  ```

  The needle (`--cool-b`) starts at 120. Two gate posts stand at 200 and 300 (`--dim`, their bars
  up). A dashed mirror line at 264 (`--violet-a`, idle `faint`). The bay notch at 314 (emitter
  `warm`, idle `off`).

Fixed numbers, made up for the unwrap (never the input), checked by hand:

| Line (types in above the scale) | Gate | Register |
| --- | --- | --- |
| `+94` | none | 120 to 214, the needle glides right |
| `>200: flip 264` | 200 opens (214 is above it) | 2 × 264 − 214 = 314, the needle leaps over the mirror line |
| `<300: +50` | 300 drops shut (314 is not below it) | stays 314; the line greys out |

## Key poses (rough sketch)

`[]` label, `^` needle, `:` mirror line, `|` gate, `*` bay notch, `=` pallet, `F` forks and mast.

```
Wrapped          Ribbon off       Leap (main)       Match (peak)      Carried off (open)
+------------+   +------------+   +------------+    +------------+    +------------+
| [BAY 314]  |   | [BAY 314]  |   |  [   ...  ]|    | [  314 ✶ ] |    |##|  code    |
| ^ | : | *  |   | ^ | : | *  |   |   | :⌒^ |  |    |   | : | ^* |    |##|  code    |
|---+bow-----|   |            |   |            |    |            |    |##|  code    |
|   tag      |   |            |   |            |   F|============|    |==|  code    |
|============|   |============|   |============|    +------------+    +------------+
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | The lamp's wash buzzes: one step `lit` to `faint` and back every 3.4 s, like lights warming after the blackout. The tag sways 1 art px. | Still, a little unsteady. |
| **Hover / focus** | The bay notch steps to `faint` and back, and the needle twitches 1 art px toward it (200 ms). | "Find me." |
| **Ribbon off** (anticipation) | The wash steps up to `lit` and stays; the bow hops off (soft, squashes on take off) and falls out of the bottom on an arc; the bands slip off, the across band to the right, the down band down. | The present opens before the sum starts. |
| **Run the lines** | Each line types in (`steps()`), then its move: the needle glides with slow in and out while the drums roll; the 200 gate bar swings up and the needle leaps over the mirror line on an arc (the line steps `faint`, `lit`, `faint` as it passes); the 300 gate bar drops shut with a hard stop, the needle nudges it 2 art px and snaps back, the line greys. | The written line is the cause of every move. |
| **Match** (peak) | The needle sits on the notch; the notch steps `lit`, `bright`, `flare`, back to `bright`, and `BAY 314` glows warm. | The puzzle's moment: the number points at the shelf. |
| **Forks in** | The mast enters at the left edge with its amber beacon blinking in steps (`hot`, `off`); the forks slide into the slots, ease out, stopping with a 1 art px bump. | The cause of the carry is on screen. |
| **Lift and carry** | Carton and pallet rise 2 art px, slow (weight); dust shakes off the top edge. Then the whole load and the forklift drive left out of frame, ease in, the carton leaning back 1 deg as it starts and settling level. | Heavy: slow to start, then gone. |
| **Dust settles** (follow through) | The specks shaken loose drift down over the powering code, a little sideways, and leave by the bottom edge. | Where the carton stood leaves a trace for a moment. |

Each pose is built and checked as a still (`extras frames frozen --at`, both sizes) before timing.

## Beat table (3300 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Wash steps up (quiet) | 0 | 160 | | `faint` to `lit`. |
| Bow hops off, bands slip | 80 | 480 | | Bow on an arc, y ease in; bands ease in off their edges. |
| **Anticipation total** | 0 | 480 | 15% | At most a third. |
| Line `+94` | 480 | 900 | | Types 480 to 600; needle and drums 600 to 860. |
| Line `>200: flip 264` | 900 | 1380 | | Types to 1020; gate up 1020 to 1100; leap 1100 to 1340. |
| Line `<300: +50` | 1380 | 1760 | | Types to 1500; gate drops 1500 to 1580; nudge and snap back to 1700; greys. |
| Match | 1760 | 2000 | | Notch to `flare` and back to `bright`. |
| Forks in | 2000 | 2300 | | Mast and forks from the left, beacon blinking. |
| Lift | 2300 | 2420 | | Rise 2 art px; dust shakes loose. |
| Carry off | 2420 | 3050 | | Translate left out of frame, ease in, lean and settle. `onreveal` at 2440, so the code's 0.7 s power on runs as the carton clears. |
| **Main total** | 480 | 3050 | 78% | At least 40%; the program run alone is 1.28 s. |
| Dust settles | 3050 | 3300 | 8% | Starts drifting at 2420 as a quiet secondary; the last speck leaves the bottom at 3300, then `onopened`. Nothing on screen after. |

One thing moves at a time: the ribbon is gone before the first line types, each line's move ends
before the next types, the needle is still before the notch flares, the notch is done before the
forks arrive.

## Build

- One file, `site/src/extras/2026/11/Unwrap.svelte`, the usual props; no buttons, no new colours,
  no new dependencies, no kit changes. Hover and focus through `:global(.present:hover)` and
  `:global(.present:focus-visible)`.
- The three lines and their numbers are fixed data in the component; needle positions come from
  them, so the table above is what plays.
- Every move is a Web Animation (`element.animate`), so the calendar's faster playback rate and the
  capture freeze hook reach it; `onreveal` and `onopened` come from finish events, never
  `setTimeout`.
- The wash, notch, mirror line and beacon take their glow from `surface/glow.ts` (`warm`, `warm`,
  `violet`, `hot`), so they step and never pop or change hue.
- Sizes from the panel: one art px is `max(2, round(min(w, h) / 120))` px; the label is 84% of the
  panel's width, capped at 420 px, so the scale is about 290 px on the 358 px phone panel.
- `compact`: no tag, no typed lines (the gates and needle tell it), label kept to `314`, the
  register and the scale; everything inside `clipInsets` (`site/src/lib/unwrap/clip.ts`) while the
  carton fills the box. The forks and carry stay.
- Reduced motion: the wrapped still (no buzz, tag at rest), no hover change; `Code.svelte` opens at
  once.
- Polish: key pose stills, then
  `extras frames frozen /2026/11 --do hover:.present --do click:.present --crop .code --every 80 --for 3400`
  and one `extras frames real /2026/11 --do hover:.present --do click:.present --crop .code --reduced --seek`,
  at 1440 by 900 and 390 by 844, plus the day's panel on the year page (`compact`). Every lint
  finding gets a verdict.

## Left out on purpose

- The domino run of Elf mishaps and the coffee soaked computer: five characters in three seconds
  cannot be read on first watch; the scene and replay have room for them.
- Part 2's band folding over itself: the leap over the mirror line shows the same fold on one
  number, and the replay carries the band.
- The manual in the box: the joke needs a beat of its own after the reveal, which would push past
  3.5 s and leave something on screen over the code.

## Questions

- The reveal is a load carried off sideways, which is close to day 8's gate rolling aside on its
  rail. Keep it, or prefer the carton sliding forward to the shelf lip, tipping over it and dropping
  out of the bottom (nearer day 2's board and day 7's slabs, which tip)?
- The made up numbers end on bay 314 as a small wink at pi. Fine, or use a plain bay number?
- No kit part or tool is missing: `clipInsets`, the glow helpers and Web Animations cover it.

## The developer's answers

1. Keep the forklift carrying the carton off.
2. Keep bay 314.
