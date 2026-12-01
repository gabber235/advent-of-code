package aoc

import kotlin.time.measureTimedValue

private const val GREEN = "\u001b[32m"
private const val RED = "\u001b[31m"
private const val YELLOW = "\u001b[33m"
private const val DIM = "\u001b[2m"
private const val BOLD = "\u001b[1m"
private const val RESET = "\u001b[0m"

/**
 * Runs a day: for each part, the example first and then the real input, each checked against
 * expected.toml, timed, and followed by memo statistics. A part that still calls TODO() stops the run.
 * This is what the play button next to `fun main()` in a day file does. Without a [version], the
 * newest version runs.
 */
fun solve(day: Int, parts: List<Int> = listOf(1, 2), exampleOnly: Boolean = false, version: Int? = null) {
    val puzzle = Puzzle(day)
    if (!puzzle.source.exists()) return println("Day $day does not exist yet; create it with `aoc new $day`")
    val chosen = version ?: puzzle.latest
    if (chosen !in puzzle.versions) return println("Day $day has no version $chosen; it has ${puzzle.versions.joinToString()}")
    println("$BOLD Day $day$RESET" + if (puzzle.versions.size > 1) " ${DIM}v$chosen$RESET" else "")
    for (part in parts) {
        val example = puzzle.example(part)
        if (example.exists() && example.readText().isNotBlank()) {
            if (!run(puzzle, part, chosen, true) { example.readText().trimEnd('\n', '\r') }) return
        }
        if (!exampleOnly && !run(puzzle, part, chosen, false, puzzle::readInput)) return
    }
}

/** Runs one part on one input and prints the line. Returns false when the part is not written yet. */
private fun run(puzzle: Puzzle, part: Int, version: Int, example: Boolean, input: () -> String): Boolean {
    val label = "  Part $part  ${if (example) "example" else "real   "}  "
    val text = try {
        input()
    } catch (e: Exception) {
        println("$label$RED${e.message}$RESET")
        return false
    }
    Memos.clear()
    val (answer, time) = try {
        measureTimedValue { withBigStack { puzzle.solve(part, text, version) } }
    } catch (_: NotImplementedError) {
        println("$label${DIM}not written yet$RESET")
        return false
    }
    val expected = puzzle.expected(part, example)
    val verdict = when (expected) {
        null -> "$YELLOW?$RESET"
        answer.toString() -> "$GREEN✓$RESET"
        else -> "$RED✗ expected $expected$RESET"
    }
    println("$label$BOLD${answer.toString().padEnd(16)}$RESET $verdict  $DIM$time$RESET")
    for (cache in Memos.used()) {
        println("$DIM      ${cache.name}: ${cache.hits} hits, ${cache.misses} misses, ${cache.size} cached$RESET")
    }
    return true
}
