package day03

import aoc.Grid
import aoc.Point
import aoc.grid
import aoc.solve

enum class Place {
    Ground,
    Tree,
}

fun Char.toPlace(): Place =
    when (this) {
        '.' -> Place.Ground
        '#' -> Place.Tree
        else -> throw IllegalArgumentException("Could not convert")
    }

fun Grid<Place>.isTree(point: Point) = getOrNull(point) == Place.Tree
// Examples (a few cells) are traced statement by statement, tree after tree, until the input's run (both // trace
// parts) has taken CAP steps and the part has closed a square statement by statement (so every line of // trace
// the part lights); the tree at work then sweeps the squares it has left in one step and counts, and // trace
// every tree begun after that takes three steps (pin, sweep, count), but for the first tree that closes // trace
// a square while the part has not closed one yet. A sweep lists every square it tries, in the code's // trace
// order, and the ones that closed. // trace
// The developer's map is far bigger: its trace keeps five trees, spread evenly over the list, at block // trace
// scale (8 by 8 cells) in three steps, with no cell, row or column of a tree, no running sum and no // trace
// answer. Squares tried show there as a whole percent of the part's total, counted block by block (the // trace
// trees of every block up to the tree's own, each from its block's middle), so no recorded value depends // trace
// on where in its block a tree stands. // trace
// A step that is not one statement of the code (a tree's pin, a sweep, a count) sets the watched values // trace
// it leaves behind to null, so the watch clears them instead of showing a value the stage has moved past. // trace
const val CAP = 200 // trace
var hitSeen = false // trace
var quiet = false // trace
var taken = 0 // trace
var seen: String? = null // trace
var mode = "" // trace
fun Grid<*>.small() = !quiet && width * height <= 100 // trace
fun Grid<*>.mine() = !quiet && width * height > 100 // trace
fun <T> silent(block: () -> T): T { val was = quiet; quiet = true; try { return block() } finally { quiet = was } } // trace
fun step(line: Int, data: () -> Map<String, Any?>) { taken++; trace(line = line) { data() } } // trace
val SQUARE = listOf("maxSize", "it", "size", "places", "isTree(it)") // trace
val TILTED = listOf("maxSize", "count", "size", "main", "size - main", "point2", "point3", "point4", "places", "isTree(it)") // trace
fun gone(names: List<String>, vararg keep: String) = (names - keep.toSet()).associateWith { null } // trace
fun blockOf(p: Point) = Point(p.x / 8, p.y / 8) // trace
fun blockMid(p: Point) = Point(p.x / 8 * 8 + 4, p.y / 8 * 8 + 4) // trace
fun Grid<Place>.blocks() = (0 until (height + 7) / 8).map { by -> (0 until (width + 7) / 8).map { bx -> points.count { it.x / 8 == bx && it.y / 8 == by && this[it] == Place.Tree }.let { n -> if (n <= 2) 0 else if (n <= 4) 1 else if (n <= 6) 2 else 3 } } } // trace
fun Grid<Place>.trees() = findAll(Place.Tree) // trace
fun Grid<Place>.treesUpTo(p: Point) = trees().let { it.subList(0, it.indexOf(p) + 1) } // trace
fun Grid<Place>.sampled(p: Point) = trees().let { all -> val k = maxOf(1, all.size / 5); val i = all.indexOf(p); i % k == k / 2 && i / k < 5 } // trace
fun Grid<Place>.share(p: Point, tries: (Point) -> Int) = (100L * trees().filter { compareValuesBy(blockOf(it), blockOf(p), Point::y, Point::x) <= 0 }.sumOf { tries(blockMid(it)).toLong() } / maxOf(1L, trees().sumOf { tries(blockMid(it)).toLong() })).toInt() // trace
fun Grid<Place>.maxSquare(p: Point) = minOf(width - p.x, height - p.y) // trace
fun Grid<Place>.maxTilted(p: Point) = maxOf(width - p.x, height - p.y) // trace
fun Grid<Place>.begin(p: Point, closes: () -> Boolean) { if (!quiet) mode = when { mine() -> if (sampled(p)) "mine" else ""; taken < CAP || (!hitSeen && closes()) -> "full"; else -> "compact" } } // trace
fun detail() = !quiet && mode == "full" // trace
/** Whether the tree at work stops its statements here and sweeps the rest ("rest" from then on). */ // trace
fun cut() = detail() && taken >= CAP && hitSeen // trace
/** Whether the tree at work counts and returns as traced: statement by statement, or after its sweep. */ // trace
fun working() = !quiet && (mode == "full" || mode == "rest") // trace
fun Grid<Place>.finish(p: Point, line: Int, sum: () -> Int) { if (!quiet && p == trees().last()) step(line) { mapOf("sumOf { ... }" to if (small()) silent(sum) else null) } } // trace
fun Grid<Place>.parsed(input: String, parse: Int, find: Int) { // trace
    if (input != seen) { seen = input; taken = 0 } // trace
    hitSeen = false // trace
    if (small()) points.forEachIndexed { i, p -> step(parse) { mapOf("input" to input, "ch" to input.lines()[p.y][p.x], "ch.toPlace()" to this[p], "grid" to mapOf("w" to width, "h" to height, "rows" to input.lines(), "n" to i + 1)) } } // trace
    else for (rows in (20 until height step 20) + height) step(parse) { mapOf("grid" to mapOf("w" to width, "h" to height, "block" to 8, "blocks" to blocks(), "rows" to rows)) } // trace
    val trees = trees() // trace
    if (small()) trees.indices.forEach { i -> step(find) { mapOf("grid.findAll(Place.Tree)" to trees.take(i + 1)) } } // trace
    else for (k in 1..5) step(find) { mapOf("grid.findAll(Place.Tree)" to trees.size * k / 5) } // trace
} // trace
fun Grid<Place>.triedBefore(p: Point) = treesUpTo(p).sumOf { maxSquare(it) } - maxSquare(p) // trace
fun Grid<Place>.closedSizes(p: Point, from: Int) = silent { (from..maxSquare(p)).filter { treeSquare(p, it) } } // trace

fun Grid<Place>.treeSquare(
    startPoint: Point,
    size: Int,
): Boolean {
    if (cut()) { step(38) { gone(SQUARE) + mapOf("sweep" to closedSizes(startPoint, size), "order" to (size..maxSquare(startPoint)).toList(), "tries" to triedBefore(startPoint) + maxSquare(startPoint)) }; mode = "rest" } // trace
    if (detail()) step(38) { mapOf("it" to size, "tries" to triedBefore(startPoint) + size) } // trace
    val places =
        buildList {
        if (detail()) step(26) { mapOf("size" to size, "places" to toList()) } // trace
            add(startPoint)
        if (detail()) step(28) { mapOf("places" to toList()) } // trace
            add(startPoint + Point(size, 0))
        if (detail()) step(29) { mapOf("places" to toList()) } // trace
            add(startPoint + Point(0, size))
        if (detail()) step(30) { mapOf("places" to toList()) } // trace
            add(startPoint + Point(size, size))
        if (detail()) step(31) { mapOf("places" to toList()) } // trace
        }
    if (detail()) for ((i, it) in places.withIndex()) { step(33) { mapOf("it" to it, "isTree(it)" to isTree(it), "driven" to i, "hit" to (i == places.size - 1 && isTree(it))) }; if (i == places.size - 1 && isTree(it)) hitSeen = true; if (!isTree(it)) break } // trace
    if (working() && size == maxSquare(startPoint)) step(38) { gone(SQUARE) + mapOf("startPoint" to startPoint, "count" to closedSizes(startPoint, 1).size) } // trace
    if (working() && size == maxSquare(startPoint)) finish(startPoint, 43) { trees().sumOf { treeSquares(it) } } // trace
    return places.all { this.isTree(it) }
}

fun Grid<Place>.treeSquares(startPoint: Point): Int {
    begin(startPoint) { closedSizes(startPoint, 1).isNotEmpty() } // trace
    if (!quiet && mode == "compact") step(36) { gone(SQUARE) + mapOf("startPoint" to startPoint, "tries" to triedBefore(startPoint)) } // trace
    if (!quiet && mode == "compact") step(38) { gone(SQUARE) + mapOf("sweep" to closedSizes(startPoint, 1), "order" to (1..maxSquare(startPoint)).toList(), "tries" to triedBefore(startPoint) + maxSquare(startPoint)) } // trace
    if (!quiet && mode == "compact") step(38) { gone(SQUARE) + mapOf("startPoint" to startPoint, "count" to closedSizes(startPoint, 1).size) } // trace
    if (!quiet && mode == "mine") step(36) { gone(SQUARE) + mapOf("startPoint" to blockOf(startPoint)) } // trace
    if (!quiet && mode == "mine") step(38) { gone(SQUARE) + mapOf("sweep" to closedSizes(startPoint, 1).size, "tries" to share(startPoint) { maxSquare(it) }) } // trace
    if (!quiet && mode == "mine") step(38) { gone(SQUARE) + mapOf("startPoint" to blockOf(startPoint), "count" to closedSizes(startPoint, 1).size) } // trace
    if (!quiet && mode != "full") finish(startPoint, 43) { trees().sumOf { treeSquares(it) } } // trace
    if (detail()) step(36) { gone(SQUARE) + mapOf("startPoint" to startPoint, "tries" to triedBefore(startPoint)) } // trace
    val maxSize = minOf(this.width - startPoint.x, this.height - startPoint.y)
    if (detail()) step(37) { mapOf("maxSize" to maxSize) } // trace
    return (1..maxSize).count { treeSquare(startPoint, it) }
}

fun part1(input: String): Any? {
    val grid = input.grid().map { _, ch -> ch.toPlace() }
    grid.parsed(input, 42, 43) // trace
    return grid.findAll(Place.Tree).sumOf { grid.treeSquares(it) }
}

fun part2(input: String): Any? {
    val grid = input.grid().map { _, ch -> ch.toPlace() }
    grid.parsed(input, 47, 48) // trace
    return grid.findAll(Place.Tree).sumOf { grid.treeRotatedSquares(it) }
}

fun Grid<Place>.treeSquare(
    startPoint: Point,
    main: Int,
    cross: Int,
): Boolean {
    val places =
        buildList {
        if (detail()) step(56) { mapOf("places" to toList()) } // trace
            add(startPoint)
        if (detail()) step(58) { mapOf("places" to toList()) } // trace
            val point2 = startPoint + Point(main, cross)
        if (detail()) step(59) { mapOf("point2" to point2) } // trace
            add(point2)
        if (detail()) step(60) { mapOf("places" to toList()) } // trace
            val point3 = point2 + Point(-cross, main)
        if (detail()) step(61) { mapOf("point3" to point3) } // trace
            add(point3)
        if (detail()) step(62) { mapOf("places" to toList()) } // trace
            val point4 = point3 + Point(-main, -cross)
        if (detail()) step(63) { mapOf("point4" to point4) } // trace
            add(point4)
        if (detail()) step(64) { mapOf("places" to toList()) } // trace
        }
    if (detail()) for ((i, it) in places.withIndex()) { step(66) { mapOf("it" to it, "isTree(it)" to isTree(it), "driven" to i, "hit" to (i == places.size - 1 && isTree(it))) }; if (i == places.size - 1 && isTree(it)) hitSeen = true; if (!isTree(it)) break } // trace
    return places.all { this.isTree(it) }
}
fun Grid<Place>.tilts(p: Point) = maxTilted(p).let { it * (it + 1) / 2 } // trace
fun Grid<Place>.tiltsBefore(p: Point) = treesUpTo(p).sumOf { tilts(it) } - tilts(p) // trace
/** Every tilt the loop tries on `p` from size `size`, tilt `main` on, in its order, as `[size, main]`. */ // trace
fun Grid<Place>.tiltsFrom(p: Point, size: Int, main: Int) = (size..maxTilted(p)).flatMap { s -> ((if (s == size) main else 1)..s).map { listOf(s, it) } } // trace
fun Grid<Place>.closedTilts(p: Point, size: Int, main: Int) = silent { tiltsFrom(p, size, main).filter { (s, m) -> treeSquare(p, m, s - m) } } // trace

fun Grid<Place>.treeRotatedSquares(startPoint: Point): Int {
    begin(startPoint) { closedTilts(startPoint, 1, 1).isNotEmpty() } // trace
    if (!quiet && mode == "compact") step(69) { gone(TILTED) + mapOf("startPoint" to startPoint, "tries" to tiltsBefore(startPoint)) } // trace
    if (!quiet && mode == "compact") step(72) { gone(TILTED) + mapOf("sweep" to closedTilts(startPoint, 1, 1), "order" to tiltsFrom(startPoint, 1, 1), "tries" to tiltsBefore(startPoint) + tilts(startPoint)) } // trace
    if (!quiet && mode == "compact") step(79) { gone(TILTED, "count") + mapOf("startPoint" to startPoint, "count" to closedTilts(startPoint, 1, 1).size) } // trace
    if (!quiet && mode == "mine") step(69) { gone(TILTED) + mapOf("startPoint" to blockOf(startPoint)) } // trace
    if (!quiet && mode == "mine") step(72) { gone(TILTED) + mapOf("sweep" to closedTilts(startPoint, 1, 1).size, "tries" to share(startPoint) { tilts(it) }) } // trace
    if (!quiet && mode == "mine") step(79) { gone(TILTED, "count") + mapOf("startPoint" to blockOf(startPoint), "count" to closedTilts(startPoint, 1, 1).size) } // trace
    if (!quiet && mode != "full") finish(startPoint, 48) { trees().sumOf { treeRotatedSquares(it) } } // trace
    if (detail()) step(69) { gone(TILTED) + mapOf("startPoint" to startPoint, "tries" to tiltsBefore(startPoint)) } // trace
    val maxSize = maxOf(this.width - startPoint.x, this.height - startPoint.y)
    if (detail()) step(70) { mapOf("maxSize" to maxSize) } // trace
    var count = 0
    if (detail()) step(71) { mapOf("count" to count) } // trace
    for (size in 1..maxSize) {
        if (detail()) step(72) { mapOf("size" to size) } // trace
        for (main in 1..size) {
            if (cut()) { step(72) { gone(TILTED, "count") + mapOf("sweep" to closedTilts(startPoint, size, main), "order" to tiltsFrom(startPoint, size, main), "tries" to tiltsBefore(startPoint) + tilts(startPoint)) }; mode = "rest" } // trace
            if (detail()) step(73) { mapOf("main" to main, "tries" to tiltsBefore(startPoint) + size * (size - 1) / 2 + main) } // trace
            if (detail()) step(74) { mapOf("size - main" to size - main) } // trace
            if (treeSquare(startPoint, main, size - main)) {
                count++
                if (detail()) step(75) { mapOf("count" to count) } // trace
            }
        }
    }
    if (working()) step(79) { gone(TILTED, "count") + mapOf("startPoint" to startPoint, "count" to count) } // trace
    if (working()) finish(startPoint, 48) { trees().sumOf { treeRotatedSquares(it) } } // trace
    return count
}

fun main() = solve(3)
