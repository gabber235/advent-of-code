package aoc.harness

import aoc.Input
import kotlin.time.measureTimedValue

private const val ANSWER_WIDTH = 16

/** A crash shows at most this many stack frames; a stack overflow repeats the same few frames thousands of times. */
private const val MAX_FRAMES = 24

/**
 * Runs a solution: for each part, the inputs [input] picks (by default every example and then the
 * real input), each checked against expected.toml and timed once, cold. An example without an
 * answer in expected.toml is skipped, unless it was asked for by number. A part the day's file does
 * not define yet, such as a `part2` before part 1 is solved, is skipped too. A part that still calls
 * `TODO()`, or that crashes, ends the run; a crash shows the stack trace of the day's code. Returns
 * true when every part's real answer matched expected.toml.
 */
fun runSolution(
    solution: Solution,
    parts: List<Part>,
    input: Input = Input.All,
): Boolean {
    var allRight = true
    header("Day ${solution.puzzle.day}", solution.label)
    val kinds =
        when (input) {
            Input.All -> InputKind.entries
            Input.Examples, is Input.Example -> listOf(InputKind.Example)
            Input.Real -> listOf(InputKind.Real)
        }
    for (part in parts) {
        if (!solution.has(part)) {
            println("    " + part.label.dim().padEndVisible(9) + "skipped, no part${part.number} in ${solution.puzzle.fileName}".dim())
            continue
        }
        var partShown = false
        for (kind in kinds) {
            val cases =
                try {
                    if (input is Input.Example) listOf(solution.puzzle.example(part, input.number)) else solution.puzzle.cases(part, kind)
                } catch (e: HarnessError) {
                    val prefix = prefix(part.label.takeUnless { partShown }, kind.label)
                    println(prefix + "✗ ${e.message}".red())
                    e.hint?.let { println(" ".repeat(prefix.visibleLength() + 2) + it.dim()) }
                    println()
                    return false
                }
            for (case in cases) {
                val prefix = prefix(part.label.takeUnless { partShown }, case.label)
                partShown = true
                if (kind == InputKind.Example && case.expected == null && input !is Input.Example) {
                    println(prefix + "skipped, no answer in expected.toml".dim())
                    continue
                }
                when (solveOnce(solution, part, case, prefix)) {
                    Solved.Stopped -> {
                        println()
                        return false
                    }

                    Solved.Right -> {}

                    Solved.Unchecked -> {
                        if (kind == InputKind.Real) allRight = false
                    }
                }
            }
        }
        if (!partShown && InputKind.Example in kinds) println("    " + part.label.dim().padEndVisible(9) + "no example yet".dim())
    }
    println()
    return allRight
}

/** How one input went: right against expected.toml, solved but wrong or unchecked, or stopped. */
private enum class Solved { Right, Unchecked, Stopped }

/** The start of a row: the part on its first row only, then the input such as `example 2`. */
private fun prefix(
    part: String?,
    input: String,
) = "    " + (part ?: "").dim().padEndVisible(9) + input.dim().padEndVisible(12)

/** Solves one input and prints its row. Stops when the part is not written yet or crashed. */
private fun solveOnce(
    solution: Solution,
    part: Part,
    case: Case,
    prefix: String,
): Solved {
    val (answer, time) =
        try {
            withProgress(prefix, "solving") { measureTimedValue { withBigStack { solution.solve(part, case.input, case.source) } } }
        } catch (_: NotImplementedError) {
            println(prefix + "not written yet".dim())
            return Solved.Stopped
        } catch (e: Throwable) {
            printCrash(e, prefix)
            return Solved.Stopped
        }
    val expected = case.expected
    val text = answer.toString()
    val verdict =
        when (expected) {
            null -> "?".yellow()
            text -> "✓".green()
            else -> "✗".red()
        }
    val note = if (expected != null && expected != text) "   expected $expected".red() else ""
    println(prefix + text.bold().padEndVisible(ANSWER_WIDTH) + "  " + verdict + "  " + time.prettyColored().padStartVisible(9) + note)
    for (cache in Memos.used()) {
        val stats = "memo ${cache.name} · ${shortCount(
            cache.hits.toDouble(),
        )} hits · ${shortCount(cache.misses.toDouble())} misses · ${shortCount(cache.size.toDouble())} cached"
        println(" ".repeat(13) + stats.dim())
    }
    return if (expected == text) Solved.Right else Solved.Unchecked
}

/**
 * Shows a crash on its row, then the stack frames of the solution: everything above the reflective
 * call into the day's code, at most [MAX_FRAMES]. IntelliJ turns each `at` line into a link.
 */
private fun printCrash(
    error: Throwable,
    prefix: String,
) {
    println(prefix + "✗ ${error::class.simpleName}".red() + (error.message?.let { ": $it" } ?: ""))
    val indent = " ".repeat(prefix.visibleLength() + 2)
    val frames =
        error.stackTrace.takeWhile {
            !it.className.startsWith("jdk.internal.reflect.") &&
                !it.className.startsWith("java.lang.reflect.")
        }
    frames.take(MAX_FRAMES).forEach { println("${indent}at $it".dim()) }
    if (frames.size > MAX_FRAMES) println(indent + "… ${frames.size - MAX_FRAMES} more frames".dim())
    error.cause?.let { println(indent + "caused by ${it::class.simpleName}: ${it.message}".dim()) }
}

/** What the play button next to `fun main()` in a day file does: run the chosen parts and inputs of that version. */
fun play(
    day: Int,
    version: Int?,
    part: Int?,
    input: Input,
) {
    try {
        runSolution(Puzzle(day).solution(version), part?.let { listOf(Part.of(it)) } ?: Part.entries, input)
    } catch (e: HarnessError) {
        println()
        printFailure(e)
        println()
    }
}
