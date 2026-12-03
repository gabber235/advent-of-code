package day10

fun part1(input: String): Int {
    val seen = mutableListOf(input.length)
    trace { seen.add(0) } // trace
    return seen.size
}

fun part2(input: String): Int = TODO()
