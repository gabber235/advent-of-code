package day01.v2

import aoc.section
import aoc.solve
// An input this short is an example: traced statement by statement, codes and answers shown. A longer one is // trace
// the developer's: no codes, no keys and no products, only counts (which say nothing of the answer without // trace
// their keys). There one code in 40 is shown while counting, and in the top 3 every entry that changes a car // trace
// with one in 50 of the others. A map is recorded as its entries in map order (`[key, count]`), since a // trace
// JSON object would sort its number keys. `last` marks the product's last fold, the finish of the part. // trace
fun small(input: String) = input.length <= 200 // trace
fun hidden(targets: IntArray, example: Boolean): List<Int?> = if (example) targets.toList() else targets.map { if (it == -1) -1 else null } // trace

const val SIZE = 3

inline fun solve(
    input: String,
    start: Int,
    compare: (Int, Int) -> Boolean,
): Int {
    val example = small(input) // trace
    val counts =
        section("count") {
            val counts = mutableMapOf<Int, Int>()
            trace(line = 15) { mapOf("input" to input.takeIf { example }, "counts" to if (example) counts.entries.map { listOf(it.key, it.value) } else emptyList<Int>()) } // trace
            for (number in input.lineSequence().map { it.toInt() }) {
                trace(line = 16, every = 40) { mapOf("number" to number.takeIf { example }) } // trace
                counts.compute(number) { _, v -> if (v == null) 1 else v + 1 }
                trace(line = 17, every = 40) { mapOf("v" to (counts.getValue(number) - 1).takeIf { it > 0 }, "counts" to if (example) counts.entries.map { listOf(it.key, it.value) } else counts.values.toList()) } // trace
            }
            trace(line = 19) { mapOf("counts" to if (example) counts.entries.map { listOf(it.key, it.value) } else counts.values.toList()) } // trace
            counts
        }

    val targets = IntArray(SIZE) { -1 }
    val targetCounts = IntArray(SIZE) { start }
    trace(line = 22) { mapOf("targets" to targets.toList()) } // trace
    trace(line = 23) { mapOf("targetCounts" to targetCounts.toList()) } // trace

    section("top $SIZE") {
        for ((key, value) in counts) {
            val every = if (example || compare(value, targetCounts[0])) 1 else 50 // trace
            trace(line = 26, every = every) { mapOf("key" to key.takeIf { example }, "value" to value) } // trace
            for (i in 0 until SIZE) {
                trace(line = 27, every = every) { mapOf("i" to i) } // trace
                trace(line = 28, every = every) { mapOf("targetCounts[i]" to targetCounts[i], "compare(value, targetCounts[i])" to compare(value, targetCounts[i])) } // trace
                if (!compare(value, targetCounts[i])) break
                if (i > 0) {
                    targets[i - 1] = targets[i]
                    trace(line = 30) { mapOf("targets" to hidden(targets, example)) } // trace
                    targetCounts[i - 1] = targetCounts[i]
                    trace(line = 31) { mapOf("targetCounts" to targetCounts.toList()) } // trace
                }
                targets[i] = key
                trace(line = 33) { mapOf("targets" to hidden(targets, example)) } // trace
                targetCounts[i] = value
                trace(line = 34) { mapOf("targetCounts" to targetCounts.toList()) } // trace
            }
        }
    }

    run { var acc = targets[0]; for (k in 1 until SIZE) { val i = targets[k]; trace(line = 39) { (if (example) mapOf("acc" to acc, "i" to i, "acc * i" to acc * i) else mapOf("acc" to null, "i" to null, "acc * i" to null)) + ("last" to (k == SIZE - 1)) }; acc *= i } } // trace
    return targets.reduce { acc, i -> acc * i }
}

fun part1(input: String): Any? = solve(input, -1) { a, b -> a > b }

fun part2(input: String): Any? = solve(input, 1000) { a, b -> a < b }

fun main() = solve(1, version = 2)
