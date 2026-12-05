package day01.v3

import aoc.section
import aoc.solve
import aoc.swap
import com.google.common.collect.Range.downTo

const val SIZE = 3

fun part1(input: String): Any? {
    val lines = input.count { it == '\n' }
    val numbers = input.lineSequence().map { line -> line.toInt() }
    val targets = IntArray(lines) { -1 }
    val targetCounts = IntArray(lines) { 0 }

    section("counting + ordering") {
        for (number in numbers) {
            for (i in targets.indices) {
                val target = targets[i]
                if (target == -1) {
                    targets[i] = number
                    targetCounts[i] = 1
                    break
                }
                if (number != target) continue
                targetCounts[i] += 1
                for (j in i downTo 1) {
                    val current = targetCounts[j]
                    val previous = targetCounts[j - 1]
                    if (previous >= current) break
                    targets.swap(j - 1, j)
                    targetCounts.swap(j - 1, j)
                }
                break
            }
        }
    }

    var result = 1
    for (i in 0 until SIZE) {
        result *= targets[i]
    }
    return result
}

fun part2(input: String): Any? {
    val lines = input.count { it == '\n' }
    val numbers = input.lineSequence().map { line -> line.toInt() }
    val targets = IntArray(lines) { -1 }
    val targetCounts = IntArray(lines) { 0 }

    section("counting + ordering") {
        for (number in numbers) {
            for (i in targets.indices) {
                val target = targets[i]
                if (target == -1) {
                    targets[i] = number
                    targetCounts[i] = 1
                    break
                }
                if (number != target) continue
                targetCounts[i] += 1
                for (j in i downTo 1) {
                    val current = targetCounts[j]
                    val previous = targetCounts[j - 1]
                    if (previous >= current) break
                    targets.swap(j - 1, j)
                    targetCounts.swap(j - 1, j)
                }
                break
            }
        }
    }

    var result = 1
    for (i in targets.indices) {
        if (targetCounts[i] > 0) continue
        for (j in i - 1 downTo i - SIZE) {
            result *= targets[j]
        }
        break
    }
    return result
}

fun main() = solve(1, version = 3)
