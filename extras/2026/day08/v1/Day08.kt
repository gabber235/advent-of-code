package day08

import aoc.*
import kotlin.math.ceil
import kotlin.math.sqrt

// A seed of five letters or fewer is the example: its letters, the password and the answers are traced. // trace
// The developer's seed is longer: its letters are the input and the passwords the answers, so the trace keeps // trace
// them out (null, which the replay shows hidden) and records only positions, steps, offsets and counts. // trace
var letters = true // trace
private class Pass(val seed: String, val start: Long, val length: Int) {
    // The shift this call of `password` adds, read from its first position (`it` = 0), and the letters found so far. // trace
    private var shiftSeen: Long? = null // trace
    private val word = StringBuilder() // trace
    private fun lengthAfter(step: Long) = seed.length + step * (step + 1) / 2

    private fun stepThatWrote(position: Long): Long {
        var step = ceil((sqrt(1.0 + 8.0 * (position - seed.length)) - 1) / 2).toLong()
        trace(line = 11) { mapOf("step" to step, "lengthAfter(step - 1)" to lengthAfter(step - 1), "lengthAfter(step)" to lengthAfter(step)) } // trace
        while (lengthAfter(step) < position) step++
        trace(line = 12) { mapOf("step" to step, "lengthAfter(step) < position" to (lengthAfter(step) < position)) } // trace
        while (step > 1 && lengthAfter(step - 1) >= position) step--
        trace(line = 13) { mapOf("step" to step, "lengthAfter(step - 1) >= position" to (lengthAfter(step - 1) >= position)) } // trace
        return step
    }

    private fun letterAt(position: Long): Char {
        val shift = shiftSeen ?: (position - start).also { shiftSeen = it } // trace
        if (shift != 0L && position == start + shift) trace(line = 37) { mapOf("shift" to shift) } // trace
        trace(line = 27) { mapOf("it" to position - start - shift, "start + shift + it" to position) } // trace
        var p = position
        trace(line = 18) { mapOf("p" to p) } // trace
        while (p > seed.length) {
            val step = stepThatWrote(p)
            val offset = p - lengthAfter(step - 1)
            trace(line = 21) { mapOf("offset" to offset) } // trace
            p = 2 * step - offset
            trace(line = 22) { mapOf("p" to p) } // trace
        }
        trace(line = 19) { mapOf("p" to p, "p > seed.length" to false) } // trace
        val found = seed[(p - 1).toInt()] // trace
        trace(line = 24) { mapOf("seed[(p - 1).toInt()]" to found.takeIf { letters }, "landed" to p) } // trace
        word.append(found) // trace
        if (position - start - shift == length - 1L) { // trace
            trace(line = 27) { mapOf("password" to word.toString().takeIf { letters }) } // trace
            trace(line = if (shift == 0L) 35 else 37) { mapOf("result" to word.toString().takeIf { letters }) } // trace
        } // trace
        return seed[(p - 1).toInt()]
    }

    fun password(shift: Long = 0) = (0 until length).map { letterAt(start + shift + it) }.joinToString("")
}

private fun parse(input: String): Pass {
    val (seed, start, length) = input.lines().map { it.substringAfter(": ") }
    letters = seed.length <= 5 // trace
    input.lines().forEachIndexed { row, line -> // trace
        val it = line.substringAfter(": ") // trace
        val name = listOf("seed", "start", "length").getOrNull(row) ?: return@forEachIndexed // trace
        val shown = it.takeIf { letters || row > 0 } // trace
        trace(line = 31) { mapOf("input" to input.takeIf { letters }, "row" to row, "it" to shown, name to shown, "seed.length" to seed.length) } // trace
    } // trace
    trace(line = 32) { mapOf("seed" to seed.takeIf { letters }, "start" to start.toLong(), "length" to length.toInt(), "seed.length" to seed.length) } // trace
    return Pass(seed, start.toLong(), length.toInt())
}

fun part1(input: String): Any? = parse(input).password()

fun part2(input: String): Any? = parse(input).password(shift = 100_000_000_000_000)

fun main() = solve(8)
