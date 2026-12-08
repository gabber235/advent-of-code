package day08

import aoc.*
import kotlin.math.ceil
import kotlin.math.sqrt

private class Pass(val seed: String, val start: Long, val length: Int) {
    private fun lengthAfter(step: Long) = seed.length + step * (step + 1) / 2

    private fun stepThatWrote(position: Long): Long {
        var step = ceil((sqrt(1.0 + 8.0 * (position - seed.length)) - 1) / 2).toLong()
        while (lengthAfter(step) < position) step++
        while (step > 1 && lengthAfter(step - 1) >= position) step--
        return step
    }

    private fun letterAt(position: Long): Char {
        var p = position
        while (p > seed.length) {
            val step = stepThatWrote(p)
            val offset = p - lengthAfter(step - 1)
            p = 2 * step - offset
        }
        return seed[(p - 1).toInt()]
    }

    fun password(shift: Long = 0) = (0 until length).map { letterAt(start + shift + it) }.joinToString("")
}

private fun parse(input: String): Pass {
    val (seed, start, length) = input.lines().map { it.substringAfter(": ") }
    return Pass(seed, start.toLong(), length.toInt())
}

fun part1(input: String): Any? = parse(input).password()

fun part2(input: String): Any? = parse(input).password(shift = 100_000_000_000_000)

fun main() = solve(8)
