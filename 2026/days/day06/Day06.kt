package day06

import aoc.*
import me.alllex.parsus.parser.*
import me.alllex.parsus.token.*
import kotlin.math.roundToInt
import kotlin.math.sqrt

private typealias Links = Map<Int, Set<Int>>

private data class Connection(
    val source: Int,
    val targets: List<Int>,
)

private object Parse : Grammar<Connection>() {
    val dashTok by literalToken("-")
    val commaTok by literalToken(",")
    val numTok by regexToken("""\d+""")

    val number by numTok map { it.text.toInt() }
    val list by zeroOrMore(-maybe(commaTok) * number)
    override val root: Parser<Connection> by number * -dashTok * list map { (source, targets) -> Connection(source, targets) }
}

private fun parseLinks(input: String): Links {
    val links = mutableMapOf<Int, MutableSet<Int>>()
    for (line in input.lineSequence()) {
        val (source, targets) = Parse.parseOrThrow(line)
        links.getOrPut(source) { mutableSetOf() } += targets
        for (target in targets) links.getOrPut(target) { mutableSetOf() } += source
    }
    return links
}

private fun Links.onEdge(light: Int) = getValue(light).size < 4

fun part1(input: String): Any? {
    val links = parseLinks(input)
    val depth = links.keys.filter { links.onEdge(it) }.associateWithTo(mutableMapOf()) { 0 }
    val todo = ArrayDeque(depth.keys)
    while (todo.isNotEmpty()) {
        val current = todo.removeFirst()
        for (next in links.getValue(current)) {
            if (next in depth) continue
            depth[next] = depth.getValue(current) + 1
            todo += next
        }
    }
    return depth.maxBy { it.value }.key
}

private fun buildGrid(links: Links): SparseGrid<Int> {
    val size = sqrt(links.size.toDouble()).roundToInt()
    check(size * size == links.size) { "${links.size} lights do not make a square" }

    val grid = SparseGrid<Int>()
    fun unplaced(lights: Set<Int>) = lights.filter { it !in grid }

    grid[0, 0] = links.keys.first { links.getValue(it).size == 2 }
    for (y in 1..<size) {
        grid[0, y] = unplaced(links.getValue(grid[0, y - 1]!!)).first { links.onEdge(it) }
    }

    for (x in 1..<size) {
        for (y in 0..<size) {
            val here = Point(x, y)
            val left = links.getValue(grid.leftOf(here)!!)
            val above = grid.above(here)?.let { links.getValue(it) } ?: left
            grid[here] = unplaced(left intersect above).single()
        }
    }
    return grid
}

private data class Placement(
    val anchors: Map<Int, Point>,
    val target: Int,
)

private fun placement(source: Source) =
    when (source) {
        is Source.Example -> Placement(mapOf(1 to Point(11, 20), 2 to Point(10, 22), 3 to Point(12, 20)), target = 7)
        Source.Real -> Placement(mapOf(1 to Point(47, 30), 2 to Point(29, 59), 3 to Point(56, 35)), target = 2026)
    }

private fun orient(
    grid: SparseGrid<Int>,
    anchors: Map<Int, Point>,
): Transform {
    val (firstLight, firstPosition) = anchors.entries.first()
    return Orientation.ALL
        .map { orientation -> Transform(orientation, firstPosition - orientation(grid.find(firstLight))) }
        .single { transform -> anchors.all { (light, position) -> transform(grid.find(light)) == position } }
}

fun part2(
    input: String,
    source: Source,
): Any? {
    val (anchors, target) = placement(source)
    val grid = buildGrid(parseLinks(input))
    val point = grid.view(orient(grid, anchors)).find(target)
    return "${point.x},${point.y}"
}

fun main() = solve(6)
