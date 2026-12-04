package day01

import aoc.solve

fun part1(input: String): Any? =
    input
        .lineSequence()
        .map { it.toInt() }
        .groupingBy { it }
        .eachCount()
        .entries
        .sortedByDescending { it.value }
        .take(3)
        .map { it.key }
        .reduce { acc, i -> acc * i }

fun part2(input: String): Any? =
    input
        .lineSequence()
        .map { it.toInt() }
        .groupingBy { it }
        .eachCount()
        .entries
        .sortedBy { it.value }
        .take(3)
        .map { it.key }
        .reduce { acc, i -> acc * i }

fun main() = solve(1)
