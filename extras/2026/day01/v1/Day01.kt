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
// code in 50 and one sorted entry in 25 are shown (`every`), and always the last of each. A map is // trace
// recorded as its entries in map order (`[key, count]`), since a JSON object would sort its number keys. // trace
fun chain(input: String, at: Int, name: String, sort: (List<Map.Entry<Int, Int>>) -> List<Map.Entry<Int, Int>>) { // trace
    val example = small(input) // trace
    val codes = input.lineSequence().toList() // trace
    val counts = LinkedHashMap<Int, Int>() // trace
    // The chain's first step only takes the input, so nothing is read before the input is on screen. // trace
    trace(line = at) { mapOf("input" to input.takeIf { example }) } // trace
    codes.forEachIndexed { k, it -> // trace
        counts.merge(it.toInt(), 1, Int::plus) // trace
        val every = if (k == codes.lastIndex) 1 else 50 // trace
        trace(line = at, every = every) { if (example) mapOf("input" to input, "it" to it, "lineSequence()" to codes.take(k + 1)) else mapOf("it" to null, "lineSequence()" to k + 1, "lines" to codes.size) } // trace
        trace(line = at + 1, every = every) { if (example) mapOf("it.toInt()" to it.toInt(), "map { it.toInt() }" to codes.take(k + 1).map(String::toInt)) else mapOf("it.toInt()" to null, "map { it.toInt() }" to k + 1) } // trace
        trace(line = at + 2, every = every) { if (example) mapOf("it" to it.toInt(), "groupingBy { it }" to it.toInt()) else mapOf("groupingBy { it }" to k + 1) } // trace
        trace(line = at + 3, every = every) { mapOf("eachCount()" to if (example) counts.entries.map { listOf(it.key, it.value) } else counts.values.toList()) } // trace
    } // trace
    val entries = counts.entries.toList() // trace
    trace(line = at + 4) { mapOf("entries" to pairs(entries, example)) } // trace
    val sorted = sort(entries) // trace
    sorted.forEachIndexed { k, e -> // trace
        trace(line = at + 5, every = if (k == sorted.lastIndex) 1 else 25) { mapOf("it.value" to e.value, name to pairs(sorted.take(k + 1), example)) } // trace
    } // trace
    val top = sorted.take(3) // trace
    top.indices.forEach { k -> trace(line = at + 6) { mapOf("take(3)" to pairs(top.take(k + 1), example)) } } // trace
    top.forEachIndexed { k, e -> trace(line = at + 7) { if (example) mapOf("it.key" to e.key, "map { it.key }" to top.take(k + 1).map { it.key }) else mapOf("it.key" to null, "map { it.key }" to k + 1) } } // trace
    val keys = top.map { it.key } // trace
    // `last` marks the reduce's last fold, the finish of the part, so the replay holds on it. // trace
    keys.drop(1).foldIndexed(keys[0]) { k, acc, i -> // trace
        trace(line = at + 8) { (if (example) mapOf("acc" to acc, "i" to i, "acc * i" to acc * i) else mapOf("acc" to null, "i" to null, "acc * i" to null)) + ("last" to (k == keys.size - 2)) } // trace
        acc * i // trace
    } // trace
} // trace

fun part1(input: String): Any? =
    input
        .also { s -> chain(s, 7, "sortedByDescending { it.value }") { it.sortedByDescending { e -> e.value } } } // trace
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
        .also { s -> chain(s, 19, "sortedBy { it.value }") { it.sortedBy { e -> e.value } } } // trace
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
