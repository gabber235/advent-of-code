package day10

import aoc.*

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

private val Grid<Spot>.robots: List<Point> get() = findAll(Spot.Robot)

private fun Grid<Spot>.walkableNeighbors(point: Point): List<Point> = neighbors4(point).filter { this[it]!!.walkable }

private fun Grid<Spot>.shortestRobotShelterPaths(robot: Point): Long =
    bfs(robot, stop = { this[it] == Spot.Shelter }) { walkableNeighbors(it) }
        .stopDistance!!
        .toLong()

private fun Grid<Spot>.shortestRobotShelterPaths(): Long = robots.sumOf { shortestRobotShelterPaths(it) }

fun part1(input: String): Long = parse(input).map { it.shortestRobotShelterPaths() }.reduce(Long::times)

/** For every walkable spot, the fewest steps to the nearest shelter: one search from each shelter, keeping the smallest. */
private fun Grid<Spot>.stepsToNearestShelter(): Map<Point, Int> {
    val steps = HashMap<Point, Int>()
    for (shelter in findAll(Spot.Shelter)) {
        for ((point, distance) in bfs(shelter) { walkableNeighbors(it) }) {
            steps.merge(point, distance, ::minOf)
        }
    }
    return steps
}

private fun Grid<Spot>.shortestBroadcastPath(): Long {
    val stepsToShelter = stepsToNearestShelter()
    val fewestStillNeeded = { state: Robots -> state.robots.maxOf { stepsToShelter.getValue(it) }.toLong() }
    return aStar(
        Robots(robots.toSet()),
        stop = { fewestStillNeeded(it) == 0L },
        estimate = fewestStillNeeded,
    ) { state ->
        Direction.entries.mapNotNull { direction -> state.move(this, direction) }.map { it to 1L }
    }.stopDistance!!
}

private data class Robots(
    val robots: Set<Point>,
) {
    fun Grid<Spot>.canMoveTo(point: Point): Boolean = point in this && this[point]!!.walkable

    fun move(
        grid: Grid<Spot>,
        direction: Direction,
    ): Robots? {
        val newRobots = mutableSetOf<Point>()
        var changed = false
        for (robot in robots) {
            val nextSpot = robot + direction
            if (nextSpot in newRobots) {
                newRobots.add(robot)
                continue
            }
            if (!grid.canMoveTo(nextSpot)) {
                newRobots.add(robot)
                continue
            }

            newRobots.add(nextSpot)
            changed = true
        }
        if (!changed) return null
        return Robots(newRobots)
    }
}

fun part2(input: String): Long = parse(input).map { it.shortestBroadcastPath() }.reduce(Long::times)

fun main() = solve(10)
