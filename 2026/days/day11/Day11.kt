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

private sealed interface Condition {
    fun check(acc: Long): Boolean

    fun split(range: LongRange): Pair<LongRange?, LongRange?>

    data class LessThan(
        val value: Long,
    ) : Condition {
        override fun check(acc: Long): Boolean = acc < this.value

        override fun split(range: LongRange): Pair<LongRange?, LongRange?> {
            if (range.last < value) return range to null
            if (value < range.first) return null to range

            return (range.first until value) to (value..range.last)
        }
    }

    data class GreaterThan(
        val value: Long,
    ) : Condition {
        override fun check(acc: Long): Boolean = acc > this.value

        override fun split(range: LongRange): Pair<LongRange?, LongRange?> {
            if (range.first > value) return range to null
            if (value >= range.last) return null to range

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
            if (!condition.check(acc)) return acc
            return acc + value
        }

        override fun apply(acc: LongRange): List<LongRange> {
            val (applyingRange, passiveRange) = condition.split(acc)
            val newRanges = mutableListOf<LongRange>()

            if (applyingRange != null) {
                newRanges.add(applyingRange.first + value..applyingRange.last + value)
            }

            if (passiveRange != null) {
                newRanges.add(passiveRange)
            }

            return newRanges
        }

        override fun withCondition(condition: Condition): Instruction = copy(condition = condition)
    }

    data class Subtract(
        val value: Long,
        val condition: Condition = Condition.True,
    ) : Instruction {
        override fun apply(acc: Long): Long {
            if (!condition.check(acc)) return acc
            return value - acc
        }

        override fun apply(acc: LongRange): List<LongRange> {
            val (applyingRange, passiveRange) = condition.split(acc)
            val newRanges = mutableListOf<LongRange>()

            if (applyingRange != null) {
                newRanges.add(value - applyingRange.last..value - applyingRange.first)
            }

            if (passiveRange != null) {
                newRanges.add(passiveRange)
            }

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
    return instructions.fold(2026) { acc, instruction -> instruction.apply(acc) }
}

fun part2(input: String): Any? {
    val instructions =
        input
            .lineSequence()
            .map { Parse.parseOrThrow(it) }
            .toList()

    val bound = 100_000_000_000_000_000L
    return instructions
        .fold(listOf(Segment(-bound..bound, 1L))) { segments, instruction ->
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
    val changes = sortedMapOf<Long, Long>()
    for ((range, count) in this) {
        if (range.isEmpty()) continue
        changes.merge(range.first, count, Long::plus)
        changes.merge(range.last + 1, -count, Long::plus)
    }

    val result = mutableListOf<Segment>()
    var count = 0L
    val points = changes.keys.toList()
    for ((start, end) in points.zipWithNext()) {
        count += changes.getValue(start)
        if (count == 0L) continue
        val last = result.lastOrNull()
        if (last != null && last.count == count && last.range.last + 1 == start) {
            result[result.lastIndex] = Segment(last.range.first until end, count)
        } else {
            result += Segment(start until end, count)
        }
    }
    return result
}

fun main() = solve(11)
