# Day 6 emblem plan: the lamp grid with its centre lit

## The object

The airfield's new lighting system once untangled: a three by three square of runway lamps, each
wired to its neighbours, with the centre lamp glowing gold. It is the square hidden in the knot, and
the centre lamp is the one part 1 hunts for (the code walks in from the edge lamps and the centre
is the last one reached).

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `b` | `--cool-b` | face of a lit lamp (ice, the runway light cutting the fog) |
| `m` | `--cool-mid` | shaded bottom and right of a lit lamp, and the wires |
| `d` | `--dim` | an unlit lamp, flat (no glow, so no shading) |
| `w` | `--warm-a` | face of the centre lamp, the one thing to look at |
| `o` | `--warm-b` | shaded bottom and right of the centre lamp |

Five keys. Light from the top left, as on days 1 to 5. The wires share the lit lamps' shade tone so
lamp and cable read as one wired lattice; the unlit `--dim` lamps sit clearly below the lit ice ones.

## Sketch (the still, 16 by 16)

Lamps are 4 by 4 with cut corners (so they read as lights, not tiles), wires are 2 long, which fills
the grid edge to edge: lamps on columns and rows 0 to 3, 6 to 9 and 12 to 15.

```
.bb....bb....bb.
bbbmmmbbbmmmbbbm
bbmm..bbmm..bbmm
.mm....mm....mm.
.m.....m.....m..
.m.....m.....m..
.bb....ww....bb.
bbbmmmwwwommbbbm
bbmm..wwoo..bbmm
.mm....oo....mm.
.m.....m.....m..
.m.....m.....m..
.bb....bb....bb.
bbbmmmbbbmmmbbbm
bbmm..bbmm..bbmm
.mm....mm....mm.
```

The three lamp tiles:

```
lit     centre  unlit
.bb.    .ww.    .dd.
bbbm    wwwo    dddd
bbmm    wwoo    dddd
.mm.    .oo.    .dd.
```

Silhouette at 1x: nine round dots on a square lattice, the middle one gold. It must not read as a
tic tac toe board or a tray of tiles; the cut corners and thin wires are what keep it a string of
lights. Nothing in the earlier emblems is a lattice, so it sits apart from the day 4 and 5 boxes.

## Motion

On hover the grid lights the way it is found: the wires stay, the lamps go dark, then light from the
corners in to the centre (part 2 starts at a corner, part 1 ends at the centre).

| Frame | Corners | Edge middles | Centre |
| --- | --- | --- | --- |
| 0 (the still) | lit | lit | gold |
| 1 | unlit | unlit | unlit |
| 2 | lit | unlit | unlit |
| 3 | lit | lit | unlit |

4 frames at 3 fps (a little slower than the usual 4, so the gold beat on frame 0 is seen before the
grid goes dark again). Only lamp tiles swap; the wires never change. Under reduced motion the seal
shows frame 0.

## Checks when building

Render at 1x, 2x, 36, 40 and 48 px beside the day 1 to 5 emblems with
`extras frames frozen '/kit/emblem?year=2026&day=6' --crop .emblem-2026-6 --at 0`, and the loop with
`extras frames real ... --for 2000`. Confirm at 40 px that the lamps read as dots, not a solid mesh
(if the `m` wires and shades melt together, the builder may drop the lamp shade to one pixel or the
wires to `--dim`), and that unlit `--dim` lamps stay visible against the background in frame 1.

## Developer answers (approved plan)

Loop at 3 fps. Keep the plain 3 by 3 lattice.
