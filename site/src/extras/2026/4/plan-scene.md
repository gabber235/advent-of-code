# Scene plan: 2026 day 4, Perilous Pier

## Panel

`{ "size": "tall", "title": "Perilous Pier" }`. Core 21 by 13 cells, the same box as day 3, so it
should land near 22 px on a desktop and 16 px on a phone (to be measured).

## Mechanism and twist

- **Mechanism:** a printer hung from a gantry learns a pattern a few slots wide, rides along a scoured
  barcode one chunk at a time, copies each readable stripe into an empty slot or checks it against a
  filled one, and on a clash clears its slots and grows one slot wider; when it reaches the end
  clean, it prints the gaps and `+k` floats up.
- **Twist (hover):** the three strips are really one barcode. Their copies rise and join into one
  ribbon, and the same search needs a pattern of 4, longer than any single strip needed, with the
  2 slot try failing only on the ribbon's very last stripe.

## The made up example

Each stripe is one cell: its colour's letter in its Aurora tone, with a bar `|` in the same tone above
it. `?` is a scoured stripe (`dim`, bar `:`). Only four colours, the ones whose tones read apart:

| colour | tone |
| --- | --- |
| `r` red | `red` |
| `y` yellow | `warm` |
| `g` green | `cool` (unused here, kept for scenery) |
| `b` blue | `ice` |

Three containers on the quay, each wearing a strip:

```
A  ? ? y b     B  y ? y     C  b y r
```

Checked by hand (a slot is `_` until it learns):

| strip | k | goes | ends |
| --- | --- | --- | --- |
| A | 1 | `?` `?` skip, `y` learns, `b` clashes with `y` | miss on stripe 4 |
| A | 2 | chunk `??` skips, chunk `yb` learns both | holds `[yb]`, prints `ybyb`, `+2` |
| B | 1 | `y` learns, `?` skips, `y` matches | holds `[y]`, prints `yyy`, `+1` |
| C | 1 | `b` learns, `y` clashes | miss on stripe 2 |
| C | 2 | `b` `y` learn, `r` clashes with `b` | miss on stripe 3 |
| C | 3 | `b` `y` `r` learn | holds `[byr]`, `+3` |

Hover ribbon, A then B then C: `? ? y b y ? y b y r` (10 stripes).

| k | ends |
| --- | --- |
| 1 | `y` learns, stripe 4 `b` clashes |
| 2 | slots `[yb]` match through 9 stripes; stripe 10 `r` clashes with `b`: the near miss, held longest |
| 3 | stripe 7 `y` clashes with `b` |
| 4 | holds `[yryb]`, prints `yrybyrybyr`, `+4` |

## Loops

**Idle, about 9.9 s.** The printer starts parked at A's left with one slot.

| beat | ms |
| --- | --- |
| printer glides to the next chunk (trolley on the beam, ease out) | 220 |
| a stripe checks: learn (a copy of the letter rises into its slot), match (both flash `warm`), skip (`?` stays dim) | 150 each |
| clash: read by shape, no colour change (stripe and slot keep their own tones, since `r` is a red stripe too); an `x` in `text` lands under the stripe and the printer shudders one cell left and back, as the replay's jam does | 400 |
| grow: slot letters drop out, brackets push out one cell | 250 |
| hold: slots flash `hot`, printer sweeps back and drops ink into each `?` | 250 + 120 per gap |
| `+k` floats up two rows and fades; it rides over the next glide, so only the last one (C) takes its own time | 600 |
| end: a gust of spray (`'` `,` drifting right) crosses the strips; the printed gaps flicker back to `?` | 500 |
| rest before the loop restarts | 300 |

Order and sums: A k1 miss (1980), A k2 holds (1530), B holds (1480), C k1 miss (1240), C k2 miss
(1390), C k3 holds with `+3` (1520), gust and rest (800). Total 9940.

**Hover, about 10 s, loops.**

| beat | ms |
| --- | --- |
| copies of the three strips lift off (A, B, C, 90 ms apart) to the lane above the roofs; the strips stay scoured below | 500 |
| they slide end to end into one ribbon; the two break marks (`¦`) between them drop away | 700 |
| k1, k2, k3 as in the table (stripes 110 to 130 ms; each clash the same `x` and shudder; the k2 clash on stripe 10 held 700) | about 6000 |
| k4 runs clean, prints three gaps, `+4` | about 2300 |
| the printed ribbon reels off to the right, out of the panel; lane empty again, matching the start | 500 |

## Still frames

`STILL`: idle just after C holds, all three printed, `+3` mid rise. `HOVER_STILL`: k4 held, the ribbon
printed, printer over the last chunk.

Rough sketch of `STILL` (bars above letters are each stripe's colour):

```
=====================   gantry beam
               _|_       trolley
              [byr]      printer, 3 slots
                +3       lane (empty in idle)
.----.  .---.  .---.
[||||]  [|||]  [|||]
[ybyb]  [yyy]  [byr]
[::::]  [:::]  [:::]
'----'  '---'  '---'
=====================   quay
 ~  ~~    ~   ~~   ~
   ~    ~~   ~    ~~    water, drifting
```

Around the core the yard goes on: more containers in `line` tone, the gantry beam, the quay and the
water, so any panel shape fills. Nothing comes from a puzzle input.
