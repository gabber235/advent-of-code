package aoc.harness

import java.util.Locale
import kotlin.math.log10
import kotlin.math.roundToInt
import kotlin.time.Duration

/** Bar cells for the first version's median; later versions scale against it. */
private const val BAR_CELLS = 24

/** A slower version's bar grows past [BAR_CELLS] up to this. */
private const val BAR_MAX = 32

/** With sections on, a part this much slower than its timed median has sections in a hot loop. */
private const val SECTIONS_SLOWDOWN = 1.25

/** Bar cells per part in the `aoc bench all` table. */
private const val TABLE_BAR_CELLS = 16

/** The `aoc bench all` bars run on a log scale over these decades of nanoseconds: 1 µs to 10 s. */
private const val TABLE_FROM_DECADE = 3.0
private const val TABLE_TO_DECADE = 10.0

/**
 * `aoc bench <day>`: times every version of the chosen parts on the real input, each in a fresh
 * JVM (see [Job]), and compares each version with the first. A version whose files use `section`
 * gets a second JVM that measures each section's share.
 */
fun bench(puzzle: Puzzle, parts: List<Part>, detail: Boolean) {
    puzzle.solution()
    puzzle.realInput()
    val solutions = puzzle.solutions()
    val labelled = solutions.size > 1
    header("Day ${puzzle.day}", "benchmark · real input")
    for (part in parts) {
        if (labelled) println("    ${part.label.bold()}")
        var baseline: Timing? = null
        for (solution in solutions) {
            val prefix = if (labelled) "      " + solution.label!!.dim().padEndVisible(5) else "    " + part.label.bold().padEndVisible(9)
            val indent = " ".repeat(prefix.visibleLength())
            val outcome = withProgress(prefix, "starting") { progress ->
                Fork.measure(puzzle.day, part, solution.version) { progress.update(it.name, it.seconds) }
            }
            val timing = when (outcome) {
                is Outcome.Done -> outcome.value
                else -> {
                    println(prefix + describe(outcome))
                    continue
                }
            }
            println(prefix + timingRow(timing, baseline))
            if (detail) {
                println(indent + "min ${timing.min.pretty()} · max ${timing.max.pretty()} · ${"%,d".format(Locale.ROOT, timing.runs)} runs".dim())
            }
            if (solution.usesSections) printSections(puzzle.day, part, solution.version, timing, indent)
            if (baseline == null) baseline = timing
        }
    }
    println()
}

private fun timingRow(timing: Timing, baseline: Timing?): String {
    val scale = baseline?.let { timing.median / it.median } ?: 1.0
    val bar = bar(scale * BAR_CELLS / BAR_MAX, BAR_MAX).styled(Tone.Blue).padEndVisible(BAR_MAX)
    val spread = "±${(timing.spread * 100).roundToInt()}%".padEndVisible(5)
    val allocated = timing.allocated?.let { bytes(it) }.orEmpty().padStartVisible(8)
    val comparison = baseline?.let { "  " + compare(it, timing) }.orEmpty()
    return timing.median.pretty().styled(timing.median.speedTone(), Tone.Bold).padStartVisible(8) + "  " + bar + "  " + "$spread $allocated".dim() + comparison
}

/** How [timing] compares with [baseline]: `1.10× faster`, `1.30× slower`, or `≈ same` when within noise. */
private fun compare(baseline: Timing, timing: Timing): String {
    if (baseline.overlaps(timing)) return "≈ same".dim()
    val ratio = baseline.median / timing.median
    return if (ratio >= 1) "${times(ratio)} faster".green() else "${times(1 / ratio)} slower".red()
}

private fun times(ratio: Double) = when {
    ratio < 9.995 -> "%.2f×".format(Locale.ROOT, ratio)
    ratio < 99.95 -> "%.1f×".format(Locale.ROOT, ratio)
    else -> "%.0f×".format(Locale.ROOT, ratio)
}

/** Why an outcome has no result, for its row. */
private fun describe(outcome: Outcome<*>): String = when (outcome) {
    Outcome.NotWritten -> "not written yet".dim()
    is Outcome.Failed -> "✗ ${outcome.message}".red()
    is Outcome.Done -> ""
}

/** Runs the sections pass and prints each section's time, share, and calls under the timing row. */
private fun printSections(day: Int, part: Part, version: Int, timing: Timing, indent: String) {
    val outcome = withProgress(indent, "timing sections") { Fork.sections(day, part, version) }
    val report = (outcome as? Outcome.Done)?.value ?: return println(indent + describe(outcome))
    if (report.stats.isEmpty()) return
    val perRun = report.total / report.runs.toDouble()
    val width = report.stats.maxOf { it.name.length }
    for (stat in report.stats) {
        val share = stat.time / report.total
        val calls = stat.calls.toDouble() / report.runs
        val callNote = if (calls > 1.5) "  · ${shortCount(calls)} calls".dim() else ""
        println(
            "$indent  " + stat.name.magenta().padEndVisible(width) + "  " +
                (stat.time / report.runs.toDouble()).pretty().padStartVisible(8).dim() + "  " +
                "${(share * 100).roundToInt()}%".padStartVisible(4).dim() + "  " +
                bar(share, BAR_CELLS).magenta() + callNote,
        )
    }
    // A section inside a hot loop mostly measures its own clock reads, which shows as a slowdown.
    if (perRun > timing.median * SECTIONS_SLOWDOWN) {
        println("$indent  " + "⚠ sections slowed a run from ${timing.median.pretty()} to ${perRun.pretty()}: move them out of hot loops".yellow())
    }
}

/** One cell of the `aoc bench all` table. */
private sealed interface Cell {
    data class Timed(val median: Duration) : Cell
    data object Slow : Cell
    data object NotWritten : Cell
    data class Failed(val message: String) : Cell
}

/**
 * `aoc bench all`: times the newest version of every day, except parts marked `@Slow`, printing
 * each day's row as soon as it is measured, then the total of the medians. The bars use a fixed
 * log scale, so a row can be drawn before the slowest day is known.
 */
fun benchAll() {
    header("Benchmark", "every day · newest version")
    val cellWidth = 10 + TABLE_BAR_CELLS
    println("    " + "Day".padEndVisible(6).dim() + Part.entries.joinToString("") { it.label.padEndVisible(cellWidth) }.dim() + "log scale, 1 µs to 10 s".dim())
    val failures = mutableListOf<String>()
    val medians = mutableListOf<Duration>()
    var skipped = 0
    for (puzzle in Puzzle.all()) {
        val cells = benchCells(puzzle)
        val text = Part.entries.joinToString("") { part ->
            when (val cell = cells.getValue(part)) {
                is Cell.Timed -> cell.median.prettyColored().padStartVisible(8) + "  " + bar(logShare(cell.median), TABLE_BAR_CELLS).styled(Tone.Blue)
                Cell.Slow -> "slow, skipped".dim()
                Cell.NotWritten -> "not written".dim()
                is Cell.Failed -> "✗ failed".red()
            }.padEndVisible(cellWidth)
        }
        println("    " + "${puzzle.day}".bold().padStartVisible(3).padEndVisible(6) + text)
        for ((part, cell) in cells) when (cell) {
            is Cell.Timed -> medians += cell.median
            Cell.Slow -> skipped++
            is Cell.Failed -> failures += "Day ${puzzle.day} ${part.label}: ${cell.message}"
            Cell.NotWritten -> {}
        }
    }
    println("    " + "─".repeat(6 + cellWidth * 2).dim())
    val total = medians.fold(Duration.ZERO, Duration::plus)
    val note = "${medians.size} parts" + if (skipped > 0) " · $skipped skipped (@Slow)" else ""
    println("    " + "Total  ${total.pretty()}".bold() + "   " + note.dim())
    failures.forEach { println("    " + "✗ $it".red()) }
    println()
}

/** Measures both parts of a day's newest version for the table. */
private fun benchCells(puzzle: Puzzle): Map<Part, Cell> {
    val solution = puzzle.solution()
    try {
        puzzle.realInput()
    } catch (e: HarnessError) {
        return Part.entries.associateWith { Cell.Failed(listOfNotNull(e.message, e.hint).joinToString(" ")) }
    }
    return Part.entries.associateWith { part ->
        if (solution.isSlow(part)) return@associateWith Cell.Slow
        val outcome = withProgress("    " + "Day ${puzzle.day} · ${part.label}  ".dim(), "starting") { progress ->
            Fork.measure(puzzle.day, part, solution.version) { progress.update(it.name, it.seconds) }
        }
        when (outcome) {
            is Outcome.Done -> Cell.Timed(outcome.value.median)
            Outcome.NotWritten -> Cell.NotWritten
            is Outcome.Failed -> Cell.Failed(outcome.message)
        }
    }
}

/** Where a duration falls on the table's log scale, from 0 to 1. */
private fun logShare(duration: Duration): Double =
    ((log10(duration.inWholeNanoseconds.coerceAtLeast(1).toDouble()) - TABLE_FROM_DECADE) / (TABLE_TO_DECADE - TABLE_FROM_DECADE)).coerceIn(0.0, 1.0)
