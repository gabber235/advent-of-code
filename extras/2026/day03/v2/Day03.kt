package day03.v2

import aoc.Grid
import aoc.Input
import aoc.Point
import aoc.grid
import aoc.solve

enum class Place {
    Ground,
    Tree,
}

fun Char.toPlace(): Place = when (this) {
    '.' -> Place.Ground
    '#' -> Place.Tree
    else -> throw IllegalArgumentException("Could not convert")
}

fun Grid<Place>.isTree(point: Point) = getOrNull(point) == Place.Tree
// Examples (a few cells) are traced statement by statement until a part's squares have taken FULL // trace
// steps; the tree being worked on then sweeps the rest of its squares in one step. The next trees take // trace
// three steps each (pin, sweep, count) until COMPACT steps, and every tree after that one step (its // trace
// count), so each example plays at a pace that can be followed inside the replay's minute. A sweep // trace
// lists every square it tries, in the code's order, and the ones that closed. // trace
// The developer's map is far bigger: its trace keeps five trees, spread evenly over the list, at block // trace
// scale (8 by 8 cells) in three steps, with no cell, row or column of a tree, no running sum and no // trace
// answer. Squares tried show there as a whole percent of the part's total, counted block by block (the // trace
// trees of every block up to the tree's own, each from its block's middle), so no recorded value depends // trace
// on where in its block a tree stands. // trace
const val FULL = 20 // trace
const val COMPACT = 26 // trace
var quiet = false // trace
var squared = 0 // trace
var mode = "" // trace
fun Grid<*>.small() = !quiet && width * height <= 100 // trace
fun Grid<*>.mine() = !quiet && width * height > 100 // trace
fun <T> silent(block: () -> T): T { val was = quiet; quiet = true; try { return block() } finally { quiet = was } } // trace
fun step(line: Int, data: () -> Map<String, Any?>) { squared++; trace(line = line) { data() } } // trace
fun blockOf(p: Point) = Point(p.x / 8, p.y / 8) // trace
fun blockMid(p: Point) = Point(p.x / 8 * 8 + 4, p.y / 8 * 8 + 4) // trace
fun Grid<Place>.blocks() = (0 until (height + 7) / 8).map { by -> (0 until (width + 7) / 8).map { bx -> points.count { it.x / 8 == bx && it.y / 8 == by && this[it] == Place.Tree }.let { n -> if (n <= 2) 0 else if (n <= 4) 1 else if (n <= 6) 2 else 3 } } } // trace
fun Grid<Place>.trees() = findAll(Place.Tree) // trace
fun Grid<Place>.treesUpTo(p: Point) = trees().let { it.subList(0, it.indexOf(p) + 1) } // trace
fun Grid<Place>.sampled(p: Point) = trees().let { all -> val k = maxOf(1, all.size / 5); val i = all.indexOf(p); i % k == k / 2 && i / k < 5 } // trace
fun Grid<Place>.share(p: Point, tries: (Point) -> Int) = (100L * trees().filter { compareValuesBy(blockOf(it), blockOf(p), Point::y, Point::x) <= 0 }.sumOf { tries(blockMid(it)).toLong() } / maxOf(1L, trees().sumOf { tries(blockMid(it)).toLong() })).toInt() // trace
fun Grid<Place>.maxSquare(p: Point) = minOf(width - p.x, height - p.y) // trace
fun Grid<Place>.begin(p: Point) { if (!quiet) mode = when { mine() -> if (sampled(p)) "mine" else ""; squared < FULL -> "full"; squared < COMPACT -> "compact"; else -> "batch" } } // trace
fun detail() = !quiet && mode == "full" // trace
fun rest(): Boolean { if (quiet || mode != "full" || squared < FULL) return false; mode = "rest"; return true } // trace
fun worked() = !quiet && (mode == "full" || mode == "rest") // trace
fun Grid<Place>.finish(p: Point, line: Int, sum: () -> Int) { if (!quiet && p == trees().last()) step(line) { mapOf("sumOf { ... }" to if (small()) silent(sum) else null) } } // trace
fun Grid<Place>.parsed(input: String, parse: Int, find: Int) { // trace
    if (small()) points.forEachIndexed { i, p -> step(parse) { mapOf("input" to input, "ch" to input.lines()[p.y][p.x], "ch.toPlace()" to this[p], "grid" to mapOf("w" to width, "h" to height, "rows" to input.lines(), "n" to i + 1)) } } // trace
    else for (rows in (20 until height step 20) + height) step(parse) { mapOf("grid" to mapOf("w" to width, "h" to height, "block" to 8, "blocks" to blocks(), "rows" to rows)) } // trace
    val trees = trees() // trace
    if (small()) trees.indices.forEach { i -> step(find) { mapOf("grid.findAll(Place.Tree)" to trees.take(i + 1)) } } // trace
    else for (k in 1..5) step(find) { mapOf("grid.findAll(Place.Tree)" to trees.size * k / 5) } // trace
    squared = 0 // trace
} // trace
fun Grid<Place>.triedBefore(p: Point) = treesUpTo(p).sumOf { maxSquare(it) } - maxSquare(p) // trace
fun Grid<Place>.closedSizes(p: Point, from: Int) = silent { (from..maxSquare(p)).filter { treeSquare(p, it) } } // trace

fun Grid<Place>.treeSquare(startPoint: Point, size: Int): Boolean {
    if (rest()) step(30) { mapOf("sweep" to closedSizes(startPoint, size), "order" to (size..maxSquare(startPoint)).toList(), "tries" to triedBefore(startPoint) + maxSquare(startPoint)) } // trace
    if (detail()) step(30) { mapOf("it" to size, "tries" to triedBefore(startPoint) + size) } // trace
    if (detail()) for ((i, it) in listOf(Point(size, 0), Point(0, size), Point(size, size)).map { startPoint + it }.withIndex()) { step(23 + i) { mapOf("size" to size, "peg" to it, "isTree" to isTree(it), "driven" to i, "hit" to (i == 2 && isTree(it))) }; if (!isTree(it)) break } // trace
    if (worked() && size == maxSquare(startPoint)) step(30) { mapOf("startPoint" to startPoint, "count" to closedSizes(startPoint, 1).size) } // trace
    if (worked() && size == maxSquare(startPoint)) finish(startPoint, 35) { trees().sumOf { treeSquares(it) } } // trace
    return isTree(startPoint + Point(size, 0))
            && isTree(startPoint + Point(0, size))
            && isTree(startPoint + Point(size, size))
}

fun Grid<Place>.treeSquares(startPoint: Point): Int {
    begin(startPoint) // trace
    if (!quiet && mode == "compact") step(28) { mapOf("startPoint" to startPoint, "tries" to triedBefore(startPoint)) } // trace
    if (!quiet && mode == "compact") step(30) { mapOf("sweep" to closedSizes(startPoint, 1), "order" to (1..maxSquare(startPoint)).toList(), "tries" to triedBefore(startPoint) + maxSquare(startPoint)) } // trace
    if (!quiet && mode == "compact") step(30) { mapOf("startPoint" to startPoint, "count" to closedSizes(startPoint, 1).size) } // trace
    if (!quiet && mode == "batch") step(30) { mapOf("startPoint" to startPoint, "count" to closedSizes(startPoint, 1).size, "sweep" to closedSizes(startPoint, 1), "batch" to true, "tries" to triedBefore(startPoint) + maxSquare(startPoint)) } // trace
    if (!quiet && mode == "mine") step(28) { mapOf("startPoint" to blockOf(startPoint)) } // trace
    if (!quiet && mode == "mine") step(30) { mapOf("sweep" to closedSizes(startPoint, 1).size, "tries" to share(startPoint) { maxSquare(it) }) } // trace
    if (!quiet && mode == "mine") step(30) { mapOf("startPoint" to blockOf(startPoint), "count" to closedSizes(startPoint, 1).size) } // trace
    if (!quiet && mode != "full") finish(startPoint, 35) { trees().sumOf { treeSquares(it) } } // trace
    if (detail()) step(28) { mapOf("startPoint" to startPoint, "tries" to triedBefore(startPoint)) } // trace
    val maxSize = minOf(this.width - startPoint.x, this.height - startPoint.y)
    if (detail()) step(29) { mapOf("maxSize" to maxSize) } // trace
    return (1..maxSize).count { treeSquare(startPoint, it) }
}

fun part1(input: String): Int {
    val grid = input.grid().map { _, ch -> ch.toPlace() }
    grid.parsed(input, 34, 35) // trace
    return grid.findAll(Place.Tree).sumOf { grid.treeSquares(it) }
}

fun part2(input: String): Int {
    val grid = input.grid().map { _, ch -> ch.toPlace() }
    grid.parsed(input, 39, 40) // trace
    return grid.findAll(Place.Tree).sumOf { grid.treeRotatedSquares(it) }
}

fun Grid<Place>.treeSquare(startPoint: Point, size: Int, rotation: Int): Boolean {
    if (detail()) for ((i, it) in listOf(Point(size - rotation, rotation), Point(size - 2 * rotation, size), Point(-rotation, size - rotation)).map { startPoint + it }.withIndex()) { step(44 + i) { mapOf("peg" to it, "isTree" to isTree(it), "driven" to i, "hit" to (i == 2 && isTree(it))) }; if (!isTree(it)) break } // trace
    return isTree(startPoint + Point(size-rotation, rotation))
            && isTree(startPoint + Point(size - 2*rotation, size))
            && isTree(startPoint + Point( - rotation, size - rotation))
}


fun Grid<Place>.rotations(p: Point, size: Int) = maxOf(0, minOf(size - 1, p.x) - maxOf(0, size - (width - p.x)) + 1) // trace
fun Grid<Place>.tilts(p: Point) = (1..height - p.y).sumOf { rotations(p, it) } // trace
fun Grid<Place>.tiltsBefore(p: Point) = treesUpTo(p).sumOf { tilts(it) } - tilts(p) // trace
/** Every tilt the loop tries on `p` from size `size`, rotation `rotation` on, in its order, as `[size, rotation]`. */ // trace
fun Grid<Place>.tiltsFrom(p: Point, size: Int, rotation: Int?) = (size..height - p.y).flatMap { s -> (maxOf(0, s - (width - p.x), if (s == size && rotation != null) rotation else 0)..minOf(s - 1, p.x)).map { listOf(s, it) } } // trace
fun Grid<Place>.closedTilts(p: Point, size: Int, rotation: Int?) = silent { tiltsFrom(p, size, rotation).filter { (s, r) -> treeSquare(p, s, r) } } // trace
fun Grid<Place>.treeRotatedSquares(startPoint: Point): Int {
    begin(startPoint) // trace
    if (!quiet && mode == "compact") step(50) { mapOf("startPoint" to startPoint, "tries" to tiltsBefore(startPoint)) } // trace
    if (!quiet && mode == "compact") step(53) { mapOf("sweep" to closedTilts(startPoint, 1, null), "order" to tiltsFrom(startPoint, 1, null), "tries" to tiltsBefore(startPoint) + tilts(startPoint)) } // trace
    if (!quiet && mode == "compact") step(62) { mapOf("startPoint" to startPoint, "count" to closedTilts(startPoint, 1, null).size) } // trace
    if (!quiet && mode == "batch") step(62) { mapOf("startPoint" to startPoint, "count" to closedTilts(startPoint, 1, null).size, "sweep" to closedTilts(startPoint, 1, null), "batch" to true, "tries" to tiltsBefore(startPoint) + tilts(startPoint)) } // trace
    if (!quiet && mode == "mine") step(50) { mapOf("startPoint" to blockOf(startPoint)) } // trace
    if (!quiet && mode == "mine") step(53) { mapOf("sweep" to closedTilts(startPoint, 1, null).size, "tries" to share(startPoint) { tilts(it) }) } // trace
    if (!quiet && mode == "mine") step(62) { mapOf("startPoint" to blockOf(startPoint), "count" to closedTilts(startPoint, 1, null).size) } // trace
    if (!quiet && mode != "full") finish(startPoint, 40) { trees().sumOf { treeRotatedSquares(it) } } // trace
    if (detail()) step(50) { mapOf("startPoint" to startPoint, "tries" to tiltsBefore(startPoint)) } // trace
    val maxSize = this.height - startPoint.y
    if (detail()) step(51) { mapOf("maxSize" to maxSize) } // trace
    var count = 0
    if (detail()) step(52) { mapOf("count" to count) } // trace
    for (size in 1..maxSize) {
        if (rest()) step(53) { mapOf("sweep" to closedTilts(startPoint, size, null), "order" to tiltsFrom(startPoint, size, null), "tries" to tiltsBefore(startPoint) + tilts(startPoint)) } // trace
        if (detail()) step(53) { mapOf("size" to size) } // trace
        val startRotation = maxOf(0, size - (this.width - startPoint.x))
        if (detail()) step(54) { mapOf("startRotation" to startRotation) } // trace
        val endRotation = minOf(size-1, startPoint.x)
        if (detail()) step(55) { mapOf("endRotation" to endRotation) } // trace
        for (rotation in startRotation .. endRotation) {
            if (rest()) step(53) { mapOf("sweep" to closedTilts(startPoint, size, rotation), "order" to tiltsFrom(startPoint, size, rotation), "tries" to tiltsBefore(startPoint) + tilts(startPoint)) } // trace
            if (detail()) step(56) { mapOf("rotation" to rotation, "tries" to tiltsBefore(startPoint) + (1 until size).sumOf { rotations(startPoint, it) } + rotation - startRotation + 1) } // trace
            if (treeSquare(startPoint, size, rotation)) {
                count++
                if (detail()) step(58) { mapOf("count" to count) } // trace
            }
        }
    }
    if (worked()) step(62) { mapOf("startPoint" to startPoint, "count" to count) } // trace
    if (worked()) finish(startPoint, 40) { trees().sumOf { treeRotatedSquares(it) } } // trace
    return count
}

fun main() = solve(3, version = 2)
