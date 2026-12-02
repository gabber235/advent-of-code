package day12

import aoc.*

fun part1(input: String): Int {
    val numbers = input.lines().map { it.toInt() }
    trace(line = 5) { mapOf("count" to numbers.size) } // trace
    var sum = 0
    for (n in numbers) {
        sum += n
        trace( // trace
            every = 2, // trace
        ) { mapOf("digit" to n % 10, "at" to Point(n % 10, 0)) } // trace
    }
    return sum
}

fun part2(input: String): Int {
    trace { listOf(input.lines().size) } // trace
    return input.lines().maxOf { it.toInt() }
}
