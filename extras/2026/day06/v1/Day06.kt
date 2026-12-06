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
// An input of a few lines is an example: traced lamp by lamp, its lamp numbers shown. A longer one is the // trace
// developer's: its lamp numbers are the input, so the watch hides them and the replay names a lamp only by the // trace
// order it first came up in the manual, written as two letters (`code`), so no lamp reads as a number or an // trace
// answer. Its parse, its queue and its grid come in chunks, each step listing the lamps it moved. // trace
var example = true // trace
fun small(input: String) = input.lines().size <= 20 // trace
const val LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ" // trace
val arrival = HashMap<Int, Int>() // trace
fun code(i: Int): String = "${LETTERS[i / LETTERS.length]}${LETTERS[i % LETTERS.length]}" // trace
fun id(light: Int): Any = if (example) light else code(arrival.getOrPut(light) { arrival.size }) // trace
fun ids(lights: Iterable<Int>): Any = if (example) lights.toList() else lights.joinToString("") { id(it) as String } // trace
fun shown(value: Any?): Any? = if (example) value else null // trace
// A depth on the developer's input, as one letter after its lamp's code in a chunk of the queue. // trace
fun depthCode(d: Int): Char = LETTERS[d] // trace
const val PARSE_CHUNK = 200 // trace
const val POP_CHUNK = 80 // trace
const val COLUMNS = 5 // trace
var row = 0 // trace
val chunk = StringBuilder() // trace
var meet: Any? = null // trace
// Part 2 parses the same manual again: one step per line (the lamp drops in with its wires), as the method is known by then. // trace
var again = false // trace
var winner: Map<String, Any?> = emptyMap() // trace
fun pose(i: Int, transform: Transform): Map<String, Any?> = mapOf("orientation" to transform.orientation.toString(), "index" to i, "turn" to i % 4, "mirror" to (i >= 4), "transform" to transform.offset) // trace
fun checks(transform: Transform, grid: SparseGrid<Int>, anchors: Map<Int, Point>): List<Boolean> { // trace
    val out = mutableListOf<Boolean>() // trace
    for ((light, position) in anchors) { val hit = transform(grid.find(light)) == position; out += hit; if (!hit) break } // trace
    return out // trace
} // trace

private fun parseLinks(input: String): Links {
    val links = mutableMapOf<Int, MutableSet<Int>>()
    example = small(input); arrival.clear(); row = 0; chunk.clear() // trace
    val total = input.lines().size // trace
    for (line in input.lineSequence()) {
        val (source, targets) = Parse.parseOrThrow(line)
        row++ // trace
        if (example && !again) trace(line = 29) { mapOf("line" to line, "row" to row, "source" to source, "targets" to targets) } // trace
        links.getOrPut(source) { mutableSetOf() } += targets
        if (example && !again) trace(line = 30) { mapOf("links.size" to links.size) } // trace
        for (target in targets) links.getOrPut(target) { mutableSetOf() } += source
        if (example && !again) trace(line = 31) { mapOf("links.size" to links.size) } // trace
        if (example && again) trace(line = 29) { mapOf("line" to line, "row" to row, "source" to source, "targets" to targets, "links.size" to links.size) } // trace
        if (!example) { val s = id(source) as String; for (t in targets) chunk.append(s).append(id(t)) } // trace
        if (!example && (row % PARSE_CHUNK == 0 || row == total)) { trace(line = 29) { mapOf("row" to row, "links.size" to links.size, "edges" to chunk.toString(), "source" to null, "targets" to null) }; chunk.clear() } // trace
    }
    return links
}

private fun Links.onEdge(light: Int) = getValue(light).size < 4

fun part1(input: String): Any? {
    again = false // trace
    val links = parseLinks(input)
    val depth = links.keys.filter { links.onEdge(it) }.associateWithTo(mutableMapOf()) { 0 }
    if (example) for ((i, light) in links.keys.withIndex()) trace(line = 40) { mapOf("it" to light, "lamp" to light, "links.getValue(it).size" to links.getValue(light).size, "depth.size" to links.keys.take(i + 1).count { links.onEdge(it) }) } // trace
    if (!example) trace(line = 40) { mapOf("edge" to ids(depth.keys), "depth.size" to depth.size) } // trace
    val todo = ArrayDeque(depth.keys)
    trace(line = 41) { mapOf("todo.size" to todo.size, "todo" to shown(todo.toList())) } // trace
    var pops = 0 // trace
    val added = StringBuilder() // trace
    while (todo.isNotEmpty()) {
        val current = todo.removeFirst()
        pops++ // trace
        val detail = example || pops <= 2 // trace
        if (detail) trace(line = 43) { mapOf("current" to shown(current), "lamp" to id(current), "todo.size" to todo.size, "todo" to shown(todo.toList()), "depth.getValue(current)" to depth.getValue(current)) } // trace
        for (next in links.getValue(current)) {
            if (detail) trace(line = 44) { mapOf("next" to shown(next), "lamp" to id(next)) } // trace
            if (detail && next in depth) trace(line = 45) { mapOf("next in depth" to true) } // trace
            if (next in depth) continue
            depth[next] = depth.getValue(current) + 1
            if (detail) trace(line = 46) { mapOf("depth[next]" to depth.getValue(next), "depth.size" to depth.size) } // trace
            if (!detail) added.append(id(next)).append(depthCode(depth.getValue(next))) // trace
            todo += next
            if (detail) trace(line = 47) { mapOf("todo.size" to todo.size, "todo" to shown(todo.toList())) } // trace
        }
        if (!detail && (pops % POP_CHUNK == 0 || todo.isEmpty())) { trace(line = 43) { mapOf("popped" to pops, "added" to added.toString(), "todo.size" to todo.size, "depth.size" to depth.size) }; added.clear() } // trace
    }
    trace(line = 50) { mapOf("depth.maxBy { it.value }.key" to shown(depth.maxBy { it.value }.key), "lamp" to id(depth.maxBy { it.value }.key), "depth" to depth.maxOf { it.value }) } // trace
    return depth.maxBy { it.value }.key
}

private fun buildGrid(links: Links): SparseGrid<Int> {
    val size = sqrt(links.size.toDouble()).roundToInt()
    trace(line = 54) { mapOf("size" to size, "links.size" to links.size) } // trace
    check(size * size == links.size) { "${links.size} lights do not make a square" }
    trace(line = 55) { mapOf("size * size" to size * size) } // trace

    val grid = SparseGrid<Int>()
    fun unplaced(lights: Set<Int>) = lights.filter { it !in grid }

    val tried = links.keys.takeWhile { links.getValue(it).size != 2 } + links.keys.first { links.getValue(it).size == 2 } // trace
    for ((i, light) in tried.withIndex()) if (example || i < 3 || i == tried.lastIndex) trace(line = 60) { mapOf("it" to shown(light), "lamp" to id(light), "links.getValue(it).size" to links.getValue(light).size, "tried" to i + 1, "placed" to (i == tried.lastIndex)) } // trace
    grid[0, 0] = links.keys.first { links.getValue(it).size == 2 }
    trace(line = 60) { mapOf("grid[0, 0]" to shown(grid[0, 0])) } // trace
    for (y in 1..<size) {
        val detail = example || y <= 3 // trace
        if (detail) trace(line = 61) { mapOf("y" to y) } // trace
        meet = ids(unplaced(links.getValue(grid[0, y - 1]!!))) // trace
        grid[0, y] = unplaced(links.getValue(grid[0, y - 1]!!)).first { links.onEdge(it) }
        if (detail) trace(line = 62) { mapOf("grid[0, y]" to shown(grid[0, y]), "lamp" to id(grid[0, y]!!), "candidates" to meet, "y" to y) } // trace
        if (!detail) chunk.append(id(grid[0, y]!!)) // trace
        if (!detail && (y % 10 == 3 || y == size - 1)) { trace(line = 62) { mapOf("y" to y, "cells" to chunk.toString()) }; chunk.clear() } // trace
    }

    for (x in 1..<size) {
        if (example || x == 1) trace(line = 65) { mapOf("x" to x) } // trace
        for (y in 0..<size) {
            val detail = example || (x == 1 && y < 3) // trace
            val here = Point(x, y)
            if (detail) trace(line = 67) { mapOf("here" to here) } // trace
            val left = links.getValue(grid.leftOf(here)!!)
            if (detail) trace(line = 68) { mapOf("left" to shown(left.toList()), "lefts" to ids(left)) } // trace
            val above = grid.above(here)?.let { links.getValue(it) } ?: left
            if (detail) trace(line = 69) { mapOf("above" to shown(above.toList()), "aboves" to ids(above), "none" to (grid.above(here) == null)) } // trace
            if (detail) meet = ids(left intersect above) // trace
            grid[here] = unplaced(left intersect above).single()
            if (detail) trace(line = 70) { mapOf("grid[here]" to shown(grid[here]), "lamp" to id(grid[here]!!), "left intersect above" to meet) } // trace
            if (!detail) chunk.append(id(grid[here]!!)) // trace
        }
        if (!example && x == 1) { trace(line = 70) { mapOf("x" to x, "from" to 3, "cells" to chunk.toString()) }; chunk.clear() } // trace
        if (!example && x > 1 && ((x - 1) % COLUMNS == 0 || x == size - 1)) { trace(line = 65) { mapOf("x" to x, "cells" to chunk.toString()) }; chunk.clear() } // trace
    }
    trace(line = 73) { mapOf("grid.size" to grid.size) } // trace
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
    trace(line = 91) { mapOf("firstLight" to firstLight, "firstPosition" to firstPosition, "finds" to anchors.keys.map { listOf(it, grid.find(it).x, grid.find(it).y) }) } // trace
    Orientation.ALL.forEachIndexed { i, o -> trace(line = 93) { pose(i, Transform(o, firstPosition - o(grid.find(firstLight)))) } } // trace
    Orientation.ALL.forEachIndexed { i, o -> // trace
        val t = Transform(o, firstPosition - o(grid.find(firstLight))) // trace
        val c = checks(t, grid, anchors) // trace
        if (c.size == anchors.size && c.all { it }) winner = pose(i, t) // trace
        trace(line = 94) { pose(i, t) + mapOf("checks" to c, "hit" to (c.size == anchors.size && c.all { it })) } // trace
    } // trace
    return Orientation.ALL
        .map { orientation -> Transform(orientation, firstPosition - orientation(grid.find(firstLight))) }
        .single { transform -> anchors.all { (light, position) -> transform(grid.find(light)) == position } }
}

fun part2(
    input: String,
    source: Source,
): Any? {
    val (anchors, target) = placement(source)
    trace(line = if (source is Source.Example) 83 else 84) { mapOf("anchors" to anchors.map { (light, p) -> listOf(light, p.x, p.y) }, "target" to target) } // trace
    again = true // trace
    val grid = buildGrid(parseLinks(input))
    val point = grid.view(orient(grid, anchors)).find(target)
    trace(line = 103) { winner + mapOf("point" to shown(point), "at" to shown(grid.find(target))) } // trace
    trace(line = 104) { mapOf("\"\${point.x},\${point.y}\"" to shown("${point.x},${point.y}")) } // trace
    return "${point.x},${point.y}"
}

fun main() = solve(6)
