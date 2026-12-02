package day12

import aoc.*

fun part1(input: String): Int {
    val numbers = input.lines().map { it.toInt() }
    var sum = 0
    for (n in numbers) {
        sum += n
    }
    return sum
}

fun part2(input: String): Int {
    return input.lines().maxOf { it.toInt() }
}
