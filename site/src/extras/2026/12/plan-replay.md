# Replay plan: 2026 day 12, Unfathomable Workshop

**The picture:** the schematic on the left, the floor plan on the right. The schematic is a ledger of
room cards, one per letter. Each card holds the room's door table: four rows (from ↑ → ↓ ←) by four
columns (to). The floor plan is one room being worked on. At level 0 it is a room of stone walls and
plank floor, with a door in the middle of each side. A search floods out from one door, and the
steps to each other door drop into that room's card. From level 1 on, the plan is a square of
blocks, one per letter of the room's recursive grid. Each block is a whole room of the level below,
drawn small inside it. A search hops from door to door: it crosses a block for the cost its card
gives, or steps through a doorway to the next block for 1. Each level the camera pulls back, a block
now stands for a room five times wider (nineteen on `mine`), and the numbers in the cards grow by a
digit. At the end a walker crosses root room `T` from its left door to its right.

**Traced:** the one version, `2026/days/day12/Day12.kt` as of commit 6a0a451c, copied to
`extras/2026/day12/v1/Day12.kt`. The line numbers below are that file's. Only `part1` exists.

**Inputs:** `example-1` (`example.txt`) has 4 rooms (`T`, `t`, `9`, `2`), each 5 by 5 in both
forms. `mine` has 36 rooms, each 19 by 19. The fold runs `nextLevel` 9 times after `levelZero`. A
scratch model gives 144 door searches with 1,420 settled spots on the example, and 1,296 with
526,158 on `mine`.

| Run | Work | Steps (about) |
| --- | --- | --- |
| example-1 parse | 4 rooms | 11 |
| example-1 level 0 | 16 floods. Room `T`'s are shown tile by tile. | 80 |
| example-1 levels 1 to 9 | 144 searches. `T` from ← at level 1 is shown spot by spot (40 spots). | 450 |
| mine parse | 36 rooms | 75 |
| mine level 0 | `T`'s 4 floods, then one step for each other room | 45 |
| mine levels 1 to 9 | `T`'s 4 searches, then one step for each other room, per level | 405 |

Every run stays under 2,000 steps and 1 MB. Neither should need a `short` entry. The pace check
decides that.

## Slots and actors

| Slot | Where | Holds |
| --- | --- | --- |
| `source` | band on top, small | `input`, then `result` at the return |
| `side` | column on the left, 30% (a band on top on a phone) | `ledger` |
| `main` | the rest | `plan` |

| Actor | Kind | Born from | Enters | Leaves |
| --- | --- | --- | --- | --- |
| `input` | `TypedInput`: the schematic text | | parse | the first level 0 step |
| `ledger` | room cards. Each card shows the room's letter, its two small grids (example only) and its door table, built on the kit `Table`. On `mine` the 36 cards stand as a stack of card edges, with the current card pulled out and `T`'s card pinned on top. On a phone it shows two cards: the one being read and the one being written. | `input` | parse | never |
| `plan` | the floor plan, a `Recipe.Search` on Grid2D (PixelCanvas). Level 0: the room's tiles. Level 1 and up: blocks of sub cells with door cells at the middle of each block side. Also the walker. | `ledger` (the current card's grid lifts onto it) | level 0 | never |
| `result` | `Finish` | `ledger` (`T`'s ← → cell) | return | never |

**The plan's board** is the same Grid2D at every level. On the example it is 25 by 25 cells: 5 by
5 blocks of 5 by 5 cells. At level 1 each block draws its letter's walls and floor, so the board is
the real unfolded floor plan, and a door spot is a real door tile. At level 2 and up, each block
draws its letter's recursive grid as 5 by 5 cells, one tone per letter. That is the nesting-doll
look. A scale ruler under the board reads "1 block = 5^L tiles".

Colours, one job each:
- `line`: walls;
- `dim`: floor and unreached spots;
- one tone per letter on the example (`ice` for `T`, `violet` for `t`, `deep` for `9`, `rose` for
  `2`). `T` and `t` differ only by case, so they get clearly different tones;
- `cool` to `mid`: the flood or search spreading, by distance;
- `warm`: the spot the code holds now, and a number being carried to a card;
- `hot`: the start door of the current search;
- `spark`: the flare when a number lands in a card.

## Phase `parse` (lines 74, 76, 79, 84, 85)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 74 `.blocks()` | 1 | `input` splits at its blank lines into blocks. The gaps open like pages separating. |
| 76 `.chunked(3)` | 1 | The blocks clip together in threes: a header, a letter square and a wall square. |
| 79 `header.matchEntire(title.trim())` | 1 per room | The header shrinks to its one letter. That letter stamps the top of a new card. |
| 84 `Room(name, …)` | 1 per room | The letter square and the wall square drop into the card. Its door table is drawn empty: 16 cells of `·`. |
| 85 `.associateBy { it.name }` | 1 | The cards square up into the ledger, keyed by letter. |

Watch: `title`, `name`; `rooms` (how many) at 85.

## Phase `level 0` (lines 136, 127, 92, 93, 96)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 136 `levelZero(rooms)` | 1, held | `input` switches off. `plan` enters. Ruler: "level 0". |
| 127 `rooms.mapValues { … mundaneTable(room) }` | 1 per room | The room's wall square lifts off its card and lands on the plan as big tiles, with four doors. |
| 92 `bfs(room.door(from)) { … }` | 1 per `from` | The `from` door lights `hot`. For rooms other than `T` on the example, the whole flood spreads out in this step, ring by ring (`wave`), each tile tinted by its distance. |
| 93 `room.mundane.neighbors4(point).filter { … }` | 1 per tile (room `T`, example only) | The flood edge steps out from `point` to its floor neighbours. Walls stay dark. |
| 96 `steps[room.door(to)]?.let { … }` | 1 per `from` | Each door the flood reached prints its distance on its tile. The four numbers fly into the card's `from` row, landing ← to →. A door it never reached sends nothing, so its cell stays `·`. |

- Example: `T` from ↑ reaches ↑ 0, → 4, ↓ 6, ← 8. Room `9` has no way between its doors, so its
  card fills with 0 on the diagonal only.
- Watch: `room.name`, `from`, `point` (93), `steps[room.door(to)]` (96).
- Pace: a `round` per flood. Show `T` from ↑ in full.

## Phase `levels 1 to 9` (lines 136, 132, 119, 106, 110, 112, 121)

| Line | Step | What the developer sees |
| --- | --- | --- |
| 136 `nextLevel(rooms, acc)` | 1 per level, held | **The camera pulls back.** The plan shrinks until it fits inside one block, and the other blocks draw in around it by beam. The ruler rolls on ×5. In the ledger, the pending numbers drop into their cells. Each cell's number rolls to its new value, and that new level becomes `below`. |
| 132 `recursiveTable(room, below)` | 1 per room | The room's card pulls out. Its letter square lifts onto the plan as blocks, and each block unfolds into a small room of its own. |
| 119 `dijkstra(Spot.Door(room.outerBlock(from), from)) { … }` | 1 per `from` | The outer door on side `from` lights `hot`. Outside the detailed search, the whole search spreads out in this step (`wave`): reached door spots light up by cost, `cool` to `mid`. |
| 106 `below.getValue(room.recursive[spot.block])` | 1 per settled spot (detailed search only) | The spot turns `warm`. Its block's letter card in the ledger glows, with the `spot.side` row lit. |
| 110 `table[spot.side, to]?.let { … }` | same | From that row, the costs fly onto the plan as arcs across the block, door to door. Each arc carries a `+N` tag. |
| 112 `if (next in room.recursive) …` | same | A short hop with `+1` lights through the doorway to the facing door of the next block. At the edge of the room, nothing lights. |
| 121 `steps[Spot.Door(room.outerBlock(to), to)]?.let { … }` | 1 per `from` | Each outer door the search reached shows its cost. The costs fly to the card's `from` row as pending numbers (a small `warm` chip beside each cell's current value). They drop in at the next 136. |

- **Detailed search:** level 1, room `T`, from ← (the side the answer asks for). It settles 40
  spots and reaches → at 40. On the example its blocks are real rooms, so the arcs follow real
  corridors.
- Example highlights: `t` and `2` grow 4, 24, 124, 624, … (each level ×5 + 4). `T`'s ← to → grows
  40, 222, 1168, … to the answer. `9`'s doors never join, so its searches stop after a few spots.
- Lines 107 to 109, 111 and 113 are parts of the same statement, or the return that joins them;
  they get no step of their own. 105 is the function head.
- Watch: `room.name`, `from`; `spot`, `table[spot.side, to]`, `next` (106 to 112, `shows` only
  there); `steps[…]` (121). Long values show `compact` (`19.5M`).
- Pace: a `round` per search (119 to 121), `group` per settled spot (106 to 112). Show the
  detailed search, the first 132 of level 2 (the first nesting-doll board), and `T` at level 9.

## Phase `return` (line 137)

- `level['T']!![Direction.Left, Direction.Right]`: the board shows `T` at level 9. A walker (an
  `agent` sprite with arms full and a footstep `trail`) crosses the board from the ← door to the →
  door. It follows the path traced at `T`'s level-9 search from ← (block by block). The step
  counter on its tag rolls up as it goes.
- **Finish beat:** the walker reaches the → door. `T`'s ← → cell lifts out of the ledger into
  `result`: `part 1 = 19472200` on the example. It flares and holds, and the → door glows `warm`
  (receiving lit up).

Watch: `level['T']!![Direction.Left, Direction.Right]` (hidden on `mine`).

## On the developer's input

The rooms' letter grids and wall grids are the raw input. The tables of the last levels hold the
answer.

- **Redacted:** the input in `input`; every card's two grids; each room's letter except `T`
  (named in the code); `title` and `name` (except `T`); every value in `steps[…]`; the answer.
- **The plan on `mine`:** no walls, no letters. At level 0, room `T` shows as a bare square with
  its four doors. The flood shows only as a ring of light growing from the `from` door to each
  door it reaches, sized by its share of the room, with no tiles. From level 1 on the board is 19
  by 19 plain stone blocks (3 by 3 cells each: a centre and four doors). A search shows as heat, the
  order in which spots settle, binned in tenths. There are no numbers on the plan.
- **Table values on `mine`:** recorded only as a digit count, and shown as a redacted block with a
  digit-count ruler beside it, so the growth level by level still reads (4 digits at level 1, 15
  at level 9). `T`'s ← → cell at level 9 shows nothing at all, not even its digits. (Question 1.)
- **Coarse in the trace:** search heat as tenths per block; the walker's path as a list of blocks
  (no costs).
- **Shown exactly:** the room count (36), the grid sizes (19), the level, the ruler (19^L), and
  which doors each search reached.
- **Sampled:** the 4 floods and 4 searches of room `T` get their own steps at every level. Each
  other room gets one step at 127 or 132, and in that step its doors light, then its card row
  marks fill.
- A `// trace` flag `small` (`rooms.size <= 8`), set at parse, decides between full values and
  coarse ones.

## Kit parts

- `TypedInput`, `Finish`, `Tag` (the `+N` costs), `ActorTitle`, `WatchValue`, `Collapse`, the
  `redact` style, `shutOff`, the glow helpers, `wave`, `CameraTween` for the pull-back, `compact`,
  and `rounds` (`roundMarks`) for `round` and `group`.
- `Recipe.Search` on Grid2D and PixelCanvas for the plan: `ground` draws walls, blocks and letter
  tones; `frontier` and `visited` the flood and search; `path` and `agent` the walker. The arcs and
  hops use the painter's `line`, with `Tag` over them.
- The kit `Table` space for each card's door table.
- **Day folder:** `Ledger.svelte` (cards, the stack on `mine`, the pending chips that drop in at
  each level) and `Plan.svelte` (the Search dressing and the pull-back).
- **Trace helper:** neither the BFS distance of a tile nor the cost of a settled spot is visible
  from inside the `neighbors` lambdas. So the traced copy reruns the same `bfs` or `dijkstra` once
  in a `// trace` line before 92 and 119, and looks costs up from it. The paths come from the same
  rerun.

## Questions

1. **Digit counts on `mine`:** may the ledger show each table value's digit count on `mine`, never
   its digits? It shows the numbers growing level by level, the heart of the day. The answer cell
   stays fully hidden. The other choice is every value fully redacted, with only the ruler growing.
2. **Search heat and walker path on `mine`:** may the plan show where searches spread (heat in
   tenths over plain blocks) and the walker's block path across `T`? Neither shows a letter, a wall
   or a number. The other choice is a plan of plain blocks with only the doors lighting.
3. **Only `T` in detail on `mine`:** the other 35 rooms get one step each per level. Their searches
   are not drawn, only their doors lighting. Is that fine?
4. **The pull-back:** at each level the camera pulls back as the whole board shrinks into one block.
   This needs no new kit part (`CameraTween` and a scale on the board). I would build it in
   `Plan.svelte`. Any kit wish for it goes under `later`.

No new kit part or tool is needed to build this.

## The two sentences

The replay shows Santa's folded workshop being measured from the inside out: the doors of each small
room are joined by floods across its floor, and those door-to-door distances, written into each
room's card, let a search cross a whole room of rooms in one stride. Each level the camera pulls
back, until a walker crosses root room `T` from its front door to receiving.
It is built on `Recipe.Search` (Grid2D, frontier, path, walker) for the plan and the kit `Table`
for the cards, and its motion imitates water flooding a floor plan, a camera pulling back off a
blueprint, and numbers carried by hand from a room to its card in the ledger.

## Decisions (approved by the developer)

1. Digit counts on `mine`: yes, but room `T`'s whole level 9 row stays fully hidden (not even digit
   counts), because its other door pairs have about as many digits as the answer.
2. Search heat and the walker's block path on `mine`: yes.
3. Only `T` in detail on `mine`, the other 35 rooms one step each per level: yes.
4. The pull-back in the day folder's `Plan.svelte` with `CameraTween`, no new kit part: yes.
