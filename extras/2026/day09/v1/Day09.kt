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
// A board of a few hundred cells is an example: traced cell by cell, the whole board in every step as one // trace
// character per cell (a bit per shape it may still take, `#` for a pad). A bigger one is the developer's: its // trace
// board is the input, so the trace keeps no cell, no point and no sum; only the share of the board each kind // trace
// of tile holds (`trays`, in percent), the queue's length, the depth of the guesses and how many tries ran. // trace
private var tracePart = 0 // trace
private var example = true // trace
private var solving = false // trace
private var reprise = false // trace
private var pops = 0 // trace
private var tries = 0 // trace
private var rollbacks = 0 // trace
private var smallLoops = 0 // trace
private var lastFail = 223 // trace
private var failAt: Point? = null // trace
private var boardCells = 1 // trace
private val deducedOn = HashSet<String>() // trace
private val stack = ArrayList<String>() // trace
private val changed = ArrayList<Point>() // trace
private const val DEDUCE_CHUNK = 1000 // trace
private const val REPRISE_CHUNK = 40 // trace
private const val TRY_CHUNK = 80 // trace
private const val ROW_CHUNK = 20 // trace
private var triesTraced = 0 // trace
private const val DETAIL_TRIES = 3 // trace
private fun small(input: String) = input.length <= 400 // trace
private fun mask(p: Placement?): Char = // trace
    when (p) { // trace
        null -> ' ' // trace
        is Placement.Placed -> if (p.tile.placeable) '0' + (1 shl (p.tile.ordinal - 1)) else '#' // trace
        is Placement.Possible -> '0' + p.tiles.sumOf { 1 shl (it.ordinal - 1) } // trace
    } // trace
private fun Grid<Placement>.board(): String = entries.joinToString("") { mask(it.second).toString() } // trace
private fun syms(tiles: Set<Tile>): String = tiles.joinToString("") { it.symbol.toString() } // trace
private fun at(p: Point?): Any? = if (example && p != null) listOf(p.x, p.y) else null // trace
private fun ats(ps: Iterable<Point>): Any? = if (example) ps.map { listOf(it.x, it.y) } else null // trace
private fun kindOf(p: Placement): String = if (p is Placement.Placed) p.tile.symbol.toString() else "." // trace
private fun shares(counts: Map<String, Int>): Map<String, Int> = counts.mapValues { (_, n) -> if (n == 0) 0 else maxOf(1, n * 100 / boardCells) } // trace
private fun Grid<Placement>.trays(upToRow: Int = Int.MAX_VALUE): Map<String, Int> { // trace
    val counts = listOf(".", "#", "|", "-", "F", "7", "L", "J").associateWithTo(LinkedHashMap()) { 0 } // trace
    for ((p, v) in entries) if (p.y <= upToRow) counts[kindOf(v)] = counts.getValue(kindOf(v)) + 1 // trace
    return shares(counts) // trace
} // trace
// The board as the replay draws it: every cell on an example, the trays' shares on the developer's input. // trace
private fun Grid<Placement>.state(): Map<String, Any?> = if (example) mapOf("board" to board(), "w" to width, "h" to height) else mapOf("trays" to trays(), "w" to width, "h" to height) // trace
// The cells of the first closed loop among `candidates`, in the order a current runs round it, or null. // trace
private fun Grid<Placement>.ringOf(candidates: Iterable<Point>): List<Point>? { // trace
    for (start in candidates) { // trace
        if (getOrNull(start)?.trace == null) continue // trace
        val ring = mutableListOf(start) // trace
        var from = start // trace
        var here = start + this[start]!!.trace!!.connections.first() // trace
        while (here != start) { // trace
            val tile = getOrNull(here)?.trace ?: break // trace
            if (tile.connections.none { here + it == from }) break // trace
            ring += here // trace
            val next = tile.connections.map { here + it }.firstOrNull { it != from } ?: break // trace
            from = here // trace
            here = next // trace
        } // trace
        if (here == start && ring.size > 2) return ring // trace
    } // trace
    return null // trace
} // trace
private fun DenseGrid<Placement>.traceParse(input: String) { // trace
    example = small(input) // trace
    boardCells = width * height // trace
    val rows = input.lines() // trace
    val full = board() // trace
    fun shown(c: Char) = if (c == '.') "Possible" else "Placed($c)" // trace
    // A board part 1 already parsed is reprinted a row a step; the first parse maps its first row char by char. // trace
    if (example) { // trace
        if (!reprise) for (x in 0..<width) trace(line = 105) { mapOf("char" to rows[0][x].toString(), "Placement.of(char)" to shown(rows[0][x]), "row" to 0, "col" to x, "board" to full.take(x + 1), "w" to width, "h" to height) } // trace
        for (y in (if (reprise) 0 else 1)..<height) trace(line = 105) { mapOf("row" to y, "board" to full.take((y + 1) * width), "w" to width, "h" to height) } // trace
    } else { // trace
        for (y in 0..<height) if (y % ROW_CHUNK == ROW_CHUNK - 1 || y == height - 1) trace(line = 105) { mapOf("row" to y, "trays" to trays(y), "w" to width, "h" to height) } // trace
    } // trace
} // trace
// The printer's pass, traced before the sum runs (`printTime` is one expression): a step per cell of the first // trace
// row (on a board printed before, a step per row from the first) and per row after on an example, a step per // trace
// twenty rows on the developer's input; then the part's return. // trace
private fun Grid<Placement>.tracePrint(): Long { // trace
    var sum = 0L // trace
    for ((point, placement) in entries) { // trace
        sum += (placement.trace?.time ?: 0) * point.positionFactor // trace
        val last = point.x == width - 1 // trace
        if (example && point.y == 0 && !reprise) trace(line = 228) { mapOf("point" to at(point), "placement.trace?.time" to (placement.trace?.time ?: 0), "point.positionFactor" to point.positionFactor, "sum" to sum, "row" to 0, "col" to point.x) } // trace
        else if (example && last) trace(line = 228) { mapOf("point" to at(point), "sum" to sum, "row" to point.y, "col" to point.x) } // trace
        else if (!example && last && (point.y % ROW_CHUNK == ROW_CHUNK - 1 || point.y == height - 1)) trace(line = 228) { mapOf("row" to point.y, "h" to height) } // trace
    } // trace
    trace(line = if (tracePart == 1) 231 else 237) { mapOf("result" to sum.takeIf { example }) } // trace
    return 0L // trace
} // trace
// Whether this try of `solve` is traced line by line: every try on an example, the first few on the developer's. // trace
private fun detailTry() = example || tries <= DETAIL_TRIES // trace
private fun chip(point: Point, tile: Tile): String = if (example) "${tile.symbol}@${point.x},${point.y}" else tile.symbol.toString() // trace
private fun Grid<Placement>.traceTries() { // trace
    triesTraced = tries // trace
    trace(line = 211) { mapOf("tries" to tries, "rollbacks" to rollbacks, "smallLoops" to smallLoops, "depth" to stack.size, "stack" to stack.takeLast(6)) + state() } // trace
} // trace
private var lastRing: Any? = null // trace
private fun shown(p: Placement): String = if (p is Placement.Placed) "Placed(${p.tile.symbol})" else "Possible(${syms((p as Placement.Possible).tiles)})" // trace
// A try given up: its chip lifts off the stack and the board is as it was before it (the transaction rolled back). // trace
private fun Grid<Placement>.traceRollback(line: Int) { // trace
    stack.removeLast() // trace
    rollbacks++ // trace
    if (line == 217) smallLoops++ // trace
    if (detailTry()) trace(line = line) { mapOf("rollback" to true, "failAt" to (if (line == 215) at(failAt) else null), "ring" to (if (line == 217) lastRing else null), "stack" to stack.takeLast(if (example) 99 else 6), "depth" to stack.size, "todo" to ats(emptyList()), "todo.size" to 0) + state() } // trace
} // trace
private fun Grid<Placement>.traceFinal(totalTraces: Int) { // trace
    val size = firstClosedLoopSize() // trace
    if (size != totalTraces) lastFail = 209 // trace
    trace(line = 209) { mapOf("firstClosedLoopSize()" to size, "totalTraces" to totalTraces, "ring" to (if (size == totalTraces) ats(ringOf(entries.map { it.first }.asIterable()) ?: emptyList()) else null), "final" to true, "depth" to stack.size, "tries" to tries) + state() } // trace
} // trace

private fun parse(input: String): DenseGrid<Placement> = input.grid().map { _, char -> Placement.of(char) }

private fun deduce(input: String): DenseGrid<Placement> =
    parse(input).apply {
        tracePart = 1 // trace
        solving = false // trace
        tries = 0 // trace
        rollbacks = 0 // trace
        smallLoops = 0 // trace
        stack.clear() // trace
        // Part 2 on an input part 1 already deduced plays its deduction again in chunks. // trace
        reprise = !deducedOn.add(input) // trace
        traceParse(input) // trace
        val placed = entries.filter { it.second is Placement.Placed }.map { it.first }
        trace(line = 109) { mapOf("placed.count()" to placed.count()) + state() } // trace
        trace(line = 110) { mapOf("outsideSides" to outsideSides.count()) + state() } // trace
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
    if (!solving) trace(line = 120) { mapOf("todo" to ats(todo), "todo.size" to todo.size, "newlyPlaced.size" to newlyPlaced.size) + state() } // trace
    // The first two pops of a full deduction go line by line; then a step per pop on an example (a step per ten // trace
    // when part 2 deduces again), a step per many on the developer's input, and inside `solve` a step per pop on // trace
    // an example, one for the whole call in the developer's first tries. // trace
    val detailPops = if (!solving && example && !reprise) 2 else 0 // trace
    val chunk = if (solving) (if (example) 1 else Int.MAX_VALUE) else if (!example) DEDUCE_CHUNK else if (reprise) REPRISE_CHUNK else 1 // trace
    val emitPops = !solving || example || detailTry() // trace
    var popsHere = 0 // trace
    changed.clear() // trace

    while (todo.isNotEmpty()) {
        val point = todo.removeFirst()
        inQueue.remove(point)
        popsHere++ // trace
        val detail = popsHere <= detailPops // trace
        if (detail) trace(line = 126) { mapOf("point" to at(point), "todo" to ats(todo), "todo.size" to todo.size, "newlyPlaced.size" to newlyPlaced.size, "pops" to popsHere) + state() } // trace
        val placement = getOrNull(point) ?: Placement.Placed(Tile.OBSTRUCTION)
        if (detail) trace(line = 128) { mapOf("placement" to (if (getOrNull(point) == null) "OBSTRUCTION" else shown(placement))) } // trace

        for (direction in Direction.entries) {
            val neighbor = point + direction
            val neighborPlacement = getOrNull(neighbor) ?: continue
            val possible = placement.allowedNeighbors(direction)
            if (detail) trace(line = 133) { mapOf("direction" to direction.name, "neighbor" to at(neighbor), "possible" to (if (possible === Tile.placeableTiles) "all" else syms(possible))) } // trace
            if (possible === Tile.placeableTiles) continue

            if (neighborPlacement.collapse(possible) == null) failAt = neighbor // trace
            val newPlacement = neighborPlacement.collapse(possible) ?: return null
            if (detail) trace(line = 136) { mapOf("neighbor" to at(neighbor), "newPlacement" to shown(newPlacement), "same" to (newPlacement === neighborPlacement)) } // trace
            if (newPlacement === neighborPlacement) continue

            this[neighbor] = newPlacement
            if (inQueue.add(neighbor)) todo.add(neighbor)
            if (neighborPlacement !is Placement.Placed && newPlacement is Placement.Placed) {
                newlyPlaced.add(neighbor)
            }
            changed += neighbor // trace
            if (detail) trace(line = 139) { mapOf("neighbor" to at(neighbor), "todo" to ats(todo), "todo.size" to todo.size, "newlyPlaced.size" to newlyPlaced.size, "changed" to ats(listOf(neighbor))) + state() } // trace
        }
        if (detail) changed.clear() // trace
        if (!detail && emitPops && (popsHere % chunk == 0 || todo.isEmpty())) trace(line = 126) { mapOf("point" to (if (chunk == 1) at(point) else null), "todo" to ats(todo), "todo.size" to todo.size, "newlyPlaced.size" to newlyPlaced.size, "changed" to ats(changed), "pops" to popsHere) + state() } // trace
        if (!detail && (popsHere % chunk == 0 || todo.isEmpty())) changed.clear() // trace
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
    if (grid.nextBranch() == null) grid.traceFinal(totalTraces) // trace
    val (point, placement) =
        grid.nextBranch() ?: return grid.takeIf { it.firstClosedLoopSize() == totalTraces }
    if (detailTry()) trace(line = 209) { mapOf("point" to at(point), "placement.tiles" to syms(placement.tiles), "depth" to stack.size) + grid.state() } // trace
    // Why a try gave up: its line, read after the transaction has rolled the board back. // trace
    var why = 0 // trace

    for (possibility in placement.tiles) {
        tries++ // trace
        val found =
            grid.transaction {
                grid[point] = Placement.Placed(possibility)
                stack += chip(point, possibility) // trace
                why = 215 // trace
                failAt = null // trace
                if (detailTry()) trace(line = 214) { mapOf("point" to at(point), "possibility" to possibility.symbol.toString(), "stack" to stack.takeLast(if (example) 99 else 6), "depth" to stack.size, "todo" to ats(listOf(point)), "todo.size" to 1) + grid.state() } // trace
                val placed = grid.propagate(point) ?: return@transaction null
                why = 217 // trace
                val loopSize = grid.firstClosedLoopSize(placed)
                if (detailTry()) lastRing = if (loopSize != null) ats(grid.ringOf(placed) ?: emptyList()) else null // trace
                if (detailTry()) trace(line = 216) { mapOf("placed.size" to placed.size, "loopSize" to loopSize, "ring" to lastRing, "probe" to ats(placed)) + grid.state() } // trace
                if (loopSize != null && loopSize < totalTraces) return@transaction null
                why = 218 // trace
                if (detailTry()) trace(line = 218) { mapOf("depth" to stack.size) } // trace
                solve(grid, totalTraces)
            }
        if (found == null) grid.traceRollback(if (why == 218) lastFail else why) // trace
        if (!detailTry() && (tries / TRY_CHUNK > triesTraced / TRY_CHUNK || (found != null && tries != triesTraced))) grid.traceTries() // trace
        if (found != null) return found
    }
    lastFail = 223 // trace

    return null
}

private fun Grid<Placement>.printTime(): Long =
    tracePrint() + // trace
    entries.sumOf { (point, placement) ->
        (placement.trace?.time ?: 0) * point.positionFactor
    }

fun part1(input: String): Any? = deduce(input).printTime()

fun part2(input: String): Any? {
    val grid = deduce(input).undoable()
    val totalTraces = grid.count { it !is Placement.Placed || it.tile.placeable }
    tracePart = 2 // trace
    solving = true // trace
    trace(line = 235) { mapOf("totalTraces" to totalTraces) + grid.state() } // trace
    val solved = solve(grid, totalTraces) ?: throw IllegalStateException("Solution not found")
    return solved.printTime()
}

fun main() = solve(9)
