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
    puzzle.realInput()
    header("Day ${puzzle.day}", listOfNotNull("profile", solution.label).joinToString(" · "))
    for (part in parts) {
        val prefix = "    " + part.label.bold().padEndVisible(9)
        val name = listOfNotNull(puzzle.name, "part${part.number}", solution.label).joinToString("-")
        val output = File(Puzzle.root, "build/profile/$name.html").apply { parentFile.mkdirs() }
        val outcome = withProgress(prefix, "warming up") { progress ->
            record(Job(Job.Kind.Profile, puzzle.day, part, solution.version), output, progress)
        }
        when (outcome) {
            is Outcome.Done -> {
                println(prefix + "✓".green() + " flame graph  " + output.relativeTo(Puzzle.root).path.dim())
                ProcessBuilder("open", output.path).start()
            }
            Outcome.NotWritten -> println(prefix + "not written yet".dim())
            is Outcome.Failed -> println(prefix + "✗ ${outcome.message}".red())
        }
    }
    println()
}

/** Samples [job] into [output] once the child reports it is warm. */
private fun record(job: Job, output: File, progress: Progress): Outcome<File> {
    val child = Fork.start(job)
    try {
        val lines = child.inputStream.bufferedReader().lineSequence().iterator()
        when (val first = lines.asSequence().mapNotNull(Report::decode).firstOrNull()) {
            Report.Ready -> {}
            Report.NotWritten -> return Outcome.NotWritten
            is Report.Failed -> return Outcome.Failed(first.message)
            else -> return Outcome.Failed("the profiling JVM stopped before it was warm")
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
            return Outcome.Failed("async-profiler is not installed; enter the project with `devenv shell`")
        }
        // Its own progress messages would break the progress line, so they only show on failure.
        val log = profiler.inputStream.bufferedReader().readText().trim()
        return if (profiler.waitFor() == 0 && output.exists()) Outcome.Done(output) else Outcome.Failed("async-profiler failed: $log")
    } finally {
        child.destroy()
    }
}
