package day01.v3

import aoc.section
import aoc.solve
import aoc.swap
import com.google.common.collect.Range.downTo
// An input this short is an example: every statement traced, codes, arrays and answers shown. A longer one // trace
// is the developer's: no codes, no `targets` and no products. Its `targetCounts` is recorded as runs of equal // trace
// counts (`[count, cars]`, a few pairs, not two thousand cells); without the codes they say nothing of the // trace
// answer. The first four numbers are traced statement by statement, then one number in `every`, each with // trace
// its scan as one step to the car it stops at and the rest of its bubble after the first swap as one step. // trace
// The reading line of each number carries that `every`, so the trace says how it was sampled; the lines // trace
// that follow it are kept exactly when it is (`shown` counts the same way). // trace
fun small(input: String) = input.length <= 200 // trace
fun cars(targetCounts: IntArray, example: Boolean): Any = if (example) targetCounts.toList() else runsOf(targetCounts) // trace
fun runsOf(a: IntArray): List<List<Int>> = buildList { var k = 0; while (k < a.size) { var e = k; while (e < a.size && a[e] == a[k]) e++; add(listOf(a[k], e - k)); k = e } } // trace
fun plates(targets: IntArray, example: Boolean): Any? = if (example) targets.toList() else null // trace

const val SIZE = 3

fun part1(input: String): Any? {
    val example = small(input) // trace
    val lines = input.count { it == '\n' }
    trace(line = 11) { mapOf("input" to input.takeIf { example }) } // trace
    trace(line = 11) { mapOf("input" to input.takeIf { example }, "lines" to lines) } // trace
    val numbers = input.lineSequence().map { line -> line.toInt() }
    trace(line = 12) { mapOf("numbers" to "Sequence") } // trace
    val targets = IntArray(lines) { -1 }
    trace(line = 13) { mapOf("targets" to (plates(targets, example) ?: lines)) } // trace
    val targetCounts = IntArray(lines) { 0 }
    trace(line = 14) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace

    section("counting + ordering") {
        var seen = 0 // trace
        for (number in numbers) {
            val detail = example || seen < 4 // trace
            val shown = detail || (seen - 4) % 50 == 0 // trace
            seen++ // trace
            trace(line = 17, every = if (detail) 1 else 50) { mapOf("number" to number.takeIf { example }, "read" to seen) } // trace
            for (i in targets.indices) {
                val stops = targets[i] == -1 || targets[i] == number // trace
                if (shown && (detail || stops)) trace(line = 18) { mapOf("i" to i) } // trace
                val target = targets[i]
                if (shown && (detail || stops)) trace(line = 19) { mapOf("target" to target.takeIf { example || it == -1 }) } // trace
                if (shown && (detail || stops)) trace(line = 20) { mapOf("target == -1" to (target == -1)) } // trace
                if (target == -1) {
                    targets[i] = number
                    if (shown) trace(line = 21) { mapOf("targets" to plates(targets, example), "i" to i) } // trace
                    targetCounts[i] = 1
                    if (shown) trace(line = 22) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                    break
                }
                if (shown && (detail || stops)) trace(line = 25) { mapOf("number != target" to (number != target)) } // trace
                if (number != target) continue
                targetCounts[i] += 1
                if (shown) trace(line = 26) { mapOf("targetCounts" to cars(targetCounts, example), "targetCounts[i]" to targetCounts[i]) } // trace
                var swaps = 0 // trace
                var at = i // trace
                for (j in i downTo 1) {
                    val full = detail || swaps == 0 // trace
                    if (shown && full) trace(line = 27) { mapOf("j" to j) } // trace
                    val current = targetCounts[j]
                    if (shown && full) trace(line = 28) { mapOf("current" to current) } // trace
                    val previous = targetCounts[j - 1]
                    if (shown && full) trace(line = 29) { mapOf("previous" to previous) } // trace
                    if (shown && !full && previous >= current && swaps > 1) trace(line = 31) { mapOf("j" to j, "from" to i - 1, "targets" to plates(targets, example)) } // trace
                    if (shown && !full && previous >= current && swaps > 1) trace(line = 32) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                    if (shown && (full || previous >= current)) trace(line = 30) { mapOf("j" to j, "current" to current, "previous" to previous, "previous >= current" to (previous >= current)) } // trace
                    if (previous >= current) break
                    targets.swap(j - 1, j)
                    if (shown && full) trace(line = 31) { mapOf("j" to j, "targets" to plates(targets, example)) } // trace
                    targetCounts.swap(j - 1, j)
                    if (shown && full) trace(line = 32) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                    swaps++ // trace
                    at = j - 1 // trace
                }
                if (shown && !detail && swaps > 1 && at == 0) trace(line = 31) { mapOf("j" to 1, "from" to i - 1, "targets" to plates(targets, example)) } // trace
                if (shown && !detail && swaps > 1 && at == 0) trace(line = 32) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                break
            }
        }
    }

    var result = 1
    // The counting loop's `i` is out of scope here: "·" tells the watch to show it unset until line 40. // trace
    trace(line = 39) { mapOf("result" to result, "i" to "·") } // trace
    for (i in 0 until SIZE) {
        trace(line = 40) { mapOf("i" to i) } // trace
        result *= targets[i]
        trace(line = 41) { mapOf("result" to result.takeIf { example }, "targets[i]" to targets[i].takeIf { example }) } // trace
    }
    trace(line = 43) { mapOf("result" to result.takeIf { example }) } // trace
    return result
}

fun part2(input: String): Any? {
    val example = small(input) // trace
    val lines = input.count { it == '\n' }
    trace(line = 47) { mapOf("input" to input.takeIf { example }) } // trace
    trace(line = 47) { mapOf("input" to input.takeIf { example }, "lines" to lines) } // trace
    val numbers = input.lineSequence().map { line -> line.toInt() }
    trace(line = 48) { mapOf("numbers" to "Sequence") } // trace
    val targets = IntArray(lines) { -1 }
    trace(line = 49) { mapOf("targets" to (plates(targets, example) ?: lines)) } // trace
    val targetCounts = IntArray(lines) { 0 }
    trace(line = 50) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace

    section("counting + ordering") {
        var seen = 0 // trace
        for (number in numbers) {
            val detail = example || seen < 4 // trace
            val shown = detail || (seen - 4) % 100 == 0 // trace
            seen++ // trace
            trace(line = 53, every = if (detail) 1 else 100) { mapOf("number" to number.takeIf { example }, "read" to seen) } // trace
            for (i in targets.indices) {
                val stops = targets[i] == -1 || targets[i] == number // trace
                if (shown && (detail || stops)) trace(line = 54) { mapOf("i" to i) } // trace
                val target = targets[i]
                if (shown && (detail || stops)) trace(line = 55) { mapOf("target" to target.takeIf { example || it == -1 }) } // trace
                if (shown && (detail || stops)) trace(line = 56) { mapOf("target == -1" to (target == -1)) } // trace
                if (target == -1) {
                    targets[i] = number
                    if (shown) trace(line = 57) { mapOf("targets" to plates(targets, example), "i" to i) } // trace
                    targetCounts[i] = 1
                    if (shown) trace(line = 58) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                    break
                }
                if (shown && (detail || stops)) trace(line = 61) { mapOf("number != target" to (number != target)) } // trace
                if (number != target) continue
                targetCounts[i] += 1
                if (shown) trace(line = 62) { mapOf("targetCounts" to cars(targetCounts, example), "targetCounts[i]" to targetCounts[i]) } // trace
                var swaps = 0 // trace
                var at = i // trace
                for (j in i downTo 1) {
                    val full = detail || swaps == 0 // trace
                    if (shown && full) trace(line = 63) { mapOf("j" to j) } // trace
                    val current = targetCounts[j]
                    if (shown && full) trace(line = 64) { mapOf("current" to current) } // trace
                    val previous = targetCounts[j - 1]
                    if (shown && full) trace(line = 65) { mapOf("previous" to previous) } // trace
                    if (shown && !full && previous >= current && swaps > 1) trace(line = 67) { mapOf("j" to j, "from" to i - 1, "targets" to plates(targets, example)) } // trace
                    if (shown && !full && previous >= current && swaps > 1) trace(line = 68) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                    if (shown && (full || previous >= current)) trace(line = 66) { mapOf("j" to j, "current" to current, "previous" to previous, "previous >= current" to (previous >= current)) } // trace
                    if (previous >= current) break
                    targets.swap(j - 1, j)
                    if (shown && full) trace(line = 67) { mapOf("j" to j, "targets" to plates(targets, example)) } // trace
                    targetCounts.swap(j - 1, j)
                    if (shown && full) trace(line = 68) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                    swaps++ // trace
                    at = j - 1 // trace
                }
                if (shown && !detail && swaps > 1 && at == 0) trace(line = 67) { mapOf("j" to 1, "from" to i - 1, "targets" to plates(targets, example)) } // trace
                if (shown && !detail && swaps > 1 && at == 0) trace(line = 68) { mapOf("targetCounts" to cars(targetCounts, example)) } // trace
                break
            }
        }
    }

    var result = 1
    trace(line = 75) { mapOf("result" to result, "i" to "·", "j" to "·") } // trace
    for (i in targets.indices) {
        val pass = example || i % 25 == 0 || targetCounts[i] == 0 // trace
        trace(line = 76, every = if (targetCounts[i] == 0) 1 else 25) { mapOf("i" to i) } // trace
        if (pass) trace(line = 77) { mapOf("targetCounts[i]" to targetCounts[i], "targetCounts[i] > 0" to (targetCounts[i] > 0)) } // trace
        if (targetCounts[i] > 0) continue
        for (j in i - 1 downTo i - SIZE) {
            trace(line = 78) { mapOf("j" to j) } // trace
            result *= targets[j]
            trace(line = 79) { mapOf("result" to result.takeIf { example }, "targets[j]" to targets[j].takeIf { example }) } // trace
        }
        break
    }
    trace(line = 83) { mapOf("result" to result.takeIf { example }) } // trace
    return result
}

fun main() = solve(1, version = 3)
