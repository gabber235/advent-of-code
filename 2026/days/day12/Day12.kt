package day12

import aoc.*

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
            Room(name, recursive.trim().grid(), mundane.trim().grid().map { _, char -> Tile.of(char) })
        }.associateBy { it.name }

private fun mundaneTable(room: Room): DoorTable =
    DoorTable(
        Direction.entries
            .flatMap { from ->
                val steps =
                    bfs(room.door(from)) { point ->
                        room.mundane.neighbors4(point).filter { room.mundane[it] == Tile.Floor }
                    }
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
        val inside =
            Direction.entries
                .filter { it != spot.side }
                .mapNotNull { to -> table[spot.side, to]?.let { Spot.Door(spot.block, to) to it } }
        val next = spot.block + spot.side
        val across = if (next in room.recursive) listOf(Spot.Door(next, spot.side.opposite) to 1L) else emptyList()
        return inside + across
    }

    return DoorTable(
        Direction.entries
            .flatMap { from ->
                val steps = dijkstra(Spot.Door(room.outerBlock(from), from)) { neighbors(it) }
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
    val rooms = section("parse") { parse(input) }
    val level = (0..8).fold(levelZero(rooms)) { acc, _ -> nextLevel(rooms, acc) }
    return level['T']!![Direction.Left, Direction.Right]
}

fun main() = solve(12)
