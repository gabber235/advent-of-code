package aoc

import java.io.File
import java.lang.reflect.InvocationTargetException
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

const val YEAR = 2026

/**
 * Marks a part that takes too long to benchmark: `aoc bench all` skips it and leaves it out of the
 * total. `aoc bench <day>` still benchmarks it when asked by name.
 *
 * ```
 * @Slow
 * fun part2(input: String): Any? { ... }
 * ```
 */
@Target(AnnotationTarget.FUNCTION)
@Retention(AnnotationRetention.RUNTIME)
annotation class Slow

/**
 * One day's folder: its solution files, inputs, and expected answers.
 *
 * The first solution is version 1, `DayNN.kt` in package `dayNN`. A rewrite, such as a faster one,
 * is version 2 in `v2/DayNN.kt` with package `dayNN.v2`, and so on. `aoc version` creates the next one.
 */
class Puzzle(val day: Int) {
    val name = "day%02d".format(day)
    val dir = File(root, "days/$name")
    private val fileName = "Day%02d.kt".format(day)
    val source = File(dir, fileName)
    val input = File(dir, "input.txt")

    /** The solution file of a version. */
    fun source(version: Int): File = if (version == 1) source else File(dir, "v$version/$fileName")

    /** The versions that exist, oldest first: 1, 2, and so on until the first missing one. */
    val versions: List<Int> get() = generateSequence(1) { it + 1 }.takeWhile { source(it).exists() }.toList()

    /** The newest version, which runs by default. */
    val latest: Int get() = versions.lastOrNull() ?: 1

    /** The package of a version: `dayNN`, or `dayNN.vN` for a later one. */
    fun packageOf(version: Int): String = if (version == 1) name else "$name.v$version"

    /** The example for a part: `example_N.txt` when the parts have their own examples, else the shared `example.txt`. */
    fun example(part: Int): File = File(dir, "example_$part.txt").takeIf { it.exists() } ?: File(dir, "example.txt")

    /** The answer written in expected.toml for this kind of run, or null when it is still blank. */
    fun expected(part: Int, example: Boolean): String? = expectedAnswers()["${if (example) "example" else "real"}.part$part"]

    /** `part1` or `part2` from the solution file of a version. */
    private fun method(part: Int, version: Int) =
        Class.forName("${packageOf(version)}.Day%02dKt".format(day)).getMethod("part$part", String::class.java)

    /** Whether the part carries [Slow], which keeps it out of `aoc bench all`. */
    fun isSlow(part: Int, version: Int = latest): Boolean = method(part, version).isAnnotationPresent(Slow::class.java)

    fun solve(part: Int, input: String, version: Int = latest): Any? {
        return try {
            method(part, version).invoke(null, input)
        } catch (e: InvocationTargetException) {
            throw e.cause ?: e
        }
    }

    /** The real input, downloaded on first use. */
    fun readInput(): String {
        if (!input.exists()) download()
        return input.readText().trimEnd('\n', '\r')
    }

    fun download() {
        val unlock = ZonedDateTime.of(YEAR, 12, day, 0, 0, 0, 0, ZoneId.of("America/New_York"))
        check(ZonedDateTime.now() >= unlock) { "Day $day unlocks at ${unlock.withZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime()}" }
        val session = System.getenv("AOC_SESSION")?.takeIf { it.isNotBlank() } ?: secretspec("AOC_SESSION")
            ?: error("No AOC_SESSION. Store it with `secretspec set AOC_SESSION` in ${root.path}, or paste the input into ${input.path}.")
        val request = HttpRequest.newBuilder(URI("https://adventofcode.com/$YEAR/day/$day/input"))
            .header("Cookie", "session=$session")
            .header("User-Agent", "personal advent-of-code input downloader (Kotlin)")
            .build()
        val response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString())
        check(response.statusCode() == 200) {
            "Downloading the input of day $day gave HTTP ${response.statusCode()}: ${response.body().trim().take(200)}"
        }
        dir.mkdirs()
        input.writeText(response.body())
    }

    private fun expectedAnswers(): Map<String, String> {
        val file = File(dir, "expected.toml")
        if (!file.exists()) return emptyMap()
        // A small subset of TOML: [section] headers and key = "value" or key = 123 lines.
        var section = ""
        return buildMap {
            for (line in file.readLines().map { it.substringBefore('#').trim() }) {
                when {
                    line.startsWith("[") -> section = line.removeSurrounding("[", "]").trim()
                    "=" in line -> {
                        val value = line.substringAfter("=").trim().removeSurrounding("\"")
                        if (value.isNotEmpty()) put("$section.${line.substringBefore("=").trim()}", value)
                    }
                }
            }
        }
    }

    companion object {
        /** The project folder: the nearest one upward from here that has `settings.gradle.kts`. */
        val root: File by lazy {
            generateSequence(File("").absoluteFile) { it.parentFile }
                .firstOrNull { File(it, "settings.gradle.kts").isFile }
                ?: error("Run from inside the 2026 project folder")
        }

        fun all(): List<Puzzle> = (1..25).map(::Puzzle).filter { it.source.exists() }

        /** The puzzle that unlocked most recently, in the puzzle's time zone. */
        fun today(): Int {
            val now = LocalDate.now(ZoneId.of("America/New_York"))
            return if (now.year == YEAR && now.monthValue == 12) now.dayOfMonth else error("Give a day number; it is not December $YEAR yet")
        }

        private fun secretspec(name: String): String? = runCatching {
            val process = ProcessBuilder("secretspec", "get", name, "--reason", "download an Advent of Code puzzle input").directory(root).redirectError(ProcessBuilder.Redirect.INHERIT).start()
            process.inputStream.bufferedReader().readText().trim().takeIf { process.waitFor() == 0 && it.isNotEmpty() }
        }.getOrNull()
    }
}

/** Runs [block] on a thread with a 1 GiB stack, so plain deep recursion works too. */
fun <T> withBigStack(block: () -> T): T {
    var result: Result<T>? = null
    val thread = Thread(null, { result = runCatching(block) }, "solve", 1L shl 30)
    thread.start()
    thread.join()
    return result!!.getOrThrow()
}
