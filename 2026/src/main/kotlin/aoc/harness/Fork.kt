package aoc.harness

import java.lang.management.ManagementFactory
import kotlin.time.Duration
import kotlin.time.Duration.Companion.nanoseconds

/**
 * Work for a fresh JVM: one part of one solution version on the real input. Each measurement gets
 * its own JVM so the JIT tunes the code for that run only; in a shared JVM, whatever ran first
 * shapes how shared code (Grid, Point, lambdas) is compiled for everything after it.
 */
sealed interface Job {
    val day: Int
    val part: Part
    val version: Int

    /** Times the part (see [measure]). */
    data class Measure(override val day: Int, override val part: Part, override val version: Int) : Job

    /** Runs the part with `section` timing on (see [measureSections]). */
    data class Sections(override val day: Int, override val part: Part, override val version: Int) : Job

    /** Warms up, reports [Report.Ready], then runs the part until stopped, for a profiler to sample. */
    data class Profile(override val day: Int, override val part: Part, override val version: Int) : Job

    fun args(): List<String> = listOf(kind(), "$day", "${part.number}", "$version")

    private fun kind() = when (this) {
        is Measure -> "measure"
        is Sections -> "sections"
        is Profile -> "profile"
    }

    /** The JVM options this job's JVM starts with. */
    val jvmOptions: List<String>
        get() = when (this) {
            is Measure -> emptyList()
            // A static final switch, so the JIT folds every section check to a constant.
            is Sections -> listOf("-D${aoc.harness.Sections.PROPERTY}")
            // async-profiler attaches to the running JVM; without this, JDK 21+ warns about it.
            is Profile -> listOf("-XX:+EnableDynamicAgentLoading")
        }

    companion object {
        fun parse(args: List<String>): Job {
            val (kind, day, part, version) = args.takeIf { it.size == 4 } ?: throw HarnessError("A child job needs: kind day part version")
            val numbers = listOf(day, part, version).map { it.toIntOrNull() ?: throw HarnessError("Not a number in a child job: $it") }
            val (d, p, v) = numbers
            return when (kind) {
                "measure" -> Measure(d, Part.of(p), v)
                "sections" -> Sections(d, Part.of(p), v)
                "profile" -> Profile(d, Part.of(p), v)
                else -> throw HarnessError("Unknown child job: $kind")
            }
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
            listOf("timed", median.inWholeNanoseconds, p25.inWholeNanoseconds, p75.inWholeNanoseconds, min.inWholeNanoseconds, max.inWholeNanoseconds, runs, allocated ?: "")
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
                "timed" -> Timed(Timing(nanos(1), nanos(2), nanos(3), nanos(4), nanos(5), fields[6].toLong(), fields[7].toLongOrNull()))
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
    }
}

/** Starts and talks to child JVMs. */
object Fork {
    private const val MAIN_CLASS = "aoc.harness.MainKt"

    /** Starts this program in a new JVM, with the same JVM options and classpath, to run [job]. */
    fun start(job: Job): Process {
        val java = ProcessHandle.current().info().command().orElse("java")
        // Leave out debugger and IDE agents and earlier switches; the child should run as plain as possible.
        val inherited = ManagementFactory.getRuntimeMXBean().inputArguments
            .filterNot { it.startsWith("-agentlib") || it.startsWith("-javaagent") || it.startsWith("-Daoc.") }
        val command = listOf(java) + inherited + job.jvmOptions +
            listOf("-cp", System.getProperty("java.class.path"), MAIN_CLASS, "child") + job.args()
        return ProcessBuilder(command).directory(Puzzle.root).redirectError(ProcessBuilder.Redirect.INHERIT).start()
    }

    /** Runs [job] to the end, passing each phase to [onPhase] as it starts, and returns the final report. */
    fun run(job: Job, onPhase: (Report.Phase) -> Unit = {}): Report {
        val process = start(job)
        var result: Report? = null
        process.inputStream.bufferedReader().useLines { lines ->
            for (report in lines.mapNotNull(Report::decode)) {
                if (report is Report.Phase) onPhase(report) else result = report
            }
        }
        val exit = process.waitFor()
        return result ?: Report.Failed("the measuring JVM stopped without a result (exit code $exit)")
    }

    /** Called in the child: sends one report to the parent. */
    fun send(report: Report) {
        println(report.encode())
        System.out.flush()
    }
}
