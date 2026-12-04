package day04

import aoc.solve

enum class Color {
    RED, ORANGE, YELLOW, GREEN, BLUE, VIOLET
}

fun Char.toColor(): Color? = when (this) {
    'r' -> Color.RED
    'o' -> Color.ORANGE
    'y' -> Color.YELLOW
    'g' -> Color.GREEN
    'b' -> Color.BLUE
    'v' -> Color.VIOLET
    '?' -> null
    else -> throw IllegalArgumentException("Invalid input: '$this'")
}

@JvmInline
value class Barcode(
    val colors: List<Color?>,
)

fun Barcode.minPatternLength(): Int {
    loop@for (size in 1 .. colors.size) {
        val pattern = Array<Color?>(size) { null }
        colors.chunked(size).forEach { slice ->
            slice.withIndex().forEach slice@{ (index, color) ->
                if (color == null) return@slice
                val patternColor = pattern[index]
                if (patternColor == null) {
                    pattern[index] = color
                    return@slice
                }
                if (patternColor != color) {
                    continue@loop
                }
            }
        }
        return size
    }
    throw IllegalStateException("For Barcode `$this` it could not determine pattern length")
}

fun part1(input: String): Int {
    return input.lineSequence()
        .map { line -> Barcode(line.map { it.toColor() }) }
        .sumOf { it.minPatternLength() }
}

fun part2(input: String): Int {
    return Barcode(input.filter { it != '\n' }.map { it.toColor() }).minPatternLength()
}

fun main() = solve(4)
