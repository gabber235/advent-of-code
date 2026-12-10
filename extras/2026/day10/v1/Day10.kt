package day10

import aoc.*

// An input this short is an example: traced tile by tile, with every position, distance and cost. A // trace
// longer one is the developer's: its maze is the input and each region's numbers multiply into the // trace
// answers, so its trace keeps only sizes and counts (robots, tiles searched, states popped), never a // trace
// position, a distance, a cost or a sum. // trace
private var small = true // trace
private val regionOf = java.util.IdentityHashMap<Any, Int>() // trace
private fun region(grid: Any) = regionOf[grid] ?: -1 // trace
private fun xy(p: Point) = listOf(p.x, p.y) // trace
private fun xys(ps: Iterable<Point>) = ps.sortedWith(compareBy({ it.y }, { it.x })).map(::xy) // trace
// Part 1: one step per ring of the search, in the order BFS reached them, and the beam back from the hatch. // trace
private var beam: List<Point> = emptyList() // trace
private fun rings(grid: Any, robot: Point, r: SearchResult<Point, Int>) { // trace
    val stop = r.stopDistance!! // trace
    if (!small) return trace(line = 30) { mapOf("region" to region(grid), "robot" to null, "tiles" to r.size) } // trace
    val byRing = r.entries.groupBy({ it.value }, { it.key }) // trace
    for (d in 0..stop) { // trace
        trace(line = 30) { mapOf("region" to region(grid), "robot" to xy(robot), "distance" to d, "ring" to xys(byRing[d].orEmpty()), "queued" to if (d == stop) xys(byRing[d + 1].orEmpty()) else null, "stoppedAt" to if (d == stop) xy(r.stoppedAt!!) else null, "tiles" to r.size) } // trace
    } // trace
    var at = r.stoppedAt!! // trace
    val back = mutableListOf(at) // trace
    while (r[at] != 0) { at = at.neighbors4.first { r[it] == r[at]!! - 1 }; back += at } // trace
    beam = back // trace
} // trace
// Part 2: a mirror of aStar's costs (cost of the popped state + 1, the lower kept) and each state's parent, // trace
// so each popped state's cost is known and the winning broadcast can be walked back from the stop. // trace
private class Search(val grid: Grid<Spot>, val start: Robots) { // trace
    val cost = hashMapOf(start to 0L) // trace
    val parent = HashMap<Robots, Robots>() // trace
    var popped = 0 // trace
    var startEstimate = 0L // trace
    val chunk = mutableListOf<Map<String, Any?>>() // trace
    var level = -1L // trace
    var emitted = 0 // trace
} // trace
private var search: Search? = null // trace
private var detail = false // trace
private const val SHOW_FIRST = 4 // trace
private fun home(grid: Grid<Spot>, state: Robots) = state.robots.count { grid[it] == Spot.Shelter } // trace
private fun flush(s: Search) { // trace
    if (s.chunk.isEmpty()) return // trace
    val last = s.chunk.last() // trace
    val states = s.chunk.map { it["state.robots"] } // trace
    trace(line = 57) { last + mapOf("states" to states, "chunk" to states.size) } // trace
    s.chunk.clear() // trace
    s.emitted++ // trace
} // trace
private fun popped(grid: Grid<Spot>, state: Robots, estimate: (Robots) -> Long) { // trace
    val s = search!! // trace
    val cost = s.cost.getValue(state) // trace
    val est = estimate(state) // trace
    if (s.popped == 0) { // trace
        s.startEstimate = est // trace
        trace(line = 53) { mapOf("region" to region(grid), "Robots(robots.toSet())" to if (small) xys(state.robots) else state.robots.size) } // trace
        detail = small && region(grid) == 0 // trace
    } // trace
    s.popped++ // trace
    if (!small) { // trace
        if (s.popped and (s.popped - 1) == 0) trace(line = 57) { mapOf("region" to region(grid), "popped" to s.popped, "home" to home(grid, state), "n" to state.robots.size, "estimate" to est * 100 / maxOf(1L, s.startEstimate)) } // trace
        return // trace
    } // trace
    if (detail) return // trace
    val level = cost + est // trace
    if (level != s.level) { flush(s); s.level = level; s.emitted = 0 } // trace
    s.chunk += mapOf("region" to region(grid), "state.robots" to xys(state.robots), "cost" to cost, "fewestStillNeeded(state)" to est, "level" to level, "popped" to s.popped, "home" to home(grid, state), "n" to state.robots.size) // trace
    if (s.chunk.size >= (if (s.emitted < SHOW_FIRST) 1 else SHOW_FIRST shl (s.emitted - SHOW_FIRST))) flush(s) // trace
} // trace
private fun expanded(state: Robots, next: List<Robots>) { // trace
    val s = search!! // trace
    val cost = s.cost.getValue(state) + 1 // trace
    for (n in next) if (cost < (s.cost[n] ?: Long.MAX_VALUE)) { s.cost[n] = cost; s.parent[n] = state } // trace
    detail = false // trace
} // trace
private fun stopped(stopDistance: Long, estimate: (Robots) -> Long) { // trace
    val s = search!! // trace
    val grid = s.grid // trace
    val stop = s.cost.entries.first { (state, cost) -> cost == stopDistance && estimate(state) == 0L }.key // trace
    s.popped++ // trace
    if (!small) { // trace
        trace(line = 57) { mapOf("region" to region(grid), "popped" to s.popped, "home" to home(grid, stop), "n" to stop.robots.size, "estimate" to 0L) } // trace
        return trace(line = 58) { mapOf("region" to region(grid), "stopDistance" to null) } // trace
    } // trace
    if (stopDistance != s.level) { flush(s); s.level = stopDistance } // trace
    s.chunk += mapOf("region" to region(grid), "state.robots" to xys(stop.robots), "cost" to stopDistance, "fewestStillNeeded(state)" to 0L, "level" to stopDistance, "popped" to s.popped, "home" to home(grid, stop), "n" to stop.robots.size) // trace
    flush(s) // trace
    val broadcast = generateSequence(stop) { s.parent[it] }.toList().reversed() // trace
    for ((i, pair) in broadcast.zipWithNext().withIndex()) { // trace
        val (from, to) = pair // trace
        val direction = Direction.entries.first { from.move(grid, it) == to } // trace
        val last = i == broadcast.size - 2 // trace
        trace(line = 58) { mapOf("region" to region(grid), "move" to i + 1, "direction" to direction, "from" to xys(from.robots), "state.robots" to xys(to.robots), "home" to home(grid, to), "n" to to.robots.size) + if (last) mapOf("stopDistance" to stopDistance) else emptyMap() } // trace
    } // trace
} // trace
private enum class Spot(
    val walkable: Boolean = true,
) {
    Robot,
    Crystal(walkable = false),
    Path,
    Shelter,
}

private fun parseSpot(ch: Char): Spot =
    when (ch) {
        '@' -> Spot.Robot
        '#' -> Spot.Crystal
        '.' -> Spot.Path
        'S' -> Spot.Shelter
        else -> throw IllegalArgumentException("Invalid grid coordinate: $ch")
    }

private fun parse(input: String): List<Grid<Spot>> = input.blocks().map { block -> block.grid().map { _, ch -> parseSpot(ch) } }
    .also { grids -> small = input.length < 1000; regionOf.clear(); grids.forEachIndexed { i, g -> regionOf[g] = i } } // trace
    .also { grids -> // trace
        val blocks = input.blocks() // trace
        for ((i, g) in grids.withIndex()) { // trace
            val size = "${g.width}×${g.height}" // trace
            if (small) blocks[i].lines().forEachIndexed { y, row -> trace(line = 23) { mapOf("region" to i, "block" to size, "y" to y, "row" to row) } } // trace
            else trace(line = 23) { mapOf("region" to i, "block" to size, "w" to g.width, "h" to g.height) } // trace
        } // trace
    } // trace

private val Grid<Spot>.robots: List<Point> get() = findAll(Spot.Robot)
    .also { rs -> trace(line = 25) { mapOf("region" to region(this), "robots" to if (small) xys(rs) else rs.size) } } // trace

private fun Grid<Spot>.walkableNeighbors(point: Point): List<Point> = neighbors4(point).filter { this[it]!!.walkable }

private fun Grid<Spot>.shortestRobotShelterPaths(robot: Point): Long =
    bfs(robot, stop = { this[it] == Spot.Shelter }) { walkableNeighbors(it) }
        .also { r -> rings(this, robot, r) } // trace
        .stopDistance!!
        .also { d -> trace(line = 31) { mapOf("region" to region(this), "robot" to if (small) xy(robot) else null, "stopDistance" to if (small) d else null, "path" to if (small) beam.map(::xy) else null) } } // trace
        .toLong()

private fun Grid<Spot>.shortestRobotShelterPaths(): Long = robots.sumOf { shortestRobotShelterPaths(it) }
    .also { sum -> trace(line = 34) { mapOf("region" to region(this), "sumOf" to if (small) sum else null) } } // trace

fun part1(input: String): Long = parse(input).map { it.shortestRobotShelterPaths() }.reduce(Long::times)
    .also { result -> trace(line = 36) { mapOf("result" to if (small) result else null) } } // trace

/** For every walkable spot, the fewest steps to the nearest shelter: one search from each shelter, keeping the smallest. */
private fun Grid<Spot>.stepsToNearestShelter(): Map<Point, Int> {
    val steps = HashMap<Point, Int>()
    for (shelter in findAll(Spot.Shelter)) {
        trace(line = 41) { mapOf("region" to region(this), "shelter" to if (small) xy(shelter) else null) } // trace
        trace(line = 42) { bfs(shelter) { walkableNeighbors(it) }.let { r -> mapOf("region" to region(this), "tiles" to r.size, "rings" to if (small) r.entries.groupBy({ it.value }, { it.key }).toSortedMap().values.map(::xys) else null) } } // trace
        for ((point, distance) in bfs(shelter) { walkableNeighbors(it) }) {
            steps.merge(point, distance, ::minOf)
            if (small) trace(line = 43) { mapOf("region" to region(this), "point" to xy(point), "distance" to distance, "steps[point]" to steps[point]) } // trace
        }
        if (!small) trace(line = 43) { mapOf("region" to region(this)) } // trace
    }
    return steps
}

private fun Grid<Spot>.shortestBroadcastPath(): Long {
    val stepsToShelter = stepsToNearestShelter()
    trace(line = 50) { mapOf("region" to region(this), "stepsToShelter.size" to stepsToShelter.size) } // trace
    val fewestStillNeeded = { state: Robots -> state.robots.maxOf { stepsToShelter.getValue(it) }.toLong() }
    search = Search(this, Robots(findAll(Spot.Robot).toSet())) // trace
    return aStar(
        Robots(robots.toSet()),
        stop = { fewestStillNeeded(it) == 0L },
        estimate = fewestStillNeeded,
    ) { state ->
        popped(this, state, fewestStillNeeded) // trace
        Direction.entries.mapNotNull { direction -> state.move(this, direction) }.map { it to 1L }
            .also { next -> expanded(state, next.map { it.first }) } // trace
    }.stopDistance!!
        .also { d -> stopped(d, fewestStillNeeded) } // trace
}

private data class Robots(
    val robots: Set<Point>,
) {
    fun Grid<Spot>.canMoveTo(point: Point): Boolean = point in this && this[point]!!.walkable

    fun move(
        grid: Grid<Spot>,
        direction: Direction,
    ): Robots? {
        if (detail) trace(line = 57) { mapOf("direction" to direction, "state.robots" to xys(robots), "fewestStillNeeded(state)" to search!!.startEstimate) } // trace
        val newRobots = mutableSetOf<Point>()
        if (detail) trace(line = 70) { mapOf("direction" to direction, "newRobots" to xys(newRobots)) } // trace
        var changed = false
        if (detail) trace(line = 71) { mapOf("changed" to changed) } // trace
        for (robot in robots) {
            val nextSpot = robot + direction
            if (detail) trace(line = 73) { mapOf("robot" to xy(robot), "nextSpot" to xy(nextSpot)) } // trace
            if (detail) trace(line = 74) { mapOf("robot" to xy(robot), "nextSpot in newRobots" to (nextSpot in newRobots)) } // trace
            if (nextSpot in newRobots) {
                newRobots.add(robot)
                continue
            }
            if (!grid.canMoveTo(nextSpot)) {
                newRobots.add(robot)
                if (detail) trace(line = 78) { mapOf("robot" to xy(robot), "nextSpot" to xy(nextSpot), "newRobots" to xys(newRobots)) } // trace
                continue
            }

            newRobots.add(nextSpot)
            if (detail) trace(line = 83) { mapOf("robot" to xy(robot), "nextSpot" to xy(nextSpot), "newRobots" to xys(newRobots)) } // trace
            changed = true
            if (detail) trace(line = 84) { mapOf("changed" to changed) } // trace
        }
        if (detail) trace(line = if (changed) 87 else 86) { mapOf("direction" to direction, "newRobots" to xys(newRobots), "changed" to changed) } // trace
        if (!changed) return null
        return Robots(newRobots)
    }
}

fun part2(input: String): Long = parse(input).map { it.shortestBroadcastPath() }.reduce(Long::times)
    .also { result -> trace(line = 91) { mapOf("result" to if (small) result else null) } } // trace

fun main() = solve(10)
