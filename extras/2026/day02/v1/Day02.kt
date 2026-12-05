package day02

import aoc.*

enum class Color(
    val letter: Char,
) {
    RED('r'),
    ORANGE('o'),
    YELLOW('y'),
    GREEN('g'),
    BLUE('b'),
    VIOLET('v'),
}

fun Char.toColor(): Color = Color.entries.first { it.letter == this }

fun Color.distance(next: Color): Int {
    val diff = next.ordinal - this.ordinal
    if (diff > 0) return diff
    return diff + Color.entries.size
}
// An input this long or shorter is an example: traced in full. A longer one is the developer's: // trace
// no letters, and counts only as a share of the input in percent, since the exact counts give part 2's answer. // trace
fun small(input: String) = input.length <= 40 // trace
fun shares(counts: Map<Color, Int>, of: Int) = counts.mapValues { (_, n) -> maxOf(1, n * 100 / of) } // trace

fun part1(input: String): Any? {
    val program = input.map { it.toColor() }
    if (small(input)) input.forEachIndexed { i, it -> trace(line = 25) { mapOf("input" to input, "it" to it, "it.toColor()" to it.toColor(), "program" to program.take(i + 1)) } } // trace
    else for (i in (100 until program.size step 100) + program.size) trace(line = 25) { mapOf("program" to i) } // trace

    var current = Color.RED
    var distance = 0
    for (color in program) {
        trace(line = 29, every = 20) { mapOf("current" to current, "color" to color, "distance" to distance) } // trace
        distance += current.distance(color)
        trace(line = 30, every = 20) { mapOf("current.distance(color)" to current.distance(color), "distance" to distance) } // trace
        current = color
        trace(line = 31, every = 20) { mapOf("current" to current) } // trace
    }
    trace(line = 33) { mapOf("distance" to distance.takeIf { small(input) }) } // trace
    return distance
}

fun part2(input: String): Any? {
    val program =
        input
            .map { it.toColor() }
            .groupingBy { it }
            .eachCount()
            .toMutableMap()
    if (small(input)) input.forEachIndexed { i, it -> trace(line = 37) { mapOf("input" to input, "program" to input.take(i + 1).map { c -> c.toColor() }.groupingBy { c -> c }.eachCount()) } } // trace
    else trace(line = 37) { mapOf("program" to shares(program, input.length)) } // trace

    var current = Color.RED
    var distance = 0

    while (program.isNotEmpty()) {
        val nextColor = program.maxBy { current.distance(it.key) }
        trace(line = 48, every = 20) { mapOf("current" to current, "nextColor" to nextColor.key, "distance" to distance, "current.distance(it.key)" to program.keys.associateWith { current.distance(it) }) } // trace
        distance += current.distance(nextColor.key)
        trace(line = 49, every = 20) { mapOf("current.distance(nextColor.key)" to current.distance(nextColor.key), "distance" to distance) } // trace
        current = nextColor.key
        trace(line = 50, every = 20) { mapOf("current" to current) } // trace
        program.computeIfPresent(nextColor.key) { _, v -> (v - 1).takeIf { it > 0 } }
        trace(line = 51, every = 20) { mapOf("program" to if (small(input)) program.toMap() else shares(program, input.length)) } // trace
    }
    trace(line = 53) { mapOf("distance" to distance.takeIf { small(input) }) } // trace
    return distance
}

fun main() = solve(2)
