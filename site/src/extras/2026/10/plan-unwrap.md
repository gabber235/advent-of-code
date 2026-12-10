# Unwrap plan: 2026 day 10, Icy Expanse

## The moment

**On the frozen lake the code lies under a sheet of ice with a little crystal maze showing through
it, tied with a gold ribbon. The radio on the shore crackles and sends three broadcasts. At each one
all three robots in the maze lurch the same way: some glide a tile, one bumps a crystal and stays
put. After the third, every robot sits in a shelter, all the shelter lamps light together, the
crystals glow, and cracks of light run out along the ribbon's old lines. The ice breaks into four
floes that drift apart and sink, and the code powers on in the water below.**

Physical motion: a radio wave going out, small machines all stepping one tile at once (a hard bump
for the one that hits a wall), lamps stepping up, a crack drawing across ice, then heavy floes
sliding apart and dropping.

## What is on screen (wrapped)

- **The ice sheet** fills the panel: dark clear ice (`--bg` toward `--deep`) with a few faint
  `--line` frost streaks, in whole art pixels, `crispEdges`. It is dark enough for the replay's line
  glow to show through.
- **The maze** under the ice, a fixed 9 by 6 tile picture (never the input):

  ```
  #########
  #..A#B.##
  #.S#..S.#
  ##.C#.#.#
  #..S..#.#
  #########
  ```

  `#` time crystals (`--violet-a` facets with `--violet-b` edges, idling at `faint`), `.` lakebed
  (`--line` grid), `S` shelter hatches (`--dim` ring, lamp emitter `warm`, idle `off`), `A B C`
  robots (small `--cool-b` boxes with a dark eye slit and two treads).
- **The radio** on a snowbank at the lower left, below the maze: a box with a tiny display and an
  antenna; the display idles blank.
- **The ribbon**: one horizontal and one vertical gold band (`--warm-a`, one art px of `--warm-b`
  on one side) lying on tile seams (between rows 2 and 3, between columns 4 and 5), with a bow
  (`--warm-b` folds) where they cross. The tag hangs from the bow: `unwrap the code` (`gt-warm`,
  `--pixel`) and a dim `spoilers inside`. No tag when `compact`.

Tile size is `min(w / 11, h / 8)` rounded down to whole art pixels, clamped 18 to 40 px: 32 px on
the 358 by 340 phone panel (maze 288 by 192), 40 px on desktop. The maze sits centred in the top
two thirds; the radio takes the corner below it.

### The broadcasts (checked by hand on the grid above)

| Command | A | B | C |
| --- | --- | --- | --- |
| ← | glides to (2,1) | bumps the crystal at (4,1) | glides to (2,3) |
| ↓ | glides into shelter (2,2), lamp `lit` | glides to (5,2) | glides to (2,4) |
| → | bumps the crystal at (3,2), stays sheltered | glides into shelter (6,2) | glides into shelter (3,4) |

Every command but ↓ has one robot bumping, and on the last one the wall is what keeps A home: the
story's "the wall does the sorting". No two robots share a tile at any step.

## Key poses (rough sketch)

`#` crystal, `S` shelter, `A B C` robots, `@` robot home with its lamp lit, `+` ribbon crossing
with the bow, `[]` radio, `)` wave. The ribbon's bands run along the seams through `+`.

```
Wrapped        Ribbon off     After ← (main)  All lit (peak)  Floes part (open)
#########      #########      #########       #########       ###       ##
#..A#B.##      #..A#B.##      #.A.#B.##       #...#..##       #..       ##
#.S#+.S.#      #.S#..S.#      #.S#..S.#       #.@#..@.#
##.C#.#.#      ##.C#.#.#      ##C.#.#.#       ##..#.#.#           code
#..S..#.#      #..S..#.#      #..S..#.#       #..@..#.#       #..       .#
#########      #########      #########       #########       ###       ##
[]   tag       [] bow drops   [<) ) )         cracks of light floes sink out
```

| Pose | What the viewer sees | Force and depth cue |
| --- | --- | --- |
| **Wrapped** (idle) | One crystal at a time glints (a 2 art px `--spark` fleck that steps on and off), walking round the maze, 3.2 s loop; the tag sways 1 art px. | Still, cold. |
| **Hover / focus** | The radio's display flickers once and one faint ring leaves the antenna (200 ms). | "Press here to send." |
| **Ribbon off** (anticipation) | The radio clicks on (display `faint` to `lit`); the bow hops off (squashes on take off, it is soft) and falls out of the bottom; the two bands slip off their edges, the horizontal one left, the vertical one down. | The present opens before the machines move. |
| **Broadcasts** | For each command: the arrow steps onto the radio display, three stepped arc rings leave the antenna toward the maze, then all robots act at once. A glide is one tile, slow in and slow out; a bump is a 3 art px nudge into the crystal and a snap back (hard, no squash), and the struck crystal flickers `faint`, `lit`, `faint`. A robot entering a shelter steps its lamp `off`, `faint`, `lit`. | The radio is the cause; robots move together, never on their own. |
| **All lit** (peak) | All three lamps step `lit`, `bright`, `flare`, back to `bright` together; every crystal steps `faint` to `lit` (the harvest starts). | The moment the puzzle asks for. |
| **Floes part** (open) | Cracks of light (emitter `cool`) draw outward from the bow's old spot along the ribbon's seams, cell by cell, to the four edges. The ice splits into four floes that drift outward on the diagonal, slow at first, and step down in brightness as they sink, until each leaves the frame, carrying its part of the maze and (lower left) the radio. A few ice chips kick up at the cracks and fall. | Weight: heavy floes start slowly and speed up. |

Each pose is built and recorded as a still (`extras frames frozen --at`, both sizes) before timing.

## Beat table (3300 ms)

| Beat | Start ms | End ms | Share | What moves |
| --- | --- | --- | --- | --- |
| Radio clicks on (quiet) | 0 | 160 | | Display `off` to `lit` by steps. |
| Bow hops off, bands slip away | 80 | 540 | | Bow on an arc, y ease in; bands ease in off their edges. |
| **Anticipation total** | 0 | 540 | 16% | At most a third. |
| Broadcast ← | 540 | 960 | | Arrow and rings 540 to 680; robots act 680 to 920; settle to 960. |
| Broadcast ↓ | 960 | 1380 | | Same rhythm; A's lamp steps up as it sinks into the hatch. |
| Broadcast → | 1380 | 1800 | | Same rhythm; A bumps, B and C go home, their lamps step up. |
| All lit | 1800 | 2080 | | Lamps to `flare` and back to `bright`; crystals to `lit`. |
| Cracks draw | 2080 | 2400 | | `steps()` along the seams, centre outward. `onreveal` at 2300, as the cracks reach the edges, so `Code.svelte`'s 0.7 s power on shows through them. |
| **Main total** | 540 | 2400 | 56% | At least 40%, broadcasts alone 1.26 s. |
| Floes part and sink | 2400 | 3100 | 21% | Translate outward, ease in, brightness stepping down; all four leave the frame by 3100. |
| Chips fall (quiet) | 2450 | 3300 | | Secondary; the last chip leaves the bottom at 3300. `onopened` then; nothing on screen after. |
| **Follow through total** | 2400 | 3300 | 27% | One floe beat counted as main would also do; kept here to stay honest. |

The follow through runs 2 points over the quarter budget; the build trims the floe beat to 650 ms
(ending 3050, chips 3250) if the frames show it reads, which brings it to 25%.

One thing moves at a time: the ribbon is gone before the first broadcast, the robots are still
before the lamps flare, the lamps are done before the cracks start. Everything leaves the frame
before `onopened`, so nothing pops when `Code.svelte` removes the component.

## Build

- One file, `site/src/extras/2026/10/Unwrap.svelte`, the usual props; no buttons, no new colours, no
  new dependencies, no kit changes. Hover and focus through `:global(.present:hover)` and
  `:global(.present:focus-visible)`.
- The maze, the three robots and the three commands are fixed data in the component; the robot
  moves are computed from them with the bump rule, so the table above is what plays.
- Every move is a Web Animation (`element.animate`), so the year page's faster playback rate and the
  capture freeze hook reach it. `onreveal` and `onopened` come from finish events, never
  `setTimeout`.
- Lamps, crystals and cracks take their glow from the kit's helpers (`surface/glow.ts`: `warm`
  lamps, `violet` crystals, `cool` cracks), so they step and never pop or change hue.
- `compact`: no tag, no hover ring; the tile size comes from the box, the maze and radio keep inside
  `clipInsets` (`site/src/lib/unwrap/clip.ts`) while the ice fills it. All three broadcasts stay
  (they are the story), at the calendar's faster rate.
- Reduced motion: the wrapped still (no glint, tag at rest), no hover change; `Code.svelte` opens at
  once.
- Polish: key pose stills first, then
  `extras frames frozen /2026/10 --do hover:.present --do click:.present --crop .code --every 80 --for 3400`
  and one `extras frames real /2026/10 --do hover:.present --do click:.present --crop .code --reduced --seek --video`,
  at 1440 by 900 and 390 by 844, plus the day's panel on the year page (`compact`). Every lint
  finding gets a verdict.

## Left out on purpose

- Part 1's one robot at a time steering: three broadcasts tell the day's twist faster than any solo
  route, and the replay carries part 1.
- A sheltered robot wandering back out and being steered home again: it needs at least two more
  commands, which pushes past 3.5 s and is hard to follow on a first watch. The bump that keeps A
  home shows the same rule from the other side.
- The train and the Elves: the panel is the ice; the scene and replay can show the shore.

## Questions

- The reveal (floes parting outward and sinking) is close in spirit to day 7's ash slabs falling
  inward. Keep it, or prefer the ice going clear cell by cell from the lit shelters outward (a
  thaw spreading like a beam drawing rows), which nothing earlier this year does?
- No kit part or tool is missing: `clipInsets`, the glow helpers and Web Animations cover it.

## Developer's answers (approved 2026-12-10)

- 1. Switch the reveal: instead of floes parting and sinking, the ice goes clear cell by cell, spreading outward from the lit shelters, while the code powers on behind it. This replaces the floes beat and its chips.
- 2. Keep the follow through within the quarter budget; trim as needed.
