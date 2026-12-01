package aoc

import java.lang.management.ManagementFactory
import kotlin.time.Duration
import kotlin.time.Duration.Companion.microseconds
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

private const val BOLD = "\u001b[1m"
private const val DIM = "\u001b[2m"
private const val RED = "\u001b[31m"
private const val RESET = "\u001b[0m"

private val WARMUP = 1.seconds
private const val MIN_WARMUP_RUNS = 3
private val MEASURE = 3.seconds
private const val MIN_SAMPLES = 5

/** A sample times enough runs back to back to last this long, so tiny parts stay above the clock's 42ns steps. */
private val MIN_SAMPLE = 100.microseconds

/** How long the extra pass with [section] timing on runs, after its own warmup. */
private val SECTIONS_MEASURE = 1.seconds

/** With sections on, a part this much slower than its timed median has sections in a hot loop. */
private const val SECTIONS_SLOWDOWN = 1.25

/** Timings of one part on the real input, after warmup. Each duration is per run. */
class Timing(
    val median: Duration,
    val p25: Duration,
    val p75: Duration,
    val min: Duration,
    val max: Duration,
    val runs: Long,
    /** Bytes allocated per run, or null when the JVM cannot tell. */
    val allocated: Long?,
) {
    /** Whether the middle halves of both timings overlap, so the difference is likely noise. */
    fun overlaps(other: Timing) = p25 <= other.p75 && other.p25 <= p75
}

/** What the sections pass found for one [section] name, per run. */
private class SectionTiming(val name: String, val time: Duration, val share: Double, val calls: Double)

/**
 * Benchmarks the real input of a day. Each part and version runs in a fresh JVM (see [Fork]): it
 * first runs for [WARMUP] and at least [MIN_WARMUP_RUNS] times so the JIT compiles the hot code,
 * then is timed again and again for [MEASURE]. Every run starts with empty memo caches, so a memo
 * does not make later runs look free. With [skipSlow], parts marked [Slow] are skipped.
 *
 * Without [versions], every version of the day is benchmarked and compared with the first. When a
 * version's file uses [section], a second JVM runs it with sections on to show each one's share;
 * [showSections] turns that off.
 *
 * Returns the timings of the newest version benchmarked.
 */
fun bench(
    day: Int,
    parts: List<Int> = listOf(1, 2),
    skipSlow: Boolean = false,
    versions: List<Int>? = null,
    showSections: Boolean = true,
): Map<Int, Timing> {
    val puzzle = Puzzle(day)
    if (!puzzle.source.exists()) return emptyMap<Int, Timing>().also { println("Day $day does not exist yet; create it with `aoc new $day`") }
    println("$BOLD Day $day$RESET ${DIM}benchmark, real input$RESET")
    try {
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
            val indent = " ".repeat(label.length)
            if (skipSlow && puzzle.isSlow(part, version)) {
                println("$label${DIM}skipped, marked @Slow$RESET")
                continue
            }
            val timing = runChild(day, part, version, label) ?: continue
            if (version == chosen.last()) timings[part] = timing
            println(label + describe(timing) + (baseline?.let { "  ${compare(it, timing)}" } ?: ""))
            if (baseline == null) baseline = timing
            if (showSections && "section(" in puzzle.source(version).readText()) printSections(day, part, version, timing, indent)
        }
    }
    return timings
}

/**
 * Benchmarks the newest version of every day except parts marked [Slow], and ends with the total of
 * the medians.
 */
fun benchAll() {
    val puzzles = Puzzle.all()
    val medians = puzzles.flatMap { puzzle ->
        bench(puzzle.day, skipSlow = true, versions = listOf(puzzle.latest), showSections = false).values.map(Timing::median)
    }
    val total = medians.fold(Duration.ZERO, Duration::plus)
    val slow = puzzles.flatMap { puzzle -> (1..2).filter { puzzle.isSlow(it) }.map { "day ${puzzle.day} part $it" } }
    println("\n$BOLD Total$RESET  ${total.short()}  ${DIM}sum of the medians of ${medians.size} parts$RESET")
    if (slow.isNotEmpty()) println("$DIM  Left out, marked @Slow: ${slow.joinToString()}$RESET")
}

/** Benchmarks one part in a fresh JVM. When there is no timing, prints why after [label] and returns null. */
private fun runChild(day: Int, part: Int, version: Int, label: String): Timing? {
    val reports = Fork.run("bench-child", listOf("$day", "$part", "$version"))
    val timing = reports.firstOrNull { it[0] == "timing" }?.drop(1)?.map(String::toLong)
    if (timing != null) {
        val (median, p25, p75, min, max, runs, allocated) = timing
        return Timing(median.nanoseconds, p25.nanoseconds, p75.nanoseconds, min.nanoseconds, max.nanoseconds, runs, allocated.takeIf { it >= 0 })
    }
    val error = reports.firstOrNull { it[0] == "error" }?.getOrNull(1)
    println(
        label + when {
            reports.any { it[0] == "todo" } -> "${DIM}not written yet$RESET"
            else -> "$RED${error ?: "the benchmark JVM stopped without a result"}$RESET"
        },
    )
    return null
}

private operator fun <T> List<T>.component6() = this[5]
private operator fun <T> List<T>.component7() = this[6]

private fun describe(timing: Timing) =
    "median $BOLD${timing.median.short().padEnd(9)}$RESET" +
        "$DIM min ${timing.min.short().padEnd(9)} max ${timing.max.short().padEnd(9)} " +
        "${timing.allocated?.let { "${bytes(it).padEnd(9)} per run  " } ?: ""}${timing.runs} runs$RESET"

/** How [timing] compares with [baseline]: `4.5x faster`, `1.3x slower`, or `about the same` within noise. */
private fun compare(baseline: Timing, timing: Timing): String {
    if (baseline.overlaps(timing)) return "${DIM}about the same$RESET"
    val ratio = baseline.median / timing.median
    return if (ratio >= 1) "$BOLD%.1fx faster$RESET".format(ratio) else "$RED%.1fx slower$RESET".format(1 / ratio)
}

/** Runs the sections pass and prints each [section]'s time and share under the timing line. */
private fun printSections(day: Int, part: Int, version: Int, timing: Timing, indent: String) {
    val reports = Fork.run("bench-child", listOf("$day", "$part", "$version"), listOf("-Daoc.sections"))
    val (runs, total) = reports.firstOrNull { it[0] == "sections" }?.let { it[1].toLong() to it[2].toLong() } ?: return
    val sections = reports.filter { it[0] == "section" }.map { (_, name, nanos, calls) ->
        SectionTiming(name, (nanos.toLong() / runs).nanoseconds, nanos.toDouble() / total, calls.toDouble() / runs)
    }
    if (sections.isEmpty()) return
    val width = sections.maxOf { it.name.length }
    for (section in sections) {
        val calls = if (section.calls > 1.5) "  ${count(section.calls)} calls" else ""
        println("$indent$DIM${section.name.padEnd(width)}  ${section.time.short().padEnd(9)} ${"%3.0f%%".format(section.share * 100)}$calls$RESET")
    }
    // A section inside a hot loop measures mostly its own clock reads, which the slowdown shows.
    val withSections = (total / runs).nanoseconds
    if (withSections > timing.median * SECTIONS_SLOWDOWN) {
        println("$indent${RED}with sections on, a run took ${withSections.short()} instead of ${timing.median.short()}: move sections out of hot loops$RESET")
    }
}

/**
 * Runs in a fresh JVM started by [bench]: measures one part of one version and reports the result.
 * With sections on, it reports each [section]'s total time instead of a [Timing].
 */
internal fun benchChild(day: Int, part: Int, version: Int) {
    val puzzle = Puzzle(day)
    try {
        val input = puzzle.readInput()
        withBigStack { if (Sections.ON) measureSections(puzzle, part, version, input) else measure(puzzle, part, version, input) }
    } catch (_: NotImplementedError) {
        Fork.report("todo")
    } catch (e: Throwable) {
        Fork.report("error", e.message ?: e.toString())
    }
}

private fun measure(puzzle: Puzzle, part: Int, version: Int, input: String) {
    val clock = TimeSource.Monotonic
    fun once(): Any? {
        Memos.clear()
        return puzzle.solve(part, input, version)
    }

    // The first answer is the reference: a run that answers differently is a bug worth knowing.
    val reference = once()
    puzzle.expected(part, example = false)?.let { expected ->
        check(reference.toString() == expected) { "answered $reference, but expected.toml says $expected" }
    }
    fun checked() {
        val answer = once()
        check(answer == reference) { "answered $answer after first answering $reference" }
    }

    val warmup = mutableListOf<Long>()
    val warmupEnd = clock.markNow() + WARMUP
    while (warmup.size < MIN_WARMUP_RUNS || warmupEnd.hasNotPassedNow()) {
        val start = System.nanoTime()
        checked()
        warmup += System.nanoTime() - start
    }
    val batch = (MIN_SAMPLE.inWholeNanoseconds / warmup.sorted()[warmup.size / 2].coerceAtLeast(1)).coerceAtLeast(1)

    val samples = mutableListOf<Long>()
    val allocatedBefore = allocatedBytes()
    val measureEnd = clock.markNow() + MEASURE
    while (samples.size < MIN_SAMPLES || measureEnd.hasNotPassedNow()) {
        val start = System.nanoTime()
        repeat(batch.toInt()) { checked() }
        samples += (System.nanoTime() - start) / batch
    }
    val runs = samples.size * batch
    val allocated = allocatedBefore?.let { before -> allocatedBytes()?.let { (it - before) / runs } } ?: -1

    val sorted = samples.sorted()
    fun at(fraction: Double) = sorted[((sorted.size - 1) * fraction).toInt()]
    Fork.report("timing", at(0.5), at(0.25), at(0.75), sorted.first(), sorted.last(), runs, allocated)
}

private fun measureSections(puzzle: Puzzle, part: Int, version: Int, input: String) {
    val clock = TimeSource.Monotonic
    fun once() {
        Memos.clear()
        puzzle.solve(part, input, version)
    }

    var warmups = 0
    val warmupEnd = clock.markNow() + WARMUP
    while (warmups++ < MIN_WARMUP_RUNS || warmupEnd.hasNotPassedNow()) once()

    Sections.clear()
    var runs = 0L
    val start = System.nanoTime()
    val end = clock.markNow() + SECTIONS_MEASURE
    while (runs < MIN_SAMPLES || end.hasNotPassedNow()) {
        once()
        runs++
    }
    Fork.report("sections", runs, System.nanoTime() - start)
    for (stat in Sections.snapshot()) Fork.report("section", stat.name, stat.nanos.sum(), stat.calls.sum())
}

/** Bytes allocated so far by all threads, or null when the JVM cannot tell. */
private fun allocatedBytes(): Long? {
    val threads = ManagementFactory.getThreadMXBean() as? com.sun.management.ThreadMXBean ?: return null
    return if (threads.isThreadAllocatedMemorySupported && threads.isThreadAllocatedMemoryEnabled) threads.totalThreadAllocatedBytes else null
}

/** A duration with three significant digits: 412µs, 1.23ms, 2.50s. */
internal fun Duration.short(): String = when {
    this < 1.microseconds -> "${inWholeNanoseconds}ns"
    this < 1.milliseconds -> "%.0fµs".format(inWholeNanoseconds / 1e3)
    this < 1.seconds -> "%.2fms".format(inWholeNanoseconds / 1e6)
    else -> "%.2fs".format(inWholeNanoseconds / 1e9)
}

/** A byte count with a unit: 512 B, 12.3 KB, 4.10 MB. */
private fun bytes(count: Long): String = when {
    count < 1_000 -> "$count B"
    count < 1_000_000 -> "%.1f KB".format(count / 1e3)
    count < 1_000_000_000 -> "%.1f MB".format(count / 1e6)
    else -> "%.2f GB".format(count / 1e9)
}

/** A count in short form: 950, 12k, 3.4M. */
private fun count(value: Double): String = when {
    value < 1_000 -> "%.0f".format(value)
    value < 1_000_000 -> "%.0fk".format(value / 1e3)
    else -> "%.1fM".format(value / 1e6)
}
