package aoc.harness

import java.io.File
import java.io.IOException
import kotlin.concurrent.thread
import kotlin.time.Duration.Companion.seconds

private val SAMPLE = 5.seconds

/**
 * `aoc profile`: records a CPU flame graph of each chosen part with async-profiler, without any
 * change to the code. The part runs again and again in a fresh JVM; once it is warm, async-profiler
 * samples it for [SAMPLE], so the graph shows the compiled steady state rather than JVM startup.
 * Each graph goes to `build/profile/` and opens in the browser.
 */
fun profile(solution: Solution, parts: List<Part>) {
    val puzzle = solution.puzzle
    puzzle.input(parts.first(), InputKind.Real)
    header("Day ${puzzle.day}", listOfNotNull("profile", solution.label).joinToString(" · "))
    for (part in parts) {
        val prefix = "    " + part.label.bold().padEndVisible(9)
        val name = listOfNotNull(puzzle.name, "part${part.number}", solution.label).joinToString("-")
        val output = File(Puzzle.root, "build/profile/$name.html").apply { parentFile.mkdirs() }
        val failure = withProgress(prefix, "warming up") { progress -> record(Job.Profile(puzzle.day, part, solution.version), output, progress) }
        if (failure != null) {
            println(prefix + failure)
            continue
        }
        println(prefix + "✓".green() + " flame graph  " + output.relativeTo(Puzzle.root).path.dim())
        ProcessBuilder("open", output.path).start()
    }
    println()
}

/** Samples [job] into [output]. Returns a message when it could not, or null when it did. */
private fun record(job: Job.Profile, output: File, progress: Progress): String? {
    val child = Fork.start(job)
    try {
        val lines = child.inputStream.bufferedReader().lineSequence().iterator()
        when (val first = lines.asSequence().mapNotNull(Report::decode).firstOrNull()) {
            Report.Ready -> {}
            Report.NotWritten -> return "not written yet".dim()
            is Report.Failed -> return "✗ ${first.message}".red()
            else -> return "✗ the profiling JVM stopped early".red()
        }
        // Keep reading the child's output, or it blocks once a solution prints enough.
        thread(isDaemon = true) { lines.forEachRemaining {} }
        progress.update("sampling", SAMPLE.inWholeSeconds.toDouble())
        val profiler = try {
            ProcessBuilder(
                "async-profiler", "collect", "-e", "cpu", "-d", "${SAMPLE.inWholeSeconds}",
                "--title", output.nameWithoutExtension, "-f", output.path, "${child.pid()}",
            ).redirectErrorStream(true).start()
        } catch (_: IOException) {
            return "✗ async-profiler is not installed; enter the project with `devenv shell`".red()
        }
        // Its own progress messages would break the progress line, so they only show on failure.
        val log = profiler.inputStream.bufferedReader().readText().trim()
        return if (profiler.waitFor() == 0 && output.exists()) null else "✗ async-profiler failed: $log".red()
    } finally {
        child.destroy()
    }
}
