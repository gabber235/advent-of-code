package aoc.harness

import java.util.Locale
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

/**
 * `aoc bench <day>`: times every version of the chosen parts on the real input, each in a fresh
 * JVM (see [Job]), and compares each version with the first. A version whose file uses `section`
 * gets a second JVM that measures each section's share.
 */
fun bench(puzzle: Puzzle, parts: List<Part>, detail: Boolean) {
    puzzle.solution()
    puzzle.input(parts.first(), InputKind.Real)
    val solutions = puzzle.solutions()
    val labelled = solutions.size > 1
    header("Day ${puzzle.day}", "benchmark · real input")
    for (part in parts) {
        if (labelled) println("    ${part.label.bold()}")
        var baseline: Timing? = null
        for (solution in solutions) {
            val prefix = if (labelled) "      " + solution.label!!.dim().padEndVisible(5) else "    " + part.label.bold().padEndVisible(9)
            val indent = " ".repeat(prefix.visibleLength())
            val report = withProgress(prefix, "starting") { progress ->
                Fork.run(Job.Measure(puzzle.day, part, solution.version)) { progress.update(it.name, it.seconds) }
            }
            val timing = when (report) {
                is Report.Timed -> report.timing
                else -> {
                    println(prefix + describeFailure(report))
                    continue
                }
            }
            println(prefix + timingRow(timing, baseline))
            if (detail) {
                println(indent + "min ${timing.min.pretty()} · max ${timing.max.pretty()} · ${"%,d".format(Locale.ROOT, timing.runs)} runs".dim())
            }
            if (solution.usesSections) printSections(Job.Sections(puzzle.day, part, solution.version), timing, indent)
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
    return timing.median.pretty().bold().padStartVisible(8) + "  " + bar + "  " + "$spread $allocated".dim() + comparison
}

/** How [timing] compares with [baseline]: `1.10× faster`, `1.30× slower`, or `≈ same` when within noise. */
private fun compare(baseline: Timing, timing: Timing): String {
    if (baseline.overlaps(timing)) return "≈ same".dim()
    val ratio = baseline.median / timing.median
    return if (ratio >= 1) "${times(ratio)} faster".green() else "${times(1 / ratio)} slower".red()
}

private fun times(ratio: Double) = when {
    ratio < 10 -> "%.2f×".format(Locale.ROOT, ratio)
    ratio < 100 -> "%.1f×".format(Locale.ROOT, ratio)
    else -> "%.0f×".format(Locale.ROOT, ratio)
}

private fun describeFailure(report: Report): String = when (report) {
    Report.NotWritten -> "not written yet".dim()
    is Report.Failed -> "✗ ${report.message}".red()
    else -> "✗ unexpected report: $report".red()
}

/** Runs the sections pass and prints each section's time, share, and calls under the timing row. */
private fun printSections(job: Job.Sections, timing: Timing, indent: String) {
    val report = withProgress(indent, "timing sections") { Fork.run(job) }
    if (report !is Report.Sectioned) return println(indent + describeFailure(report))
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
    data class Missing(val report: Report) : Cell
}

/**
 * `aoc bench all`: times the newest version of every day, except parts marked `@Slow`, then shows
 * one table with bars against the slowest part and the total of the medians.
 */
fun benchAll() {
    header("Benchmark", "every day · newest version")
    val rows = Puzzle.all().map { puzzle ->
        val solution = puzzle.solution()
        puzzle.day to Part.entries.associateWith { part ->
            when {
                solution.isSlow(part) -> Cell.Slow
                else -> withProgress("    " + "Day ${puzzle.day} · ${part.label}  ".dim(), "starting") { progress ->
                    when (val report = Fork.run(Job.Measure(puzzle.day, part, solution.version)) { progress.update(it.name, it.seconds) }) {
                        is Report.Timed -> Cell.Timed(report.timing.median)
                        else -> Cell.Missing(report)
                    }
                }
            }
        }
    }
    val medians = rows.flatMap { (_, cells) -> cells.values.filterIsInstance<Cell.Timed>().map { it.median } }
    val slowest = medians.maxOrNull() ?: Duration.ZERO
    val cellWidth = 10 + TABLE_BAR_CELLS
    println("    " + "Day".padEndVisible(6).dim() + Part.entries.joinToString("") { it.label.padEndVisible(cellWidth) }.dim())
    for ((day, cells) in rows) {
        val text = Part.entries.joinToString("") { part ->
            when (val cell = cells.getValue(part)) {
                is Cell.Timed -> cell.median.prettyColored().padStartVisible(8) + "  " + bar(cell.median / slowest, TABLE_BAR_CELLS).styled(Tone.Blue)
                Cell.Slow -> "slow, skipped".dim()
                is Cell.Missing -> if (cell.report == Report.NotWritten) "not written".dim() else "✗ failed".red()
            }.padEndVisible(cellWidth)
        }
        println("    " + "$day".bold().padStartVisible(3).padEndVisible(6) + text)
    }
    println("    " + "─".repeat(6 + cellWidth * 2).dim())
    val total = medians.fold(Duration.ZERO, Duration::plus)
    val skipped = rows.sumOf { (_, cells) -> cells.values.count { it == Cell.Slow } }
    val note = "${medians.size} parts" + if (skipped > 0) " · $skipped skipped (@Slow)" else ""
    println("    " + "Total  ${total.pretty()}".bold() + "   " + note.dim())
    for ((day, cells) in rows) for ((part, cell) in cells) {
        if (cell is Cell.Missing && cell.report is Report.Failed) println("    " + "✗ Day $day ${part.label}: ${cell.report.message}".red())
    }
    println()
}
