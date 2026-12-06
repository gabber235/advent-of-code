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

private object Ops : Grammar<List<Operation>>() {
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

    val foundValues = mutableSetOf<Long>()
    var values = setOf<Long>(0)
    for (step in 1..3) {
        val newValues = mutableSetOf<Long>()
        for (operation in operations) {
            for (value in values) {
                val newValue = operation.apply(value)
                newValues += newValue
                foundValues += newValue
            }
        }

        values = newValues
    }

    return foundValues.sum()
}

fun part2(input: String): Any? {
    val operations = Ops.parseOrThrow(input)

    val foundValues = mutableSetOf<Long>(0)
    val checking = ArrayDeque(foundValues)
    while (checking.isNotEmpty()) {
        val value = checking.removeFirst()
        for (operation in operations) {
            val newValue = operation.apply(value)
            if (newValue.digitCount() > 4) continue
            if (foundValues.add(newValue)) {
                checking += newValue
            }
        }
    }

    return foundValues.sum()
}

fun main() = solve(5)
