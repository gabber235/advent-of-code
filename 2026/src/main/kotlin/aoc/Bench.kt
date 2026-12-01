package aoc

import kotlin.time.Duration
import kotlin.time.Duration.Companion.microseconds
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

private const val BOLD = "\u001b[1m"
private const val DIM = "\u001b[2m"
private const val RED = "\u001b[31m"
private const val RESET = "\u001b[0m"

private val WARMUP = 1.seconds
private val MEASURE = 3.seconds
private const val MIN_RUNS = 5

/** Timings of one part on the real input, after warmup. */
class Timing(val runs: List<Duration>) {
    private val sorted = runs.sorted()
    val median get() = sorted[sorted.size / 2]
    val min get() = sorted.first()
    val max get() = sorted.last()
}

/**
 * Benchmarks the real input of a day: each part first runs for [WARMUP] so the JVM compiles the hot
 * code, then runs again and again for [MEASURE] (at least [MIN_RUNS] times). Every run starts with
 * empty memo caches, so a memo does not make later runs look free. With [skipSlow], parts marked
 * [Slow] are skipped.
 *
 * Without [versions], every version of the day is benchmarked, each compared with the first. The
 * returned timings are those of the newest version benchmarked.
 */
fun bench(day: Int, parts: List<Int> = listOf(1, 2), skipSlow: Boolean = false, versions: List<Int>? = null): Map<Int, Timing> {
    val puzzle = Puzzle(day)
    if (!puzzle.source.exists()) return emptyMap<Int, Timing>().also { println("Day $day does not exist yet; create it with `aoc new $day`") }
    println("$BOLD Day $day$RESET ${DIM}benchmark, real input$RESET")
    val input = try {
        puzzle.readInput()
    } catch (e: Exception) {
        return emptyMap<Int, Timing>().also { println("  $RED${e.message}$RESET") }
    }
    val chosen = versions ?: puzzle.versions
    val labelled = puzzle.versions.size > 1
    val timings = sortedMapOf<Int, Timing>()
    for (part in parts) {
        var baseline: Timing? = null
        for ((index, version) in chosen.withIndex()) {
            val label = (if (index == 0) "  Part $part  " else "          ") + if (labelled) "v$version  " else ""
            if (skipSlow && puzzle.isSlow(part, version)) {
                println("$label${DIM}skipped, marked @Slow$RESET")
                continue
            }
            val timing = try {
                withBigStack { measure(puzzle, part, version, input) }
            } catch (_: NotImplementedError) {
                println("$label${DIM}not written yet$RESET")
                continue
            }
            if (version == chosen.last()) timings[part] = timing
            println(
                "${label}median $BOLD${timing.median.short().padEnd(9)}$RESET" +
                    "$DIM min ${timing.min.short().padEnd(9)} max ${timing.max.short().padEnd(9)} ${timing.runs.size} runs$RESET" +
                    (baseline?.let { "  ${speedup(it, timing)}" } ?: ""),
            )
            if (baseline == null) baseline = timing
        }
    }
    return timings
}

/** How the median of [timing] compares with [baseline]: `4.5x faster` or `1.3x slower`. */
private fun speedup(baseline: Timing, timing: Timing): String {
    val ratio = baseline.median / timing.median
    return if (ratio >= 1) "$BOLD%.1fx faster$RESET".format(ratio) else "$RED%.1fx slower$RESET".format(1 / ratio)
}

/**
 * Benchmarks the newest version of every day except parts marked [Slow], and ends with the total of
 * the medians.
 */
fun benchAll() {
    val puzzles = Puzzle.all()
    val medians = puzzles.flatMap { bench(it.day, skipSlow = true, versions = listOf(it.latest)).values.map(Timing::median) }
    val total = medians.fold(Duration.ZERO, Duration::plus)
    val slow = puzzles.flatMap { puzzle -> (1..2).filter(puzzle::isSlow).map { "day ${puzzle.day} part $it" } }
    println("\n$BOLD Total$RESET  ${total.short()}  ${DIM}sum of the medians of ${medians.size} parts$RESET")
    if (slow.isNotEmpty()) println("$DIM  Left out, marked @Slow: ${slow.joinToString()}$RESET")
}

private fun measure(puzzle: Puzzle, part: Int, version: Int, input: String): Timing {
    val clock = TimeSource.Monotonic
    fun once(): Pair<Any?, Duration> {
        Memos.clear()
        val start = clock.markNow()
        val answer = puzzle.solve(part, input, version)
        return answer to start.elapsedNow()
    }

    // The first answer is the reference: a run that answers differently is a bug worth knowing.
    val (expected, _) = once()
    val warmupEnd = clock.markNow() + WARMUP
    while (warmupEnd.hasNotPassedNow()) once()

    val runs = mutableListOf<Duration>()
    val measureEnd = clock.markNow() + MEASURE
    while (runs.size < MIN_RUNS || measureEnd.hasNotPassedNow()) {
        val (answer, time) = once()
        check(answer == expected) { "Part ${part} answered $answer after first answering $expected" }
        runs += time
    }
    return Timing(runs)
}

/** A duration with three significant digits: 412µs, 1.23ms, 2.50s. */
private fun Duration.short(): String = when {
    this < 1.microseconds -> "${inWholeNanoseconds}ns"
    this < 1.milliseconds -> "%.0fµs".format(inWholeNanoseconds / 1e3)
    this < 1.seconds -> "%.2fms".format(inWholeNanoseconds / 1e6)
    else -> "%.2fs".format(inWholeNanoseconds / 1e9)
}
