package day11

import aoc.solve
import me.alllex.parsus.parser.Grammar
import me.alllex.parsus.parser.Parser
import me.alllex.parsus.parser.map
import me.alllex.parsus.parser.maybe
import me.alllex.parsus.parser.or
import me.alllex.parsus.parser.times
import me.alllex.parsus.parser.unaryMinus
import me.alllex.parsus.token.literalToken
import me.alllex.parsus.token.regexToken

// An input this short is an example: traced in full, every value exact. The developer's input is longer: // trace
// its numbers are the input and its results the answers, so its trace keeps only coarse places on the // trace
// hall, a bin of a log scale both ways (400 bins from -1e17 to 1e17), never a value, a threshold or a count, // trace
// and only whether a stack is deeper than one. Its part 2 traces one step per pass for the apply and one for the flatten. // trace
private var small = true // trace
// The example's part 2 traces the apply of pass 7 (the big fold: a cut, flips and passive pieces) item by item, and the // trace
// flatten of pass 1 point by point along the change rail. Every other apply and flatten, and every pass on the // trace
// developer's input, traces one step each. // trace
private val detail get() = small && pass == 7 // trace
private val sweep get() = small && pass == 1 // trace
private fun bin(v: Double): Long = Math.round(200 + 200 * Math.signum(v) * Math.log10(1 + Math.abs(v)) / 17) // trace
private fun at(v: Long): Any = if (small) v else bin(v.toDouble()) // trace
private fun span(r: LongRange): List<Any> = listOf(at(r.first), at(r.last)) // trace
private fun half(v: Double): Any = if (small) v else bin(v) // trace
private fun gate(c: Condition): Map<String, Any?> = when (c) { // trace
    is Condition.LessThan -> mapOf("if" to "<", "than" to c.value.takeIf { small }, "gate" to half(c.value - 0.5)) // trace
    is Condition.GreaterThan -> mapOf("if" to ">", "than" to c.value.takeIf { small }, "gate" to half(c.value + 0.5)) // trace
    Condition.True -> emptyMap() // trace
} // trace
private fun row(i: Instruction): Map<String, Any?> = when (i) { // trace
    is Instruction.Increment -> mapOf("op" to "+", "value" to i.value.takeIf { small }) + gate(i.condition) // trace
    is Instruction.Subtract -> mapOf("op" to "-", "value" to i.value.takeIf { small }, "mirror" to half(i.value / 2.0)) + gate(i.condition) // trace
} // trace
private fun parsed(line: Int, input: String, instructions: List<Instruction>) { // trace
    small = input.length < 1000 // trace
    pass = 0 // trace
    passes = instructions.size // trace
    input.lineSequence().forEachIndexed { i, text -> trace(line = line) { mapOf("it" to text.takeIf { small }, "instructions" to i + 1, "row" to row(instructions[i])) } } // trace
} // trace
private var pass = 0 // trace
private var passes = 0 // trace
// Part 2: the segments of the pass, so each apply knows its segment's count, and the pieces it made. // trace
private var passSegments: List<Segment> = emptyList() // trace
private var seg = 0 // trace
private val pieces = mutableListOf<List<Any>>() // trace
private fun lift() { // trace
    val s = passSegments[seg++] // trace
    if (detail) trace(line = 171) { mapOf("segment.range" to span(s.range), "segment.count" to s.count, "seg" to seg - 1) } // trace
} // trace
// A piece of a pass traced in one step: its segment, how it moved (0 stayed, 1 slid, 2 flipped), its places before and // trace
// after (bins on the developer's input), and on the example its count. // trace
private fun piece(kind: Long, from: LongRange, to: LongRange) { // trace
    val c = if (small) listOf(passSegments[seg - 1].count) else emptyList() // trace
    pieces += listOf((seg - 1).toLong(), kind) + span(from) + span(to) + c // trace
} // trace
private fun segs(list: List<Segment>): List<List<Any>> = list.map { listOf(at(it.range.first), at(it.range.last), if (small) it.count else if (it.count > 1) 1L else 0L) } // trace
private sealed interface Condition {
    fun check(acc: Long): Boolean

    fun split(range: LongRange): Pair<LongRange?, LongRange?>

    data class LessThan(
        val value: Long,
    ) : Condition {
        override fun check(acc: Long): Boolean = acc < this.value

        override fun split(range: LongRange): Pair<LongRange?, LongRange?> {
            if (detail && range.last < value) trace(line = 25) { mapOf("applyingRange" to span(range), "passiveRange" to null) } // trace
            if (range.last < value) return range to null
            if (detail && value < range.first) trace(line = 26) { mapOf("applyingRange" to null, "passiveRange" to span(range)) } // trace
            if (value < range.first) return null to range

            if (detail) trace(line = 28) { mapOf("applyingRange" to span(range.first until value), "passiveRange" to span(value..range.last)) } // trace
            return (range.first until value) to (value..range.last)
        }
    }

    data class GreaterThan(
        val value: Long,
    ) : Condition {
        override fun check(acc: Long): Boolean = acc > this.value

        override fun split(range: LongRange): Pair<LongRange?, LongRange?> {
            if (detail && range.first > value) trace(line = 38) { mapOf("applyingRange" to span(range), "passiveRange" to null) } // trace
            if (range.first > value) return range to null
            if (detail && value >= range.last) trace(line = 39) { mapOf("applyingRange" to null, "passiveRange" to span(range)) } // trace
            if (value >= range.last) return null to range

            if (detail) trace(line = 41) { mapOf("applyingRange" to span(value + 1..range.last), "passiveRange" to span(range.first..value)) } // trace
            return (value + 1..range.last) to (range.first..value)
        }
    }

    data object True : Condition {
        override fun check(acc: Long): Boolean = true

        override fun split(range: LongRange): Pair<LongRange?, LongRange?> = range to null
    }
}

private sealed interface Instruction {
    fun apply(acc: Long): Long

    fun apply(acc: LongRange): List<LongRange>

    fun withCondition(condition: Condition): Instruction

    data class Increment(
        val value: Long,
        val condition: Condition = Condition.True,
    ) : Instruction {
        override fun apply(acc: Long): Long {
            pass++ // trace
            trace(line = 63) { mapOf("instruction" to row(this), "acc" to at(acc), "pass" to pass) } // trace
            trace(line = 64) { mapOf("condition.check(acc)" to condition.check(acc)) } // trace
            if (pass == passes && !condition.check(acc)) trace(line = 157) { mapOf("answer" to acc.takeIf { small }) } // trace
            if (!condition.check(acc)) return acc
            trace(line = 65) { mapOf("acc" to at(acc + value)) } // trace
            if (pass == passes) trace(line = 157) { mapOf("answer" to (acc + value).takeIf { small }) } // trace
            return acc + value
        }

        override fun apply(acc: LongRange): List<LongRange> {
            lift() // trace
            if (detail) trace(line = 69) { mapOf("seg" to seg - 1) } // trace
            val (applyingRange, passiveRange) = condition.split(acc)
            if (detail && condition == Condition.True) trace(line = 48) { mapOf("applyingRange" to span(acc), "passiveRange" to null) } // trace
            val newRanges = mutableListOf<LongRange>()

            if (applyingRange != null) {
                if (detail) trace(line = 73) { mapOf("to" to span(applyingRange.first + value..applyingRange.last + value)) } // trace
                newRanges.add(applyingRange.first + value..applyingRange.last + value)
            }

            if (passiveRange != null) {
                if (detail) trace(line = 77) { mapOf("passive" to span(passiveRange)) } // trace
                newRanges.add(passiveRange)
            }

            if (!detail && applyingRange != null) piece(1, applyingRange, applyingRange.first + value..applyingRange.last + value) // trace
            if (!detail && passiveRange != null) piece(0, passiveRange, passiveRange) // trace
            return newRanges
        }

        override fun withCondition(condition: Condition): Instruction = copy(condition = condition)
    }

    data class Subtract(
        val value: Long,
        val condition: Condition = Condition.True,
    ) : Instruction {
        override fun apply(acc: Long): Long {
            pass++ // trace
            trace(line = 90) { mapOf("instruction" to row(this), "acc" to at(acc), "pass" to pass) } // trace
            trace(line = 91) { mapOf("condition.check(acc)" to condition.check(acc)) } // trace
            if (pass == passes && !condition.check(acc)) trace(line = 157) { mapOf("answer" to acc.takeIf { small }) } // trace
            if (!condition.check(acc)) return acc
            trace(line = 92) { mapOf("acc" to at(value - acc)) } // trace
            if (pass == passes) trace(line = 157) { mapOf("answer" to (value - acc).takeIf { small }) } // trace
            return value - acc
        }

        override fun apply(acc: LongRange): List<LongRange> {
            lift() // trace
            if (detail) trace(line = 96) { mapOf("seg" to seg - 1) } // trace
            val (applyingRange, passiveRange) = condition.split(acc)
            if (detail && condition == Condition.True) trace(line = 48) { mapOf("applyingRange" to span(acc), "passiveRange" to null) } // trace
            val newRanges = mutableListOf<LongRange>()

            if (applyingRange != null) {
                if (detail) trace(line = 100) { mapOf("to" to span(value - applyingRange.last..value - applyingRange.first)) } // trace
                newRanges.add(value - applyingRange.last..value - applyingRange.first)
            }

            if (passiveRange != null) {
                if (detail) trace(line = 104) { mapOf("passive" to span(passiveRange)) } // trace
                newRanges.add(passiveRange)
            }

            if (!detail && applyingRange != null) piece(2, applyingRange, value - applyingRange.last..value - applyingRange.first) // trace
            if (!detail && passiveRange != null) piece(0, passiveRange, passiveRange) // trace
            return newRanges
        }

        override fun withCondition(condition: Condition): Instruction = copy(condition = condition)
    }
}

private object Parse : Grammar<Instruction>() {
    init {
        regexToken("""\s+""", ignored = true)
    }

    val accTok by literalToken("acc")
    val assignAccTok by literalToken("acc =")
    val ifTok by literalToken("if")
    val lessThanTok by literalToken("<")
    val greaterThanTok by literalToken(">")

    val plusTok by literalToken("+")
    val minusTok by literalToken("-")

    val numTok by regexToken("""-?\d+""")
    val number by numTok map { it.text.toLong() }

    val increment by -accTok * -plusTok * number map { value -> Instruction.Increment(value) }
    val subtract by number * -minusTok * -accTok map { value -> Instruction.Subtract(value) }

    val condition by -ifTok * -accTok * (lessThanTok or greaterThanTok) * number map { (operator, value) ->
        when (operator.text) {
            "<" -> Condition.LessThan(value)
            ">" -> Condition.GreaterThan(value)
            else -> throw IllegalArgumentException("Unknown operator: $operator")
        }
    }

    override val root: Parser<Instruction> by -assignAccTok * (increment or subtract) * maybe(condition) map { (instruction, condition) ->
        if (condition == null) {
            instruction
        } else {
            instruction.withCondition(condition)
        }
    }
}

fun part1(input: String): Long {
    val instructions =
        input
            .lineSequence()
            .map { Parse.parseOrThrow(it) }
            .toList()
    parsed(155, input, instructions) // trace
    return instructions.fold(2026) { acc, instruction -> instruction.apply(acc) }
}

fun part2(input: String): Any? {
    val instructions =
        input
            .lineSequence()
            .map { Parse.parseOrThrow(it) }
            .toList()
    parsed(164, input, instructions) // trace

    val bound = 100_000_000_000_000_000L
    trace(line = 167) { mapOf("bound" to bound) } // trace
    trace(line = 169) { mapOf("segments" to listOf(listOf(at(-bound), at(bound), if (small) 1L else 0L))) } // trace
    return instructions
        .fold(listOf(Segment(-bound..bound, 1L))) { segments, instruction ->
            pass++ // trace
            seg = 0 // trace
            pieces.clear() // trace
            passSegments = segments // trace
            trace(line = 170) { mapOf("instruction" to row(instruction), "pass" to pass) } // trace
            segments
                .flatMap { segment -> instruction.apply(segment.range).map { Segment(it, segment.count) } }
                .flatten()
        }.filter { 2026L in it.range }
        .sumOf { it.count }
}

private data class Segment(
    val range: LongRange,
    val count: Long,
)

private fun List<Segment>.flatten(): List<Segment> {
    if (!detail) trace(line = 171) { mapOf("pieces" to pieces.toList()) } // trace
    if (sweep) trace(line = 172) { mapOf("pieces" to size) } // trace
    val changes = sortedMapOf<Long, Long>()
    for ((range, count) in this) {
        if (range.isEmpty()) continue
        if (sweep) trace(line = 186) { mapOf("range" to span(range), "count" to count) } // trace
        changes.merge(range.first, count, Long::plus)
        if (sweep) trace(line = 187) { mapOf("range" to span(range), "count" to count) } // trace
        changes.merge(range.last + 1, -count, Long::plus)
    }

    val result = mutableListOf<Segment>()
    var count = 0L
    val points = changes.keys.toList()
    for ((start, end) in points.zipWithNext()) {
        count += changes.getValue(start)
        if (sweep) trace(line = 194) { mapOf("start" to start, "end" to end, "count" to count) } // trace
        if (sweep && count == 0L) trace(line = 195) { mapOf("count" to count) } // trace
        if (count == 0L) continue
        val last = result.lastOrNull()
        if (last != null && last.count == count && last.range.last + 1 == start) {
            if (sweep) trace(line = 198) { mapOf("block" to listOf(last.range.first, end - 1, count), "result" to result.size) } // trace
            result[result.lastIndex] = Segment(last.range.first until end, count)
        } else {
            if (sweep) trace(line = 200) { mapOf("block" to listOf(start, end - 1, count), "result" to result.size + 1) } // trace
            result += Segment(start until end, count)
        }
    }
    trace(line = if (sweep) 203 else 172) { mapOf("segments" to segs(result)) } // trace
    if (pass == passes) trace(line = 173) { mapOf("2026L in it.range" to true, "hits" to segs(result.filter { 2026L in it.range })) } // trace
    if (pass == passes) trace(line = 174) { mapOf("answer" to result.filter { 2026L in it.range }.sumOf { it.count }.takeIf { small }) } // trace
    return result
}

fun main() = solve(11)
