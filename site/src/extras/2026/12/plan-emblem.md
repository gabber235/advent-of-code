# Day 12 emblem plan: the room that holds a room

## The object

The workshop's floor plan seen from above: a square room with one doorway in the middle of each wall,
holding a smaller room with its own four doorways, holding a smaller one still, and a line of gold
footprints walking straight through every doorway from the front door on the left to receiving,
lit warm, on the right. It is the day in one picture: rooms that unfold into rooms (the recursive
deployment), doorways that line up (the mundane rooms joining their neighbours), and one walk from
the left edge to the right edge.

Weighed and dropped:

- A 3 by 3 block of the puzzle's own 5 by 5 wall diagrams: faithful, but 15 by 15 pixels of maze
  at 40 px is noise, and it shows the tiles, not the nesting.
- A crate in the traveller's arms, or the train at the platform: the end of the year's story, but
  not this day's puzzle, and the crate is another box beside days 4, 5 and 10.
- The ring of doorway notches is a new outline for the year: a square broken into four corner
  brackets, unlike the earlier solid boxes.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `b` | `--cool-b` | the outer room's walls, the nearest and brightest: the fixed frame of the seal |
| `m` | `--cool-mid` | the next room in, one step deeper |
| `v` | `--violet-a` | the deepest room, where space folds (violet is the palette's magic and portals) |
| `o` | `--warm-b` | the footprints, the walk |
| `w` | `--warm-a` | receiving: the lit doorway on the right where the walk ends |

Five keys. Cool fading to violet is the depth (brighter is nearer, which also does the lighting job);
warm is the traveller and the goal, so the walk never mixes with the walls.

## Sketch (the still, frame 0)

```
bbbbbbb..bbbbbbb
b..............b
b..............b
b..mmmm..mmmm..b
b..m........m..b
b..m........m..b
b..m..v..v..m..b
o.o.o.o.o.o.o.ww
.o.o.o.o.o.o.oww
b..m..v..v..m..b
b..m........m..b
b..m........m..b
b..mmmm..mmmm..b
b..............b
b..............b
bbbbbbb..bbbbbbb
```

- Every room has its doorways on rows 7 and 8 and columns 7 and 8, so they line up like the
  puzzle's rooms do.
- The footprints step left foot, right foot (rows 7 and 8 in turn) through the doorways; the last
  two columns are the gold doorway of receiving.
- The deepest room is only its four corners at this size: a small violet promise of more rooms.
- Silhouette at 1x: a square of four corner brackets with a smaller one inside and a dotted line
  through the middle.

## Motion

On hover the plan zooms in for ever: the inner rooms grow by one pixel each side per frame, the
largest merges into the fixed outer wall, and a new room is born at the centre. The rings are three
pixels apart, so three frames make a seamless loop. The outer wall and the footprints stay still
(the walker is a line across the whole plan, as in the story's pull back).

A ring's colour is set by its depth, not carried with it: offsets 2 and 3 in `m`, 4 to 7 in `v`.

| Frame | Inner rooms (offset from the edge, colour) |
| --- | --- |
| 0 (the still) | 3 `m`, 6 `v` |
| 1 | 2 `m`, 5 `v` |
| 2 | 4 `v` (the new room at offset 7 is all doorway, so not yet drawn) |

Frame 1:

```
bbbbbbb..bbbbbbb
b..............b
b.mmmmm..mmmmm.b
b.m..........m.b
b.m..........m.b
b.m..vv..vv..m.b
b.m..v....v..m.b
o.o.o.o.o.o.o.ww
.o.o.o.o.o.o.oww
b.m..v....v..m.b
b.m..vv..vv..m.b
b.m..........m.b
b.m..........m.b
b.mmmmm..mmmmm.b
b..............b
bbbbbbb..bbbbbbb
```

Frame 2:

```
bbbbbbb..bbbbbbb
b..............b
b..............b
b..............b
b...vvv..vvv...b
b...v......v...b
b...v......v...b
o.o.o.o.o.o.o.ww
.o.o.o.o.o.o.oww
b...v......v...b
b...v......v...b
b...vvv..vvv...b
b..............b
b..............b
b..............b
bbbbbbb..bbbbbbb
```

3 frames at 3 fps, as days 6 and 8 to 11. Every step is one pixel outward, the seam included (offset
4 becomes 3, and the new offset 6 room appears), so there is no restart jump. Under reduced motion
the seal shows frame 0.

## Checks when building

Render with `extras frames frozen '/kit/emblem?year=2026&day=12' --crop .emblem-2026-12 --at 0` and
the loop with `extras frames real '/kit/emblem?year=2026&day=12' --crop .emblem-2026-12 --for 2000`.
At 40 px confirm the doorways read as gaps (not a broken frame), that the footprints read as one walk
and not as noise over the walls, and that the seal stands apart from days 4, 5 and 10. If the
zigzag is too busy at 40 px, the builder may thin it to every other footprint (keeping the gold
doorway).

## Questions

1. The emblem shows the nesting as concentric rooms, not the puzzle's literal 5 by 5 maze tiles, so
   it reads at 40 px. If the developer wants the actual tile look, the fallback is one 5 by 5 room
   drawn at 3 pixels a cell (`##.## / ##..# / ..#.. / #...# / ##.##`) with the gold walk through it
   and no loop. I recommend the nested rooms.

No kit part or tool is missing; `emblem.json` and `/kit/emblem` cover it as they are.

## Decisions (approved by the developer)

1. Nested concentric rooms, as sketched.
