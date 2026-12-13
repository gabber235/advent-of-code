package day12

import aoc.*

// The replay's view of the fold (docs/extras/roles/replay.md). On an example (8 rooms or fewer) every // trace
// value is exact. On the developer's input the rooms' grids, their letters (all but `T`, named in the code) // trace
// and the door tables are the input or lead to the answer: the trace keeps sizes, which doors join, each // trace
// table value's digit count, and where searches spread as tenths. `T`'s last row keeps nothing at all. // trace
private var small = true // trace
private var first = ' ' // trace
private var depth = 0 // trace
private var detail = false // trace
private var flood: Map<Point, Int> = emptyMap() // trace
private var costs: Map<Spot.Door, Long> = emptyMap() // trace
private var walk: List<List<Any>> = emptyList() // trace
private val rowsAcc = mutableListOf<List<Any?>>() // trace
private fun xy(p: Point) = listOf(p.x, p.y) // trace
private fun shown(v: Long?): Any? = if (v == null) null else if (small) v else v.toString().length // trace
private fun named(name: Char): Any? = if (small || name == 'T') name.toString() else null // trace
private fun spotOf(s: Spot.Door) = listOf(s.block.x, s.block.y, s.side.ordinal) // trace
private fun tenths(v: Long, most: Long) = if (most <= 0L) 0L else Math.round(10.0 * v / most) // trace
private fun floor(room: Room, p: Point) = room.mundane.neighbors4(p).filter { room.mundane[it] == Tile.Floor } // trace
// Level 0, before a room's flood from `from`: `levelZero` opens (its body, 127, as 136 opens every later level), the room opens, and the detailed flood reruns to know each tile's distance. // trace
private fun opened(room: Room, from: Direction) { // trace
    if (from == Direction.Up) { // trace
        if (room.name == first) trace(line = 127) { mapOf("level" to depth) } // trace
        rowsAcc.clear() // trace
        if (small || room.name == 'T') trace(line = 127) { mapOf("room.name" to named(room.name)) } // trace
    } // trace
    detail = small && room.name == 'T' // trace
    if (!detail) return // trace
    flood = bfs(room.door(from)) { floor(room, it) } // trace
    trace(line = 92) { mapOf("from" to from.name, "door" to xy(room.door(from)), "detail" to true) } // trace
} // trace
// Level 0, after the flood: the whole flood at once (example rooms but `T`), or its reach in tenths (`T` on the developer's input), then the row. // trace
private fun flooded(room: Room, from: Direction, steps: Map<Point, Int>) { // trace
    val row = Direction.entries.map { to -> steps[room.door(to)]?.toLong() } // trace
    val most = (steps.values.maxOrNull() ?: 0).toLong() // trace
    val full = small || room.name == 'T' // trace
    if (small && !detail) trace(line = 92) { mapOf("from" to from.name, "door" to xy(room.door(from)), "flood" to steps.entries.map { (p, d) -> listOf(p.x, p.y, d) }) } // trace
    if (!small && room.name == 'T') trace(line = 92) { mapOf("from" to from.name, "reach" to row.map { it?.let { d -> tenths(d, most) } }) } // trace
    if (full) trace(line = 96) { mapOf("from" to from.name, "row" to row.map(::shown), "steps[room.door(to)]" to row.takeIf { small }) } // trace
    rowsAcc += row.map(::shown) // trace
    if (!full && from == Direction.Left) trace(line = 127) { mapOf("room.name" to null, "table" to rowsAcc.toList()) } // trace
    detail = false // trace
} // trace
// A level from 1 on, before a room's search from `from`: the level and the room open, and the detailed search reruns to know each spot's cost. // trace
private fun searching(room: Room, from: Direction, next: (Spot.Door) -> List<Pair<Spot.Door, Long>>) { // trace
    if (from == Direction.Up) { // trace
        if (room.name == first) { // trace
            depth++ // trace
            trace(line = 136) { mapOf("level" to depth) } // trace
        } // trace
        rowsAcc.clear() // trace
        if (small || room.name == 'T') trace(line = 132) { mapOf("room.name" to named(room.name)) } // trace
    } // trace
    val start = Spot.Door(room.outerBlock(from), from) // trace
    if (depth == 9 && room.name == 'T' && from == Direction.Left) { // trace
        walk = route(start, Spot.Door(room.outerBlock(Direction.Right), Direction.Right), next).map { (s, c) -> if (small) spotOf(s) + c else spotOf(s) } // trace
    } // trace
    if (!(small && depth == 1 && room.name == 'T' && from == Direction.Left)) return // trace
    costs = dijkstra(start) { next(it) } // trace
    detail = true // trace
    trace(line = 119) { mapOf("from" to from.name, "start" to spotOf(start), "detail" to true) } // trace
} // trace
// After the search: every spot reached with its cost as a percent of the farthest (examples), or each block's heat in tenths (`T` on the developer's input), then the row. // trace
private fun searched(room: Room, from: Direction, steps: Map<Spot.Door, Long>) { // trace
    val row = Direction.entries.map { to -> steps[Spot.Door(room.outerBlock(to), to)] } // trace
    val most = steps.values.maxOrNull() ?: 0L // trace
    val full = small || room.name == 'T' // trace
    val start = spotOf(Spot.Door(room.outerBlock(from), from)) // trace
    if (small && !detail) trace(line = 119) { mapOf("from" to from.name, "start" to start, "spots" to steps.entries.flatMap { (s, c) -> spotOf(s) + Math.round(100.0 * c / maxOf(1L, most)) }) } // trace
    if (!small && room.name == 'T') trace(line = 119) { mapOf("from" to from.name, "start" to start, "heat" to heat(room, steps, most)) } // trace
    val hide = !small && depth == 9 && room.name == 'T' // trace
    if (full) trace(line = 121) { mapOf("from" to from.name, "row" to (if (hide) null else row.map(::shown)), "steps[Spot.Door(room.outerBlock(to), to)]" to row.takeIf { small }) } // trace
    rowsAcc += row.map(::shown) // trace
    if (!full && from == Direction.Left) trace(line = 132) { mapOf("room.name" to null, "table" to rowsAcc.toList()) } // trace
    detail = false // trace
} // trace
// Each block's heat: the cheapest of its door spots as tenths of the farthest, or null where the search never came. // trace
private fun heat(room: Room, steps: Map<Spot.Door, Long>, most: Long): List<Long?> = // trace
    room.recursive.points.map { b -> Direction.entries.mapNotNull { steps[Spot.Door(b, it)] }.minOrNull()?.let { tenths(it, most) } }.toList() // trace
// The walker's way across `T` at the last level: a cheapest route of door spots, by the same costs as the search. // trace
private fun route(start: Spot.Door, goal: Spot.Door, next: (Spot.Door) -> List<Pair<Spot.Door, Long>>): List<Pair<Spot.Door, Long>> { // trace
    val best = hashMapOf(start to 0L) // trace
    val prev = hashMapOf<Spot.Door, Spot.Door>() // trace
    val done = hashSetOf<Spot.Door>() // trace
    val queue = java.util.PriorityQueue<Pair<Spot.Door, Long>>(compareBy { it.second }).apply { add(start to 0L) } // trace
    while (queue.isNotEmpty()) { // trace
        val (cur, cost) = queue.poll() // trace
        if (!done.add(cur)) continue // trace
        if (cur == goal) break // trace
        for ((n, w) in next(cur)) { // trace
            if (cost + w < (best[n] ?: Long.MAX_VALUE)) { // trace
                best[n] = cost + w // trace
                prev[n] = cur // trace
                queue.add(n to cost + w) // trace
            } // trace
        } // trace
    } // trace
    return generateSequence(goal) { prev[it] }.toList().reversed().map { it to best.getValue(it) } // trace
} // trace
private enum class Tile {
    Wall,
    Floor,
    ;

    companion object {
        fun of(char: Char) =
            when (char) {
                '#' -> Wall
                '.' -> Floor
                else -> error("Not a tile: '$char'")
            }
    }
}

private data class Room(
    val name: Char,
    val recursive: DenseGrid<Char>,
    val mundane: DenseGrid<Tile>,
) {
    fun door(side: Direction): Point = middleOfSide(mundane.width, side)

    fun outerBlock(side: Direction): Point = middleOfSide(recursive.width, side)
}

private fun middleOfSide(
    size: Int,
    side: Direction,
): Point {
    val last = size - 1
    val middle = size / 2
    return when (side) {
        Direction.Up -> Point(middle, 0)
        Direction.Right -> Point(last, middle)
        Direction.Down -> Point(middle, last)
        Direction.Left -> Point(0, middle)
    }
}

private class DoorTable(
    private val steps: Map<Pair<Direction, Direction>, Long>,
) {
    operator fun get(
        from: Direction,
        to: Direction,
    ): Long? = steps[from to to]

    override fun toString() =
        Direction.entries.joinToString("\n") { from ->
            Direction.entries.joinToString(" ") { to -> (this[from, to]?.toString() ?: "-").padStart(4) }
        }
}

private typealias Level = Map<Char, DoorTable>

private sealed interface Spot {
    data class Door(
        val block: Point,
        val side: Direction,
    ) : Spot

    data object Outside : Spot
}

private val header = Regex("""Room "(.)":""")

private fun parse(input: String): Map<Char, Room> =
    input
        .trim()
        .blocks()
        .filter { it.isNotBlank() }
        .chunked(3)
        .map { (title, recursive, mundane) ->
            val name =
                header
                    .matchEntire(title.trim())
                    ?.groupValues
                    ?.get(1)
                    ?.single() ?: error("Not a room header: $title")
            trace(line = 79) { mapOf("title" to title.trim().takeIf { small }, "name" to named(name)) } // trace
            trace(line = 84) { mapOf("name" to named(name), "recursive" to recursive.trim().lines().takeIf { small }, "mundane" to mundane.trim().lines().takeIf { small }, "size" to recursive.trim().lines().size) } // trace
            Room(name, recursive.trim().grid(), mundane.trim().grid().map { _, char -> Tile.of(char) })
        }.associateBy { it.name }

private fun mundaneTable(room: Room): DoorTable =
    DoorTable(
        Direction.entries
            .flatMap { from ->
                opened(room, from) // trace
                val steps =
                    bfs(room.door(from)) { point ->
                        if (detail) trace(line = 93) { mapOf("point" to xy(point), "d" to flood[point], "next" to floor(room, point).map(::xy)) } // trace
                        room.mundane.neighbors4(point).filter { room.mundane[it] == Tile.Floor }
                    }
                flooded(room, from, steps) // trace
                Direction.entries.mapNotNull { to ->
                    steps[room.door(to)]?.let { (from to to) to it.toLong() }
                }
            }.toMap(),
    )

private fun recursiveTable(
    room: Room,
    below: Level,
): DoorTable {
    fun neighbors(spot: Spot.Door): List<Pair<Spot.Door, Long>> {
        val table = below.getValue(room.recursive[spot.block])
        if (detail) trace(line = 106) { mapOf("spot" to spotOf(spot), "cost" to costs[spot], "room.recursive[spot.block]" to room.recursive[spot.block].toString()) } // trace
        val inside =
            Direction.entries
                .filter { it != spot.side }
                .mapNotNull { to -> table[spot.side, to]?.let { Spot.Door(spot.block, to) to it } }
        if (detail) trace(line = 110) { mapOf("inside" to inside.map { (s, c) -> listOf(s.side.ordinal, c) }, "table[spot.side, to]" to inside.map { it.second }) } // trace
        val next = spot.block + spot.side
        val across = if (next in room.recursive) listOf(Spot.Door(next, spot.side.opposite) to 1L) else emptyList()
        if (detail) trace(line = 112) { mapOf("next" to (if (next in room.recursive) xy(next) else null)) } // trace
        return inside + across
    }

    return DoorTable(
        Direction.entries
            .flatMap { from ->
                searching(room, from) { neighbors(it) } // trace
                val steps = dijkstra(Spot.Door(room.outerBlock(from), from)) { neighbors(it) }
                searched(room, from, steps) // trace
                Direction.entries.mapNotNull { to ->
                    steps[Spot.Door(room.outerBlock(to), to)]?.let { (from to to) to it }
                }
            }.toMap(),
    )
}

private fun levelZero(rooms: Map<Char, Room>): Level = rooms.mapValues { (_, room) -> mundaneTable(room) }

private fun nextLevel(
    rooms: Map<Char, Room>,
    below: Level,
): Level = rooms.mapValues { (_, room) -> recursiveTable(room, below) }

fun part1(input: String): Any? {
    val blocks = input.trim().blocks().count { it.isNotBlank() } // trace
    small = blocks <= 24 // trace
    depth = 0 // trace
    walk = emptyList() // trace
    trace(line = 74) { mapOf("blocks" to blocks) } // trace
    trace(line = 76) { mapOf("chunks" to blocks / 3) } // trace
    val rooms = section("parse") { parse(input) }
    first = rooms.keys.first() // trace
    trace(line = 85) { mapOf("rooms" to rooms.size) } // trace
    val level = (0..8).fold(levelZero(rooms)) { acc, _ -> nextLevel(rooms, acc) }
    trace(line = 137) { mapOf("level['T']!![Direction.Left, Direction.Right]" to level['T']!![Direction.Left, Direction.Right]?.takeIf { small }, "walk" to walk) } // trace
    return level['T']!![Direction.Left, Direction.Right]
}

fun main() = solve(12)
