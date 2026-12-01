package aoc

import java.io.File
import java.io.IOException
import kotlin.concurrent.thread
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

private const val DIM = "\u001b[2m"
private const val RED = "\u001b[31m"
private const val RESET = "\u001b[0m"

private val WARMUP = 1.seconds
private val PROFILE = 5.seconds

/** A profiling child stops on its own after this long, in case the parent died without stopping it. */
private val CHILD_LIMIT = 60.seconds

/**
 * `aoc profile`: records a CPU flame graph of one part with async-profiler, without any change to
 * the code. The part runs again and again in a fresh JVM; after [WARMUP], async-profiler samples it
 * for [PROFILE], so the graph shows the compiled steady state rather than JVM startup. Each graph
 * is written to `build/profile/` and opened in the browser.
 */
fun profile(day: Int, parts: List<Int>, version: Int?) {
    val puzzle = Puzzle(day)
    if (!puzzle.source.exists()) return println("Day $day does not exist yet; create it with `aoc new $day`")
    val chosen = version ?: puzzle.latest
    if (chosen !in puzzle.versions) return println("Day $day has no version $chosen; it has ${puzzle.versions.joinToString()}")
    try {
        puzzle.readInput()
    } catch (e: Exception) {
        return println("$RED${e.message}$RESET")
    }
    for (part in parts) {
        val name = "${puzzle.name}-part$part" + if (puzzle.versions.size > 1) "-v$chosen" else ""
        val output = File(Puzzle.root, "build/profile/$name.html").apply { parentFile.mkdirs() }
        println(" Day $day part $part ${DIM}profiling for $PROFILE after $WARMUP warmup$RESET")
        if (!profileOne(day, part, chosen, output)) return
        println("  ${DIM}flame graph:$RESET ${output.relativeTo(Puzzle.root)}")
        ProcessBuilder("open", output.path).start()
    }
}

/** Profiles one part into [output]. Returns false when profiling could not run. */
private fun profileOne(day: Int, part: Int, version: Int, output: File): Boolean {
    // async-profiler attaches to the running child; the option keeps JDK 21+ from warning about it.
    val child = Fork.start("profile-child", listOf("$day", "$part", "$version"), listOf("-XX:+EnableDynamicAgentLoading"))
    try {
        val lines = child.inputStream.bufferedReader().lineSequence().iterator()
        val first = lines.asSequence().mapNotNull(Fork::parse).firstOrNull()
        when (first?.get(0)) {
            "ready" -> {}
            "todo" -> return false.also { println("  ${DIM}not written yet$RESET") }
            else -> return false.also { println("  $RED${first?.getOrNull(1) ?: "the profiling JVM stopped early"}$RESET") }
        }
        // Keep reading the child's output, or it blocks once a solution prints enough.
        thread(isDaemon = true) { lines.forEachRemaining {} }
        val profiler = try {
            ProcessBuilder(
                "async-profiler", "collect", "-e", "cpu", "-d", "${PROFILE.inWholeSeconds}",
                "--title", output.nameWithoutExtension, "-f", output.path, "${child.pid()}",
            ).redirectOutput(ProcessBuilder.Redirect.DISCARD).redirectError(ProcessBuilder.Redirect.INHERIT).start()
        } catch (_: IOException) {
            println("  ${RED}async-profiler is not installed; enter the project with `devenv shell`$RESET")
            return false
        }
        if (profiler.waitFor() != 0 || !output.exists()) {
            println("  ${RED}async-profiler failed$RESET")
            return false
        }
        return true
    } finally {
        child.destroy()
    }
}

/** Runs in a fresh JVM started by [profile]: warms up, reports ready, then runs the part until stopped. */
internal fun profileChild(day: Int, part: Int, version: Int) {
    val puzzle = Puzzle(day)
    val clock = TimeSource.Monotonic
    try {
        val input = puzzle.readInput()
        fun once() {
            Memos.clear()
            puzzle.solve(part, input, version)
        }
        withBigStack {
            val warmupEnd = clock.markNow() + WARMUP
            do once() while (warmupEnd.hasNotPassedNow())
            Fork.report("ready")
            val limit = clock.markNow() + CHILD_LIMIT
            while (limit.hasNotPassedNow()) once()
        }
    } catch (_: NotImplementedError) {
        Fork.report("todo")
    } catch (e: Throwable) {
        Fork.report("error", e.message ?: e.toString())
    }
}
