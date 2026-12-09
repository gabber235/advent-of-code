package day09

import aoc.*

private enum class Tile(
    val symbol: Char,
    val connections: Set<Direction>,
    val time: Int,
    val placeable: Boolean,
) {
    OBSTRUCTION('#', time = 0, placeable = false),
    VERTICAL('|', Direction.Up, Direction.Down, time = 2),
    HORIZONTAL('-', Direction.Left, Direction.Right, time = 3),
    F('F', Direction.Right, Direction.Down, time = 5),
    ZEVEN('7', Direction.Left, Direction.Down, time = 7),
    L('L', Direction.Up, Direction.Right, time = 11),
    J('J', Direction.Up, Direction.Left, time = 13),
    ;

    constructor(symbol: Char, vararg connections: Direction, time: Int, placeable: Boolean = true) :
        this(symbol, connections.toSet(), time, placeable)

    fun allowedNeighbors(direction: Direction): Set<Tile> =
        if (direction in connections) connectingTo.getValue(direction) else notConnectingTo.getValue(direction)

    companion object {
        val placeableTiles: Set<Tile> = entries.filter { it.placeable }.toSet()
        private val bySymbol: Map<Char, Tile> = entries.associateBy { it.symbol }

        private val connectingTo: Map<Direction, Set<Tile>> by lazy {
            Direction.entries.associateWith { dir ->
                placeableTiles.filterTo(mutableSetOf()) { dir.opposite in it.connections }
            }
        }

        private val notConnectingTo: Map<Direction, Set<Tile>> by lazy {
            Direction.entries.associateWith { dir ->
                placeableTiles.filterTo(mutableSetOf()) { dir.opposite !in it.connections }
            }
        }

        fun allowedNeighbors(
            tiles: Set<Tile>,
            direction: Direction,
        ): Set<Tile> {
            var anyConnects = false
            var anyDisconnects = false
            for (tile in tiles) {
                if (direction in tile.connections) anyConnects = true else anyDisconnects = true
                if (anyConnects && anyDisconnects) return placeableTiles
            }
            return if (anyConnects) connectingTo.getValue(direction) else notConnectingTo.getValue(direction)
        }

        fun of(char: Char): Tile = bySymbol[char] ?: throw IllegalArgumentException("Unrecognized tile: $char")
    }
}

private sealed interface Placement {
    val trace: Tile? get() = (this as? Placed)?.tile?.takeIf { it.placeable }

    fun collapse(possible: Set<Tile>): Placement?

    fun allowedNeighbors(direction: Direction): Set<Tile>

    data class Possible(
        val tiles: Set<Tile>,
    ) : Placement {
        init {
            require(tiles.isNotEmpty()) { "Possible placement cannot be empty" }
        }

        override fun collapse(possible: Set<Tile>): Placement? {
            val remaining = tiles.intersect(possible)
            if (remaining.isEmpty()) return null
            if (remaining.size == tiles.size) return this
            return if (remaining.size == 1) Placed(remaining.single()) else Possible(remaining)
        }

        override fun allowedNeighbors(direction: Direction): Set<Tile> = Tile.allowedNeighbors(tiles, direction)

        override fun toString() = "."
    }

    data class Placed(
        val tile: Tile,
    ) : Placement {
        override fun collapse(possible: Set<Tile>): Placement? {
            if (!tile.placeable) return this
            return if (tile in possible) this else null
        }

        override fun allowedNeighbors(direction: Direction): Set<Tile> = tile.allowedNeighbors(direction)

        override fun toString() = tile.symbol.toString()
    }

    companion object {
        fun of(char: Char): Placement = if (char == '.') Possible(Tile.placeableTiles) else Placed(Tile.of(char))
    }
}

private val Point.positionFactor: Long get() = 1 + y + x * 1000L

private fun parse(input: String): DenseGrid<Placement> = input.grid().map { _, char -> Placement.of(char) }

private fun deduce(input: String): DenseGrid<Placement> =
    parse(input).apply {
        val placed = entries.filter { it.second is Placement.Placed }.map { it.first }
        check(propagate((outsideSides + placed).toList()) != null) { "Contradiction while deducing initial grid" }
    }

private fun Grid<Placement>.propagate(vararg start: Point): List<Point>? = propagate(start.asList())

private fun Grid<Placement>.propagate(start: Iterable<Point>): List<Point>? {
    val todo = ArrayDeque<Point>()
    val inQueue = HashSet<Point>()
    val newlyPlaced = ArrayList<Point>()

    for (point in start) {
        if (inQueue.add(point)) todo.add(point)
        if (getOrNull(point)?.trace != null) newlyPlaced.add(point)
    }

    while (todo.isNotEmpty()) {
        val point = todo.removeFirst()
        inQueue.remove(point)
        val placement = getOrNull(point) ?: Placement.Placed(Tile.OBSTRUCTION)

        for (direction in Direction.entries) {
            val neighbor = point + direction
            val neighborPlacement = getOrNull(neighbor) ?: continue
            val possible = placement.allowedNeighbors(direction)
            if (possible === Tile.placeableTiles) continue

            val newPlacement = neighborPlacement.collapse(possible) ?: return null
            if (newPlacement === neighborPlacement) continue

            this[neighbor] = newPlacement
            if (inQueue.add(neighbor)) todo.add(neighbor)
            if (neighborPlacement !is Placement.Placed && newPlacement is Placement.Placed) {
                newlyPlaced.add(neighbor)
            }
        }
    }

    return newlyPlaced
}

private fun Grid<Placement>.firstClosedLoopSize(
    candidates: Iterable<Point> = entries.filter { it.second.trace != null }.map { it.first }.asIterable(),
): Int? {
    val seen = HashSet<Point>()
    val queue = ArrayDeque<Point>()

    for (start in candidates) {
        if (start in seen || getOrNull(start)?.trace == null) continue

        var count = 0
        var open = false
        seen.add(start)
        queue.add(start)

        while (queue.isNotEmpty()) {
            val current = queue.removeFirst()
            count++
            val tile = this[current]?.trace ?: continue
            for (direction in tile.connections) {
                val neighbor = current + direction
                if (getOrNull(neighbor)?.trace == null) {
                    open = true
                } else if (seen.add(neighbor)) {
                    queue.add(neighbor)
                }
            }
        }

        if (!open) return count
    }

    return null
}

private fun Grid<Placement>.nextBranch(): Pair<Point, Placement.Possible>? {
    var bestPoint: Point? = null
    var bestPlacement: Placement.Possible? = null
    var bestScore = Int.MAX_VALUE

    for ((point, placement) in entries) {
        if (placement !is Placement.Possible) continue
        val placedNeighbors = point.neighbors4.count { getOrNull(it)?.trace != null }
        val score = placement.tiles.size * 10 - placedNeighbors
        if (score < bestScore) {
            bestScore = score
            bestPoint = point
            bestPlacement = placement
            if (placement.tiles.size == 2 && placedNeighbors == 4) break
        }
    }

    return bestPoint?.let { it to bestPlacement!! }
}

private fun solve(
    grid: UndoGrid<Placement>,
    totalTraces: Int,
): UndoGrid<Placement>? {
    val (point, placement) =
        grid.nextBranch() ?: return grid.takeIf { it.firstClosedLoopSize() == totalTraces }

    for (possibility in placement.tiles) {
        val found =
            grid.transaction {
                grid[point] = Placement.Placed(possibility)
                val placed = grid.propagate(point) ?: return@transaction null
                val loopSize = grid.firstClosedLoopSize(placed)
                if (loopSize != null && loopSize < totalTraces) return@transaction null
                solve(grid, totalTraces)
            }
        if (found != null) return found
    }

    return null
}

private fun Grid<Placement>.printTime(): Long =
    entries.sumOf { (point, placement) ->
        (placement.trace?.time ?: 0) * point.positionFactor
    }

fun part1(input: String): Any? = deduce(input).printTime()

fun part2(input: String): Any? {
    val grid = deduce(input).undoable()
    val totalTraces = grid.count { it !is Placement.Placed || it.tile.placeable }
    val solved = solve(grid, totalTraces) ?: throw IllegalStateException("Solution not found")
    return solved.printTime()
}

fun main() = solve(9)
