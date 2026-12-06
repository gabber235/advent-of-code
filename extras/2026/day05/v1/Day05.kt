// The solution imports `aoc.harness.Traces.step` (unused), which is internal to the main source set; the traced copy // trace
// compiles in its own source set, where that import is an error. Remove these lines once the solution drops the import. // trace
@file:Suppress("INVISIBLE_REFERENCE") // trace
package day05

import aoc.*
import aoc.harness.Traces.step
import arrow.core.compareTo
import me.alllex.parsus.parser.Grammar
import me.alllex.parsus.parser.Parser
import me.alllex.parsus.parser.map
import me.alllex.parsus.parser.or
import me.alllex.parsus.parser.times
import me.alllex.parsus.parser.unaryMinus
import me.alllex.parsus.parser.zeroOrMore
import me.alllex.parsus.token.literalToken
import me.alllex.parsus.token.regexToken
import java.time.chrono.JapaneseEra.values
// An input this short is an example: traced value by value, its keys and values shown. A longer one is the // trace
// developer's: its keys are the input and its values lead to the answers, so neither is recorded; only how // trace
// many there are, how many digits the screen lights, which branch ran, and in part 2 a coarse share found. // trace
fun small(input: String) = input.length <= 40 // trace
var example = true // trace
fun key(op: Operation): String = when (op) { // trace
    is Operation.Append -> "${op.value}" // trace
    is Operation.Multiply -> "*${op.value}" // trace
    is Operation.Divide -> "/${op.value}" // trace
    is Operation.ReplaceDigits -> "${op.from}->${op.to}" // trace
    Operation.Octal -> "oct" // trace
    Operation.Backspace -> "bksp" // trace
} // trace
fun kind(op: Operation): String = op::class.simpleName!!.lowercase() // trace
// A key, a value or a set as the replay may show it: itself on an example, nothing (or only its size) on the developer's. // trace
fun label(op: Operation): String? = if (example) key(op) else null // trace
fun kindOf(op: Operation): String? = if (example) kind(op) else null // trace
fun shown(v: Long): Long? = if (example) v else null // trace
fun seen(set: Collection<Long>): Any = if (example) set.toList() else set.size // trace
fun sorted(set: Collection<Long>): Any = if (example) set.sorted() else set.size // trace
// Part 1: which keys play value by value: round 1's first three keys, and on an example round 2's first key too (its // trace
// two values). Every other key is one sweep step after its loop, with what each value turned into. // trace
var keyAt = -1 // trace
var press = true // trace
var fresh = false // trace
var freshFound = false // trace
val sweep = mutableListOf<Map<String, Any?>>() // trace
fun pressed(step: Int, key: Int) = (step == 1 && key < 3) || (example && step == 2 && key == 0) // trace
// Part 2: how each value is checked. LINE plays it line by line (the first value that overflows), // trace
// VALUE in one step (the rest of BFS levels 2 and 3, at most 6 values), CHUNK folds up to 250 values into one step. // trace
// A fan or a chunk runs every key, so `operation` reads as the last key the loop ran. // trace
const val LINE = 0 // trace
const val VALUE = 1 // trace
const val CHUNK = 2 // trace
const val CHUNK_SIZE = 250 // trace
var keys: List<Operation> = emptyList() // trace
var mode = LINE // trace
var checked = 0 // trace
var valued = 0 // trace
var overflowShown = false // trace
var fits = true // trace
val level = HashMap<Long, Int>() // trace
val lit = mutableListOf<Long>() // trace
val fan = mutableListOf<Map<String, Any?>>() // trace
var chunk = 0 // trace
var overflows = 0 // trace
var known = 0 // trace
fun begin2() { mode = LINE; checked = 0; valued = 0; overflowShown = false; level.clear(); level[0] = 0; lit.clear(); fan.clear(); chunk = 0; overflows = 0; known = 0 } // trace
fun modeOf(value: Long, operations: List<Operation>): Int { // trace
    val spills = operations.any { it.apply(value).digitCount() > 4 } // trace
    if (spills && !overflowShown) { overflowShown = true; return LINE } // trace
    if ((level[value] ?: 0) <= 3 && valued < 6){ valued++; return VALUE } // trace
    return CHUNK // trace
} // trace
// The front of the queue as the belt carries it: its first values on an example, nothing on the developer's. // trace
fun belt(checking: ArrayDeque<Long>): Any? = if (example) checking.take(16) else null // trace
// The share found, as the developer's input may show it: a whole percent of the 10,000 numbers the screen can show. // trace
fun size2(found: Set<Long>): Any = if (example) found.size else "${found.size / 100}%" // trace
// On the developer's input the map is 10 by 10 blocks of 10 by 10 numbers, each found in quarter steps (1 is any, 4 over 75). // trace
fun blocks(found: Set<Long>): List<Int> { // trace
    val n = IntArray(100) // trace
    for (v in found) n[(v / 1000).toInt() * 10 + ((v % 100) / 10).toInt()]++ // trace
    return n.map { (it * 4 + 99) / 100 } // trace
} // trace
fun flush(found: Set<Long>, checking: ArrayDeque<Long>) { // trace
    if (chunk == 0) return // trace
    trace(line = 114) { // trace
        mapOf("operation" to label(keys.last()), "checked" to chunk, "overflows" to overflows, "known" to known, "checking.size" to checking.size, "checking" to belt(checking), "foundValues.size" to size2(found)) + // trace
            (if (example) mapOf("lit" to lit.toList()) else mapOf("blocks" to blocks(found))) // trace
    } // trace
    chunk = 0; overflows = 0; known = 0; lit.clear() // trace
} // trace

sealed interface Operation {
    fun apply(input: Long): Long

    data class Append(
        val value: Long,
    ) : Operation {
        val digits = value.digitCount()

        override fun apply(input: Long): Long = input.shiftLeft(digits) + value
    }

    data class Multiply(
        val value: Long,
    ) : Operation {
        override fun apply(input: Long): Long = input * value
    }

    data class Divide(
        val value: Long,
    ) : Operation {
        override fun apply(input: Long): Long = input / value
    }

    data class ReplaceDigits(
        val from: Char,
        val to: Char,
    ) : Operation {
        override fun apply(input: Long): Long = input.toString().replace(from, to).toLong()
    }

    data object Octal : Operation {
        override fun apply(input: Long): Long = input.toOct().toLong()
    }

    data object Backspace : Operation {
        override fun apply(input: Long): Long = input.shiftRight(1)
    }
}

object Ops : Grammar<List<Operation>>() {
    init {
        regexToken("""\s+""", ignored = true)
    }

    val lbr by literalToken("[")
    val rbr by literalToken("]")
    val arrowTok by literalToken("->")
    val multiplyTok by literalToken("*")
    val divideTok by literalToken("/")
    val numTok by regexToken("""\d+""")
    val octalTok by literalToken("oct")
    val backspaceTok by literalToken("bksp")

    val number by numTok map { it.text.toLong() }
    val append by number map { Operation.Append(it) }
    val multiply by -multiplyTok * number map { n -> Operation.Multiply(n) }
    val divide by -divideTok * number map { n -> Operation.Divide(n) }
    val replace by number * -arrowTok * number map { (a, b) ->
        Operation.ReplaceDigits(
            a.toInt().digitToChar(),
            b.toInt().digitToChar(),
        )
    }
    val octal by octalTok map { Operation.Octal }
    val backspace by backspaceTok map { Operation.Backspace }

    val operation by -lbr * (backspace or octal or replace or divide or multiply or append) * -rbr

    override val root: Parser<List<Operation>> by zeroOrMore(operation)
}

fun part1(input: String): Any? {
    val operations = Ops.parseOrThrow(input)
    example = small(input) // trace
    operations.forEachIndexed { i, op -> // trace
        trace(line = 89) { mapOf("operations" to i + 1, "key" to label(op), "kind" to kindOf(op)) + (if (i == 0) mapOf("input" to (if (example) input else null)) else emptyMap()) } // trace
    } // trace

    val foundValues = mutableSetOf<Long>()
    trace(line = 91) { mapOf("foundValues" to sorted(foundValues), "foundValues.size" to 0) } // trace
    var values = setOf<Long>(0)
    trace(line = 92) { mapOf("values" to seen(values), "digits" to 1) } // trace
    for (step in 1..3) {
        trace(line = 93) { mapOf("step" to step) } // trace
        val newValues = mutableSetOf<Long>()
        trace(line = 94) { mapOf("newValues" to seen(newValues)) } // trace
        keyAt = -1 // trace
        for (operation in operations) {
            keyAt++; press = pressed(step, keyAt); sweep.clear() // trace
            if (press) trace(line = 95) { mapOf("operation" to label(operation), "key" to keyAt, "kind" to kindOf(operation)) } // trace
            for (value in values) {
                if (press) trace(line = 96) { mapOf("value" to shown(value), "at" to values.indexOf(value), "digits" to value.digitCount()) } // trace
                val newValue = operation.apply(value)
                if (press) trace(line = 97) { mapOf("newValue" to shown(newValue), "digits" to newValue.digitCount()) } // trace
                fresh = newValue !in newValues; freshFound = newValue !in foundValues // trace
                newValues += newValue
                if (press) trace(line = 98) { mapOf("newValues" to seen(newValues), "added" to fresh) } // trace
                foundValues += newValue
                if (press) trace(line = 99) { mapOf("foundValues" to sorted(foundValues), "foundValues.size" to foundValues.size, "added" to freshFound) } // trace
                if (!press) sweep += mapOf("value" to shown(value), "newValue" to shown(newValue), "new" to fresh, "found" to freshFound) // trace
            }
            if (!press) trace(line = 95) { // trace
                mapOf("operation" to label(operation), "key" to keyAt, "kind" to kindOf(operation), "sweep" to sweep.toList(), "value" to shown(values.last()), "newValue" to sweep.last()["newValue"]) + // trace
                    mapOf("newValues" to seen(newValues), "foundValues" to sorted(foundValues), "foundValues.size" to foundValues.size) // trace
            } // trace
        }

        values = newValues
        trace(line = 103) { mapOf("values" to seen(values)) } // trace
    }

    trace(line = 106) { mapOf("foundValues.sum()" to (if (example) foundValues.sum() else null)) } // trace
    return foundValues.sum()
}

fun part2(input: String): Any? {
    val operations = Ops.parseOrThrow(input)
    example = small(input); begin2(); keys = operations // trace
    trace(line = 110) { mapOf("operations" to operations.size, "input" to (if (example) input else null)) } // trace

    val foundValues = mutableSetOf<Long>(0)
    trace(line = 112) { mapOf("foundValues.size" to size2(foundValues)) + (if (example) mapOf("lit" to listOf(0L)) else mapOf("blocks" to blocks(foundValues))) } // trace
    val checking = ArrayDeque(foundValues)
    trace(line = 113) { mapOf("checking" to belt(checking), "checking.size" to checking.size) } // trace
    while (checking.isNotEmpty()) {
        mode = modeOf(checking.first(), operations) // trace
        if (mode != CHUNK) flush(foundValues, checking) // trace
        if (mode == LINE) trace(line = 114) { mapOf("checking.size" to checking.size, "checking" to belt(checking)) } // trace
        val value = checking.removeFirst()
        checked++; fan.clear(); fits = true // trace
        if (mode == LINE) trace(line = 115) { mapOf("value" to shown(value), "digits" to value.digitCount(), "checking" to belt(checking), "checking.size" to checking.size) } // trace
        if (mode == CHUNK) chunk++ // trace
        for (operation in operations) {
            if (mode == LINE) trace(line = 116) { mapOf("operation" to label(operation), "key" to operations.indexOf(operation), "kind" to kindOf(operation)) } // trace
            val newValue = operation.apply(value)
            if (mode == LINE) trace(line = 117) { mapOf("newValue" to shown(newValue), "digits" to newValue.digitCount()) } // trace
            fits = newValue.digitCount() <= 4 // trace
            if (mode == LINE) trace(line = 118) { mapOf("newValue.digitCount() > 4" to !fits) } // trace
            if (!fits && mode == VALUE) fan += mapOf("newValue" to shown(newValue), "digits" to newValue.digitCount(), "spill" to true) // trace
            if (!fits && mode == CHUNK) overflows++ // trace
            if (newValue.digitCount() > 4) continue
            if (mode == CHUNK && newValue in foundValues) known++ // trace
            if (mode == VALUE && newValue in foundValues) fan += mapOf("newValue" to shown(newValue), "digits" to newValue.digitCount(), "new" to false) // trace
            if (mode == LINE) trace(line = 119) { mapOf("foundValues.add(newValue)" to (newValue !in foundValues), "foundValues.size" to size2(foundValues + newValue)) + (if (example) mapOf("lit" to listOf(newValue)) else emptyMap()) } // trace
            if (foundValues.add(newValue)) {
                level[newValue] = (level[value] ?: 0) + 1 // trace
                if (mode == CHUNK && example) lit += newValue // trace
                if (mode == VALUE) fan += mapOf("newValue" to shown(newValue), "digits" to newValue.digitCount(), "new" to true) // trace
                checking += newValue
                if (mode == LINE) trace(line = 120) { mapOf("checking" to belt(checking), "checking.size" to checking.size) + (if (!example) mapOf("blocks" to blocks(foundValues)) else emptyMap()) } // trace
            }
        }
        if (mode == VALUE) trace(line = 115) { // trace
            mapOf("operation" to label(operations.last()), "value" to shown(value), "digits" to value.digitCount(), "fan" to fan.toList(), "checking" to belt(checking), "checking.size" to checking.size, "foundValues.size" to size2(foundValues)) + // trace
                (if (example) mapOf("lit" to fan.filter { it["new"] == true }.map { it["newValue"] }) else mapOf("blocks" to blocks(foundValues))) // trace
        } // trace
        if (mode == CHUNK && chunk >= CHUNK_SIZE) flush(foundValues, checking) // trace
    }
    flush(foundValues, checking) // trace

    trace(line = 125) { mapOf("foundValues.sum()" to (if (example) foundValues.sum() else null)) } // trace
    return foundValues.sum()
}

fun main() = solve(5)
