# Scene plan: Icy Expanse

**Panel:** `{ "size": "tall", "title": "Icy Expanse" }`, one core of 21 by 9 cells.

## Mechanism and twist

- **Mechanism (idle, part 1):** you key commands into a radio on the shore, and under the clear ice
  one robot at a time finds the nearest shelter (a ripple of light spreads through its corridor,
  dying in dead ends) and rolls there on the shortest path while the others wait.
- **Twist (hover, part 2):** the radio switches to broadcast and every command moves every robot at
  once: some roll, some bump a crystal wall and stand still, and a robot already safe rolls straight
  back out of its shelter, so one shared string has to land all three at the same moment.

## The made up example

One region of 10 by 5 tiles (`#` crystal, `.` ice floor, `S` shelter, `A` `B` `C` robots), three
pockets walled off from each other, so robots never meet:

```
x 0123456789
  ##########   y0
  #A##.B####   y1
  #S###.#S.#   y2
  #.##S.#.C#   y3
  ##########   y4
```

Checked by hand (and with a throwaway search, not committed) against the day's rules:

- **Part 1**, each robot's shortest way: A `D` (1); C `L U` (2, its ripple dies in the dead end at
  (8,2)); B `D D L` (3, its ripple dies in the dead end at (4,1)). Tape: `D LU DDL`, 6 commands.
- **Part 2**, the shortest broadcast is `DDLU` (4):

| command | A | B | C |
| --- | --- | --- | --- |
| `D` | rolls into its shelter (lights) | rolls | bumps the floor |
| `D` | rolls back out (light dies, A turns `red`) | rolls | bumps the floor |
| `L` | bumps the wall | rolls into its shelter (lights) | rolls |
| `U` | rolls back in (lights) | bumps the ceiling, stays in | rolls into its shelter: all three lit |

## Layout (core rows)

A tile is 2 columns by 1 row (square on screen), so the region is 20 columns; column 20 is spare.

| rows | what |
| --- | --- |
| 0 to 2 | the shore: you (`o`, `/|\`), the radio with its antenna and display, the command tape typed out to its right |
| 3 | the ice surface (`~`), where commands run as cracks of light |
| 4 to 8 | the region under the ice: crystals `/\`, floor blank with a faint `.`, shelters `{}`, robots `[]` |

Around the core: more lake. To the sides the crystal field goes on with dim empty mazes (the other
regions, no robots), the ice row and the snowy shore run on, sparse snow drifts in the pale sky
(`scroll`), and below the core more crystal.

**Tones, one job each:** crystals `violet` (scenery crystals faint); ice row `ice`; command cracks
`ice` lights; robots `text`, a robot that left its shelter `red` until it is back; shelters `dim`
when empty, `warm` light when a robot sits in them; the search ripple `cool`, the traced path `mid`;
a dead end's `x` `red`; the tape `cool`; you and the radio `text`, the antenna tip `violet` in
broadcast mode.

## Idle loop (about 9050 ms): one robot at a time

A command is 550 ms: the key types its letter on the tape (100), a crack of light runs along the ice
row from the radio to above that robot only (150), the robot rolls one tile (300; a sideways roll
passes through the in-between column).

| ms | beat | ends |
| --- | --- | --- |
| 0 to 300 | rest: robots on their starts, tape empty | |
| 300 to 1600 | A: ripple 1 ring (200), shelter glints (250), `D`, A sinks in, the shelter lights (300) | hit at once |
| 1600 to 3650 | C: ripple 2 rings (400), the dead end at (8,2) shows a red `x`; glint, path traces back, `L U`, sinks in | one near miss, then hit |
| 3650 to 6450 | B: ripple 3 rings (600), dead end at (4,1) red `x`; glint, path, `D D L`, sinks in | one near miss, then hit |
| 6450 to 7650 | harvest: the three shelters flare, the crystals light left to right | |
| 7650 to 8250 | held (`STILL` 7900) | |
| 8250 to 9050 | time stutters: the crystals shimmer, the tape erases right to left, the robots run their paths backwards to their starts | seam |

## Hover loop (about 8000 ms): one broadcast for all

A broadcast is 1200 ms: the letter types on the tape (150), rings leave the antenna and a crack runs
the whole ice row (300), every robot lurches at once (300; a robot that bumps jolts and the crystal it
hit flares one step for 400), then a hold to read it (450).

| ms | beat |
| --- | --- |
| 0 to 500 | the radio's switch flips to broadcast, the antenna tip lights `violet` |
| 500 to 1700 | `D`: A into its shelter (lights), B rolls, C bumps |
| 1700 to 2900 | `D`: A rolls back out, its shelter goes dark and A turns `red`; B rolls, C bumps |
| 2900 to 4100 | `L`: A bumps, B into its shelter (lights), C rolls |
| 4100 to 5300 | `U`: A back in, B bumps the ceiling and stays (its light flares one step), C in: all lit |
| 5300 to 6800 | harvest, as idle |
| 6800 to 7200 | held (`HOVER_STILL` 7000) |
| 7200 to 8000 | time stutters back to the start, tape clears, the switch flips back |

The tape ends at `DDLU`, two commands shorter than idle's `D LU DDL`.

## Stills

```
   *                       STILL (idle 7900): all three in their
 o |                       shelters, lit; crystals glowing;
/|[L] D LU DDL             tape full
~~~~~~~~~~~~~~~~~~~~~
/\/\/\/\/\/\/\/\/\/\
/\  /\/\    /\/\/\/\
/\{}/\/\/\  /\{}  /\
/\  /\/\{}  /\    /\
/\/\/\/\/\/\/\/\/\/\
```

```
   *                       HOVER_STILL (7000): the same, after
 o |                       one broadcast string; the tape reads
/|[U] DDLU                 DDLU and the antenna tip is violet
~~~~~~~~~~~~~~~~~~~~~
(region as above)
```

Start of both loops (rows 5 to 7): `/\[]/\/\  []/\/\/\/\`, `/\{}/\/\/\  /\{}  /\`,
`/\  /\/\{}  /\  []/\`.

## Kit

Everything comes from `#lib/scene.js`: `Canvas` (`light` for shelters, ripple and cracks, `sprite`,
`set`), `cellGlow` steps, `place`, `scroll`, `Beats`, the easing curves. Lights inside the region
glow by their step alone, without halo rings, so no ring glyph lands on a crystal. No new kit part
or tool.

## Questions

- **Core 21 by 9 in a tall panel.** At 2 columns a tile the region is only 5 rows high, so the core
  is shorter than tall's 14 and the rest is lake scenery. A bigger tile (4 by 2) would need 40
  columns, a splash. I would stay tall at 21 by 9; fine?
- **Time stutter as the rewind.** Both loops end with the crystals shimmering and the robots running
  backwards to their starts, as if time skipped. It is the story's time crystals, not a CRT reel;
  fine, or would you rather the robots climb out and roll home forwards?
- **The tapes** show the made up example's command counts (6 in idle, 4 in hover). They are not the
  puzzle's answers, but say if you would rather the tape show only letters without the gaps that
  group them per robot.

## Developer's answers (approved 2026-12-10)

- 1. The tall panel with 2 by 1 tiles and lake scenery is fine.
- 2. The time stutter rewind as the loop seam is fine.
- 3. The tape groups commands per robot with gaps (`D LU DDL`).
