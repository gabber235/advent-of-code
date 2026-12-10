# Scene plan: Peaceful Parlor

**Panel:** `{ "size": "tall", "title": "Peaceful Parlor" }`, one core of 21 by 12 cells (lands at
22 px on a desktop third and at the phone's half width, like the other tall days).

## Mechanism and twist

- **Mechanism (idle, part 1):** on a sketch of the burnt mainboard, the pencil checks blank tiles one
  at a time; where the edges, the pads and the neighbours that point in leave only one shape, that
  shape clicks in, and where two or more still fit, it gives up.
- **Twist (hover, part 2):** a current runs the traces and the last blanks are filled so that it makes
  one single closed loop; the obvious fill closes a small loop too soon and leaves half the board
  dark, so it is undone, and the other choice carries the current round every trace and back to its
  tail. The machine wakes and swirls a cone.

## The made up example

A board of 6 by 4 tiles. `#` a pad, `.` a burnt tile, the rest survived. Checked with the day's rules
(each tile joins exactly two neighbours, never an edge or a pad):

```
sketch      after part 1   one loop (part 2)
.-...7      F--..7         F----7
L7#...      L7#...         L7#F7|
F..J..      FJFJ..         FJFJ||
L-J#..      L-J#LJ         L-J#LJ
```

Part 1 forces exactly six tiles and stalls on seven. Those seven still fit two shapes or more each
(`(3,0)` is `-` or `7`, `(3,1)` is `|` or `F`, `(4,1)` fits five). Exactly one fill makes a single loop.
The fill `(3,0)=7, (3,1)=|` is locally fine but splits the board into two loops: that is the hover's
near miss.

**Drawing:** a tile is 3 cells across and 1 row down (about square at VT323's 0.4 advance): `-` is
`---`, `|` is ` | `, `F` ` .-`, `7` `-. `, `L` ` '-`, `J` `-' `, a pad `[#]`, a burnt tile ` · `. Joined
tiles read as one rounded ASCII line, and a known tile's arm that reaches into a blank shows where the
trace must go on. The sheet is a notepad page: a row of binding rings `o` on top, `:` at the sides, a
torn edge at the bottom.

## Layout (core rows)

| rows | what |
| --- | --- |
| 0 to 2 | the soft serve machine (left, 9 wide, nozzle `Y` on row 2); two Elves at the counter (right) |
| 3, 4 | the swirl and the cone under the nozzle (hover end); the counter edge under the Elves |
| 5 | the notepad's binding; the pencil's column tick `v` slides along it |
| 6 to 9 | the board, 18 cells, with `:` sides; the pencil's row tick `>` slides down the left side |
| 10 | the sheet's torn bottom edge |
| 11 | the counter's front |

Around the core the parlor goes on: a shelf of tubs above, windows at the sides with snow drifting
down (`scroll`), a checkered floor below, all `dim`.

## Idle loop (about 9200 ms)

The pencil is two ticks on the sheet's margins (a column tick on the binding, a row tick on the left
side) that slide in whole cells, eased, and a bracket `[ ]` that draws in on the tile where they meet.
They never cross the traces.

| # | tile | what happens | ends | ms |
| --- | --- | --- | --- | --- |
| 1 | `(4,1)` middle | ticks slide, bracket, three shapes flicker in turn, bracket `red` with `?` | miss | 1300 |
| 2 | `(0,0)` corner | ticks slide; edges above and left, the arms right and below pulse, `F` draws centre then arms and flares | hit | 1100 |
| 3 | `(2,0)` over the pad | the pad and top edge pulse, `-` clicks | hit | 950 |
| 4 | `(3,0)` | `-` and `7` both flicker, twice, bracket `red` | near miss | 1350 |
| 5 | `(1,2)` | the `F` left and the `7` above both point in and pulse, `J` clicks | hit | 1000 |
| 6 | cascade | `(2,2)` F, `(4,3)` L, `(5,3)` J click in fast, ticks hopping, 450 each | hits | 1350 |
| | hold | six new tiles lit, seven blanks left | | 600 |
| | tear | the page tears off bottom up (a curl row climbing, 120 a row), a fresh copy of the sketch underneath | seam | 1200 |

Before try 1 there is a 300 ms rest on the fresh sketch. `STILL` at about 7700: the hold.

## Hover loop (about 10000 ms)

Starts on the part 1 board (as day 3, the hover plays its own tale from its own start).

| ms | beat |
| --- | --- |
| 0 to 400 | a spark (a `warm` light) builds on `(1,0)`: faint, lit, bright |
| 400 to 1600 | it runs the left traces to the open end at `(3,2)`, 120 a tile |
| 1600 to 2200 | wrong turn: `|` lays into `(3,1)`, `7` into `(3,0)`, the spark climbs and turns back to its tail: a small loop closes |
| 2200 to 3200 | the small loop flares; every trace off it drops to `dim` (no current); a puff of magic smoke rises from the machine; the two wrong tiles turn `red` |
| 3200 to 3600 | the wrong tiles step out to blanks, the spark steps down and relights on `(3,2)`, the dark traces come back |
| 3600 to 3900 | `F` lays into `(3,1)` |
| 3900 to 5500 | the spark runs on round the right side, 130 a tile; each blank lays its shape just before the spark reaches it |
| 5500 to 6100 | it meets its tail; a fast lap where each tile steps up to bright in its own tone and settles |
| 6100 to 6500 | the machine shudders twice (one cell, no squash) |
| 6500 to 7300 | a swirl curls out of the nozzle into a cone, 4 frames; the Elves' faces go `^o^`, spoons up |
| 7300 to 8000 | hold (`HOVER_STILL` at 7600) |
| 8000 to 8800 | an Elf's hand carries the cone across (`carryAt`) and eats it in three bites |
| 8800 to 10000 | the page tears off as in idle; the copy underneath holds the part 1 board (seam) |

**Tones, one job each:** surviving traces `mid`; tiles worked out in part 1 `ice`; tiles laid in part 2
`violet`; blanks and scenery `dim`; pads, machine and sheet edges `line`; pencil ticks and bracket
`text`; misses and wrong tiles `red`; the spark `warm` (its tip `spark`); Elves `text`; the swirl
`orchid`. Every flare steps in the tile's own tone (`cellGlow`), never in `warm`.

## Stills

```
.-------.   /\   /\       STILL (idle, 7700): part 1 done,
|[o] ~~ |  (u_u)(u_u)     six tiles worked out, seven blanks,
'---Y---'   '|'  '|'      Elves still glum
          ===========

oooooooooooooooooooo
: .------- ·  · -. :
: '--. [#] ·  ·  · :
: .--'  .--'  ·  · :
: '-----' [#] '--' :
'~~~~~~~~~~~~~~~~~~'
=====================
```

```
.-------.   /\   /\       HOVER_STILL (7600): one loop,
|[o] ~~ |  (^o^)(^o^)     the cone full, spoons up
'---Y---'   \|/  \|/
    @     ===========
    V
oooooooooooooooooooo
: .--------------. :
: '--. [#] .--.  | :
: .--'  .--'  |  | :
: '-----' [#] '--' :
'~~~~~~~~~~~~~~~~~~'
=====================
```

## Kit

Everything comes from `#lib/scene.js`: `Canvas` (`light` for the spark, `sprite`, `set`), `cellGlow` for
the tile flares, `place`, `scroll`, `Beats`, `carryAt` for the cone, the easing curves. No new kit part
or tool.

## Questions

- **The printer is left out.** The price per tile (higher right and down) is a sum the panel cannot
  show well; the scene ends on the loop and the cone. If you want it, a printer head could sweep the
  board left to right at the idle hold, slowing toward the right, for about 1 s.
- **The pencil as margin ticks plus a bracket**, with no hand drawn, so nothing crosses the traces.
  Fine, or should a hand with a pencil show at the margin?
- **The page tear** ends both loops (a fresh copy of the sketch underneath). The hover's copy already
  holds the part 1 board, a small cheat for the seam. Fine?
- **Core 21 by 12** rather than the table's 14: the picture needs no more rows, and the panel fills
  the rest with parlor scenery.

## Developer's answers (approved 2026-12-10)

- 1. The printer stays out; the scene ends on the loop and the cone.
- 2. Pencil as margin ticks and a bracket, no hand.
- 3. The page tear as the seam, with the hover's copy holding the part 1 board, is accepted.
- 4. Core 21 by 12 is accepted.
