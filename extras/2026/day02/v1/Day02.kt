package day02

import aoc.*

enum class Color(val letter: Char) {
    RED('r'),
    ORANGE('o'),
    YELLOW('y'),
    GREEN('g'),
    BLUE('b'),
    VIOLET('v')
}

fun Char.toColor(): Color = Color.entries.first { it.letter == this }
fun Color.distance(next: Color): Int {
    val diff = next.ordinal - this.ordinal
    if (diff > 0) return diff
    return diff + Color.entries.size
}

fun part1(input: String): Any? {
    val program = input.map { it.toColor() }
    trace { mapOf("program" to (program.takeIf { it.size <= 40 } ?: program.size)) } // trace

    var current = Color.RED
    var distance = 0
    for (color in program) {
        trace(line = 27, every = 20) { mapOf("current" to current, "color" to color, "distance" to distance, "current.distance(color)" to current.distance(color)) } // trace
        distance += current.distance(color)
        current = color
    }
    return distance
}

fun part2(input: String): Any? {
    val program = input.map { it.toColor() }.groupingBy { it }.eachCount().toMutableMap()
    trace { mapOf("program" to program.toMap()) } // trace

    var current = Color.RED
    var distance = 0

    while (program.isNotEmpty()) {
        val nextColor = program.maxBy { current.distance(it.key) }
        trace(every = 20) { mapOf("current" to current, "program" to program.toMap(), "nextColor" to nextColor.key, "distance" to distance, "current.distance(it.key)" to program.keys.associateWith { current.distance(it) }) } // trace
        distance += current.distance(nextColor.key)
        current = nextColor.key
        program.computeIfPresent(nextColor.key) { _, v -> (v -1).takeIf { it > 0 } }
        trace(line = 43, every = 20) { mapOf("current" to current, "program" to program.toMap()) } // trace
    }
    return distance
}

fun main() = solve(2)
