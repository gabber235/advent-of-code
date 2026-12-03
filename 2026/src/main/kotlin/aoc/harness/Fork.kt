package aoc.harness

import java.lang.management.ManagementFactory
import kotlin.concurrent.thread
import kotlin.time.Duration
import kotlin.time.Duration.Companion.nanoseconds

/**
 * Work for a fresh JVM: one part of one solution version on the real input. Each measurement gets
 * its own JVM so the JIT tunes the code for that run only; in a shared JVM, whatever ran first
 * shapes how shared code (Grid, Point, lambdas) is compiled for everything after it.
 */
data class Job(val kind: Kind, val day: Int, val part: Part, val version: Int) {
    enum class Kind(val jvmOptions: List<String>) {
        /** Times the part; ends with [Report.Timed]. */
        Measure(emptyList()),

        /** Runs the part with `section` timing on; ends with [Report.Sectioned]. A static final switch, so the JIT folds every check to a constant. */
        Sections(listOf("-D${aoc.harness.Sections.PROPERTY}")),

        /**
         * Warms up, sends [Report.Ready], then runs the part until stopped, for a profiler to
         * sample. async-profiler attaches to the running JVM; without the option, JDK 21+ warns.
         */
        Profile(listOf("-XX:+EnableDynamicAgentLoading")),
    }

    fun args(): List<String> = listOf(kind.name.lowercase(), "$day", "${part.number}", "$version")

    companion object {
        fun parse(args: List<String>): Job {
            if (args.size != 4) throw HarnessError("A child job needs: kind day part version")
            val kind = Kind.entries.find { it.name.lowercase() == args[0] } ?: throw HarnessError("Unknown child job: ${args[0]}")
            val (day, part, version) = args.drop(1).map { it.toIntOrNull() ?: throw HarnessError("Not a number in a child job: $it") }
            return Job(kind, day, Part.of(part), version)
        }
    }
}

/** Timings of one part on the real input, after warmup. Each duration is per run. */
data class Timing(
    val median: Duration,
    val p25: Duration,
    val p75: Duration,
    val min: Duration,
    val max: Duration,
    val runs: Long,
    /** Bytes allocated per run, or null when the JVM cannot tell. */
    val allocated: Long?,
    /** How the runs were spread, for the showcase site; null when not recorded. */
    val distribution: Distribution? = null,
) {
    /** Half the spread of the middle half of the runs, relative to the median. */
    val spread: Double get() = (p75 - p25) / (median * 2)

    /** Whether the middle halves of both timings overlap, so the difference is likely noise. */
    fun overlaps(other: Timing) = p25 <= other.p75 && other.p25 <= p75
}

/** The time one `section` took across a sections pass. */
data class SectionStat(val name: String, val time: Duration, val calls: Long)

/**
 * What a child JVM tells its parent, one line on stdout each. Lines start with a marker, so other
 * output, such as debug prints from a solution, is ignored.
 */
sealed interface Report {
    /** The child moved to a new phase; with [seconds], one that lasts that long. */
    data class Phase(val name: String, val seconds: Double?) : Report

    data class Timed(val timing: Timing) : Report

    data class Sectioned(val runs: Long, val total: Duration, val stats: List<SectionStat>) : Report

    data object Ready : Report

    data object NotWritten : Report

    data class Failed(val message: String) : Report

    fun encode(): String = MARK + fields().joinToString("\t") { it.toString().replace(CONTROL, " ") }

    private fun fields(): List<Any> = when (this) {
        is Phase -> listOf("phase", name, seconds ?: "")
        is Timed -> with(timing) {
            listOf("timed", median.inWholeNanoseconds, p25.inWholeNanoseconds, p75.inWholeNanoseconds, min.inWholeNanoseconds, max.inWholeNanoseconds, runs, allocated ?: "") +
                distribution?.let { d ->
                    listOf(d.histogram.from, d.histogram.to, d.histogram.above, d.histogram.counts.joinToString(","), d.medianLow, d.medianHigh, d.warmup.joinToString(","))
                }.orEmpty()
        }
        is Sectioned -> listOf("sections", runs, total.inWholeNanoseconds) + stats.flatMap { listOf(it.name, it.time.inWholeNanoseconds, it.calls) }
        Ready -> listOf("ready")
        NotWritten -> listOf("todo")
        is Failed -> listOf("failed", message)
    }

    companion object {
        private const val MARK = "@@aoc\t"
        private val CONTROL = Regex("""[\t\r\n]+""")

        /** The report on a line of child output, or null when the line is not one. */
        fun decode(line: String): Report? {
            if (!line.startsWith(MARK)) return null
            val fields = line.removePrefix(MARK).split('\t')
            fun nanos(index: Int) = fields[index].toLong().nanoseconds
            return when (fields[0]) {
                "phase" -> Phase(fields[1], fields[2].toDoubleOrNull())
                "timed" -> Timed(Timing(nanos(1), nanos(2), nanos(3), nanos(4), nanos(5), fields[6].toLong(), fields[7].toLongOrNull(), distribution(fields.drop(8))))
                "sections" -> Sectioned(
                    fields[1].toLong(),
                    nanos(2),
                    fields.drop(3).chunked(3).map { (name, time, calls) -> SectionStat(name, time.toLong().nanoseconds, calls.toLong()) },
                )
                "ready" -> Ready
                "todo" -> NotWritten
                "failed" -> Failed(fields[1])
                else -> null
            }
        }

        /** The distribution fields after a timing's own, in the order [encode] writes them. */
        private fun distribution(fields: List<String>): Distribution? {
            if (fields.size < 7) return null
            fun longs(csv: String) = if (csv.isEmpty()) emptyList() else csv.split(',').map(String::toLong)
            val histogram = Histogram(fields[0].toLong(), fields[1].toLong(), longs(fields[3]).map(Long::toInt), fields[2].toInt())
            return Distribution(histogram, fields[4].toLong(), fields[5].toLong(), longs(fields[6]))
        }
    }
}

/** How a child job ended: with its result, or why there is none. */
sealed interface Outcome<out T> {
    data class Done<T>(val value: T) : Outcome<T>
    data object NotWritten : Outcome<Nothing>
    data class Failed(val message: String) : Outcome<Nothing>
}

/** Starts and talks to child JVMs. */
object Fork {
    /** Must match `application.mainClass` in build.gradle.kts; ForkTest checks it exists. */
    const val MAIN_CLASS = "aoc.harness.MainKt"

    /**
     * Starts this program in a new JVM, with the same JVM options and classpath, to run [job]. The
     * child's stderr is passed on through [System.err], so a live progress line can make room for it.
     */
    fun start(job: Job): Process {
        val java = ProcessHandle.current().info().command().orElse("java")
        // Leave out debugger and IDE agents and earlier switches; the child should run as plain as possible.
        val inherited = ManagementFactory.getRuntimeMXBean().inputArguments
            .filterNot { it.startsWith("-agentlib") || it.startsWith("-javaagent") || it.startsWith("-Daoc.") }
        val command = listOf(java) + inherited + job.kind.jvmOptions +
            listOf("-cp", System.getProperty("java.class.path"), MAIN_CLASS, "child") + job.args()
        val process = ProcessBuilder(command).directory(Puzzle.root).start()
        thread(isDaemon = true, name = "child-stderr") {
            process.errorStream.bufferedReader().forEachLine { System.err.println(it) }
        }
        return process
    }

    /**
     * Runs [job] to the end, passing each phase to [onPhase] as it starts. [result] picks the job's
     * own final report out of the stream.
     */
    fun <T> run(job: Job, onPhase: (Report.Phase) -> Unit = {}, result: (Report) -> T?): Outcome<T> {
        val process = start(job)
        var outcome: Outcome<T>? = null
        process.inputStream.bufferedReader().useLines { lines ->
            for (report in lines.mapNotNull(Report::decode)) {
                when (report) {
                    is Report.Phase -> onPhase(report)
                    Report.NotWritten -> outcome = Outcome.NotWritten
                    is Report.Failed -> outcome = Outcome.Failed(report.message)
                    else -> result(report)?.let { outcome = Outcome.Done(it) }
                }
            }
        }
        val exit = process.waitFor()
        return outcome ?: Outcome.Failed("the measuring JVM stopped without a result (exit code $exit)")
    }

    fun measure(day: Int, part: Part, version: Int, onPhase: (Report.Phase) -> Unit): Outcome<Timing> =
        run(Job(Job.Kind.Measure, day, part, version), onPhase) { (it as? Report.Timed)?.timing }

    fun sections(day: Int, part: Part, version: Int): Outcome<Report.Sectioned> =
        run(Job(Job.Kind.Sections, day, part, version)) { it as? Report.Sectioned }

    /** Called in the child: sends one report to the parent. */
    fun send(report: Report) {
        println(report.encode())
        System.out.flush()
    }
}
