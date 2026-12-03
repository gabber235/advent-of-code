package day01

import aoc.solve
// An input this short is an example: traced item by item, codes and answers shown. A longer one is the // trace
// developer's: no codes, no keys and no products; only how far each stage got and the counts, which say // trace
// nothing of the answer without their keys. // trace
fun small(input: String) = input.length <= 200 // trace
fun pairs(entries: List<Map.Entry<Int, Int>>, example: Boolean) = if (example) entries.map { listOf(it.key, it.value) } else entries.map { it.value } // trace
// The chain on lines `at` to `at + 8`, run again stage by stage the way the lazy sequence runs it: each // trace
// code through `lineSequence`, `map`, `groupingBy` and `eachCount` in turn, then each later stage over // trace
// its whole collection. `sort` is the chain's own sort and `name` its text. On the developer's input one // trace
// code in 50 and one sorted entry in 25 are shown. // trace
fun chain(input: String, at: Int, name: String, sort: (List<Map.Entry<Int, Int>>) -> List<Map.Entry<Int, Int>>) { // trace
    val example = small(input) // trace
    val codes = input.lineSequence().toList() // trace
    val counts = LinkedHashMap<Int, Int>() // trace
    codes.forEachIndexed { k, it -> // trace
        counts.merge(it.toInt(), 1, Int::plus) // trace
        if (example || k % 50 == 49 || k == codes.lastIndex) { // trace
            trace(line = at) { if (example) mapOf("input" to input, "it" to it, "lineSequence()" to codes.take(k + 1)) else mapOf("it" to null, "lineSequence()" to k + 1, "lines" to codes.size) } // trace
            trace(line = at + 1) { if (example) mapOf("it.toInt()" to it.toInt(), "map { it.toInt() }" to codes.take(k + 1).map(String::toInt)) else mapOf("it.toInt()" to null, "map { it.toInt() }" to k + 1) } // trace
            trace(line = at + 2) { if (example) mapOf("it" to it.toInt(), "groupingBy { it }" to it.toInt()) else mapOf("groupingBy { it }" to k + 1) } // trace
            trace(line = at + 3) { mapOf("eachCount()" to if (example) counts.toMap() else counts.values.toList()) } // trace
        } // trace
    } // trace
    val entries = counts.entries.toList() // trace
    trace(line = at + 4) { mapOf("entries" to pairs(entries, example)) } // trace
    val sorted = sort(entries) // trace
    sorted.forEachIndexed { k, e -> // trace
        if (example || k % 25 == 24 || k == sorted.lastIndex) trace(line = at + 5) { mapOf("it.value" to e.value, name to pairs(sorted.take(k + 1), example)) } // trace
    } // trace
    val top = sorted.take(3) // trace
    top.indices.forEach { k -> trace(line = at + 6) { mapOf("take(3)" to pairs(top.take(k + 1), example)) } } // trace
    top.forEachIndexed { k, e -> trace(line = at + 7) { if (example) mapOf("it.key" to e.key, "map { it.key }" to top.take(k + 1).map { it.key }) else mapOf("it.key" to null, "map { it.key }" to k + 1) } } // trace
    val keys = top.map { it.key } // trace
    keys.drop(1).fold(keys[0]) { acc, i -> // trace
        trace(line = at + 8) { if (example) mapOf("acc" to acc, "i" to i, "acc * i" to acc * i) else mapOf("acc" to null, "i" to null, "acc * i" to null) } // trace
        acc * i // trace
    } // trace
} // trace

fun part1(input: String): Any? {
    chain(input, 6, "sortedByDescending { it.value }") { it.sortedByDescending { e -> e.value } } // trace
    return input.lineSequence()
        .map { it.toInt() }
        .groupingBy { it }
        .eachCount()
        .entries
        .sortedByDescending { it.value }
        .take(3)
        .map { it.key }
        .reduce { acc, i -> acc * i }
}

fun part2(input: String): Any? {
    chain(input, 18, "sortedBy { it.value }") { it.sortedBy { e -> e.value } } // trace
    return input.lineSequence()
        .map { it.toInt() }
        .groupingBy { it }
        .eachCount()
        .entries
        .sortedBy { it.value }
        .take(3)
        .map { it.key }
        .reduce { acc, i -> acc * i }
}

fun main() = solve(1)
