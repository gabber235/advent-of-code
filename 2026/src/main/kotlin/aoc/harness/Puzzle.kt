package aoc.harness

import java.io.File
import java.time.LocalDate
import java.time.ZoneId

const val YEAR = 2026

/** The puzzle days of the year. */
val DAYS = 1..12

/** The puzzle time zone: each puzzle unlocks at midnight here. */
val PUZZLE_ZONE: ZoneId = ZoneId.of("America/New_York")

/**
 * A failure the developer can act on, such as a missing day or a locked input. The harness shows
 * [message] and [hint] instead of a stack trace.
 */
class HarnessError(message: String, val hint: String? = null, cause: Throwable? = null) : Exception(message, cause)

enum class Part(val number: Int) {
    One(1),
    Two(2);

    val label get() = "Part $number"

    companion object {
        fun of(number: Int) = entries.find { it.number == number } ?: throw HarnessError("There is no part $number", "Parts are 1 and 2.")
    }
}

enum class InputKind(val label: String) {
    Example("example"),
    Real("real"),
}

/**
 * One day's folder: `days/dayNN/` with its solution versions, inputs, and expected answers.
 *
 * Version 1 is `DayNN.kt` in package `dayNN`. A rewrite is version 2 in `v2/DayNN.kt` with package
 * `dayNN.v2`, and so on. Part 2 reads `example_2.txt` when it exists, part 1 `example_1.txt`, and
 * both fall back to `example.txt`.
 */
class Puzzle(val day: Int) {
    init {
        require(day in DAYS) { "Day $day is not a puzzle day; days run ${DAYS.first} to ${DAYS.last}" }
    }

    val name = "day%02d".format(day)
    val dir = File(root, "days/$name")
    val fileName = "Day%02d.kt".format(day)
    val inputFile = File(dir, "input.txt")
    val answersFile = File(dir, "expected.toml")

    fun sourceOf(version: Int): File = if (version == 1) File(dir, fileName) else File(dir, "v$version/$fileName")

    fun packageOf(version: Int): String = if (version == 1) name else "$name.v$version"

    /** The versions that exist, oldest first: 1, 2, and so on until the first missing one. */
    val versions: List<Int> by lazy { generateSequence(1) { it + 1 }.takeWhile { sourceOf(it).exists() }.toList() }

    val exists get() = versions.isNotEmpty()

    fun solutions(): List<Solution> = versions.map { Solution(this, it) }

    /** The given version, or the newest one. Fails when the day or that version does not exist. */
    fun solution(version: Int? = null): Solution {
        if (!exists) throw HarnessError("Day $day does not exist yet", "Create it with: aoc new $day")
        val chosen = version ?: versions.last()
        if (chosen !in versions) throw HarnessError("Day $day has no version $chosen", "It has ${versions.joinToString { "v$it" }}.")
        return Solution(this, chosen)
    }

    fun exampleFile(part: Part): File = File(dir, "example_${part.number}.txt").takeIf { it.exists() } ?: File(dir, "example.txt")

    /** The part's example without trailing newlines, or null while it is missing or blank. */
    fun example(part: Part): String? =
        exampleFile(part).takeIf { it.exists() }?.readText()?.trimEnd('\n', '\r')?.takeIf { it.isNotBlank() }

    /** The real input without trailing newlines. Downloads it on first use; see [downloadInput] for the failures. */
    fun realInput(): String {
        if (!inputFile.exists()) downloadInput(this)
        return inputFile.readText().trimEnd('\n', '\r')
    }

    fun input(part: Part, kind: InputKind): String? = when (kind) {
        InputKind.Example -> example(part)
        InputKind.Real -> realInput()
    }

    val answers: Answers by lazy { Answers.read(answersFile) }

    companion object {
        /** The project folder: the nearest one upward from here that has `settings.gradle.kts`. */
        val root: File by lazy {
            generateSequence(File("").absoluteFile) { it.parentFile }
                .firstOrNull { File(it, "settings.gradle.kts").isFile }
                ?: throw HarnessError("Not inside the $YEAR project", "Run aoc from the $YEAR folder or below it.")
        }

        fun all(): List<Puzzle> = DAYS.map(::Puzzle).filter { it.exists }

        /** The puzzle that unlocked most recently, or null outside the puzzle days. */
        fun today(): Int? {
            val now = LocalDate.now(PUZZLE_ZONE)
            return now.dayOfMonth.takeIf { now.year == YEAR && now.monthValue == 12 && it in DAYS }
        }
    }
}
