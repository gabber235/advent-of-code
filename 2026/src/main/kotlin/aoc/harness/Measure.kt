package aoc.harness

import java.lang.management.ManagementFactory
import kotlin.time.Duration.Companion.microseconds
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

private val WARMUP = 1.seconds
private const val MIN_WARMUP_RUNS = 3
private val MEASURE = 3.seconds
private const val MIN_SAMPLES = 5

/** A sample times enough runs back to back to last this long, so tiny parts stay well above the clock's 42ns steps. */
private val MIN_SAMPLE = 100.microseconds

/** How long a sections pass runs after its warmup. */
private val SECTIONS_MEASURE = 1.seconds

/** A profiling child stops on its own after this long, in case its parent died without stopping it. */
private val PROFILE_LIMIT = 60.seconds

private val clock = TimeSource.Monotonic

/** One part of one solution on its input, run with empty memo caches every time. */
class Workload(val solution: Solution, val part: Part, val input: String) {
    fun run(): Any? {
        Memos.clear()
        return solution.solve(part, input)
    }

    /**
     * Runs for at least [WARMUP] and [MIN_WARMUP_RUNS] times, so the JIT compiles the hot code,
     * passing each answer to [check]. Returns the median time of one run in nanoseconds.
     */
    fun warmUp(check: (Any?) -> Unit = {}): Long {
        val times = mutableListOf<Long>()
        val end = clock.markNow() + WARMUP
        while (times.size < MIN_WARMUP_RUNS || end.hasNotPassedNow()) {
            val start = System.nanoTime()
            check(run())
            times += System.nanoTime() - start
        }
        return times.sorted()[times.size / 2]
    }
}

/** Runs a [Job] inside the child JVM and sends its reports to the parent. */
fun runJob(job: Job) {
    val report = try {
        val solution = Puzzle(job.day).solution(job.version)
        val input = solution.puzzle.input(job.part, InputKind.Real)!!
        val workload = Workload(solution, job.part, input)
        withBigStack {
            when (job) {
                is Job.Measure -> Report.Timed(measure(workload))
                is Job.Sections -> measureSections(workload)
                is Job.Profile -> {
                    workload.warmUp()
                    Fork.send(Report.Ready)
                    val end = clock.markNow() + PROFILE_LIMIT
                    while (end.hasNotPassedNow()) workload.run()
                    null
                }
            }
        }
    } catch (_: NotImplementedError) {
        Report.NotWritten
    } catch (e: Throwable) {
        Report.Failed(e.message ?: e.toString())
    }
    report?.let(Fork::send)
}

/**
 * Times a workload: warmup, then samples for [MEASURE] (at least [MIN_SAMPLES]). Tiny parts are
 * timed in batches of runs. Every answer must match the first, and the first must match
 * expected.toml when it has the answer.
 */
private fun measure(workload: Workload): Timing {
    val reference = workload.run()
    workload.solution.puzzle.answers[InputKind.Real, workload.part]?.let { expected ->
        check(reference.toString() == expected) { "answered $reference, but expected.toml says $expected" }
    }
    val checkAnswer = { answer: Any? -> check(answer == reference) { "answered $answer after first answering $reference" } }

    Fork.send(Report.Phase("warming up", null))
    val single = workload.warmUp(checkAnswer)
    val batch = (MIN_SAMPLE.inWholeNanoseconds / single.coerceAtLeast(1)).coerceAtLeast(1)

    Fork.send(Report.Phase("measuring", MEASURE.inWholeMilliseconds / 1000.0))
    val samples = mutableListOf<Long>()
    val allocatedBefore = allocatedBytes()
    val end = clock.markNow() + MEASURE
    while (samples.size < MIN_SAMPLES || end.hasNotPassedNow()) {
        val start = System.nanoTime()
        repeat(batch.toInt()) { checkAnswer(workload.run()) }
        samples += (System.nanoTime() - start) / batch
    }
    val runs = samples.size * batch
    val allocated = allocatedBefore?.let { before -> allocatedBytes()?.let { (it - before) / runs } }

    val sorted = samples.sorted()
    fun at(fraction: Double) = sorted[((sorted.size - 1) * fraction).toInt()].nanoseconds
    return Timing(at(0.5), at(0.25), at(0.75), sorted.first().nanoseconds, sorted.last().nanoseconds, runs, allocated)
}

/** Runs a workload with section timing on and totals each section's time and calls. */
private fun measureSections(workload: Workload): Report.Sectioned {
    check(Sections.ON) { "a sections pass needs -D${Sections.PROPERTY}" }
    Fork.send(Report.Phase("timing sections", null))
    workload.warmUp()
    Sections.clear()
    var runs = 0L
    val start = System.nanoTime()
    val end = clock.markNow() + SECTIONS_MEASURE
    while (runs < MIN_SAMPLES || end.hasNotPassedNow()) {
        workload.run()
        runs++
    }
    return Report.Sectioned(runs, (System.nanoTime() - start).nanoseconds, Sections.snapshot())
}

/** Bytes allocated so far by all threads, or null when the JVM cannot tell. */
private fun allocatedBytes(): Long? {
    val threads = ManagementFactory.getThreadMXBean() as? com.sun.management.ThreadMXBean ?: return null
    return if (threads.isThreadAllocatedMemorySupported && threads.isThreadAllocatedMemoryEnabled) threads.totalThreadAllocatedBytes else null
}
