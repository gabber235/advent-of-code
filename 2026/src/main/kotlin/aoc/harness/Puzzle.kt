package aoc.harness

import aoc.Source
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
 * One input a part runs on, such as `example 2` or `real`, with the answer expected.toml gives for
 * it and the [source] a part that asks for it is told.
 */
class Case(val label: String, val input: String, val expected: String?, val source: Source)

/** The line between two examples in one example file. */
const val EXAMPLE_SEPARATOR = "---"

private val separatorLine = Regex("""^[ \t]*$EXAMPLE_SEPARATOR[ \t]*\r?$""", RegexOption.MULTILINE)

/** Splits an example file at lines of [EXAMPLE_SEPARATOR]; see [Puzzle.examples]. */
fun splitExamples(text: String): List<String?> =
    text.split(separatorLine).map { it.trim('\n', '\r').takeIf { example -> example.isNotBlank() } }

/**
 * One day's folder: `days/dayNN/` with its solution versions, inputs, and expected answers.
 *
 * Version 1 is `DayNN.kt` in package `dayNN`. A rewrite is version 2 in `v2/DayNN.kt` with package
 * `dayNN.v2`, and so on. Part 2 reads `example_2.txt` when it exists, part 1 `example_1.txt`, and
 * both fall back to `example.txt`. An example file may hold several examples, each on its own
 * lines between lines of `---`.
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

    /**
     * The examples in the part's example file, split at lines of `---`, without surrounding
     * newlines. A blank example is null, so the others keep their place for their answers.
     */
    fun examples(part: Part): List<String?> {
        val file = exampleFile(part).takeIf { it.exists() } ?: return emptyList()
        return splitExamples(file.readText())
    }

    /** The real input without trailing newlines. Downloads it on first use; see [downloadInput] for the failures. */
    fun realInput(): String {
        if (!inputFile.exists()) downloadInput(this)
        return inputFile.readText().trimEnd('\n', '\r')
    }

    /**
     * What the part runs on for [kind], each with its expected answer: every non-blank example, or
     * the real input. Fails when the real input cannot be downloaded.
     */
    fun cases(part: Part, kind: InputKind): List<Case> = when (kind) {
        InputKind.Example -> examples(part).let { examples -> examples.indices.mapNotNull { exampleCase(part, examples, it) } }
        InputKind.Real -> listOf(Case(kind.label, realInput(), answers[kind, part], Source.Real))
    }

    /**
     * Example [number] of the part, counted from 1 as in `example 2`, with its expected answer. Fails
     * when the part's example file has no such example or it is blank.
     */
    fun example(part: Part, number: Int): Case {
        val examples = examples(part)
        val file = exampleFile(part).name
        if (examples.isEmpty()) throw HarnessError("Part ${part.number} has no example yet", "Add one to $file.")
        if (number !in 1..examples.size) {
            throw HarnessError("Part ${part.number} has no example $number", "$file holds ${examples.size}, counted from 1.")
        }
        return exampleCase(part, examples, number - 1) ?: throw HarnessError("Example $number of part ${part.number} is blank", "Fill it in $file.")
    }

    private fun exampleCase(part: Part, examples: List<String?>, index: Int): Case? {
        val label = if (examples.size > 1) "${InputKind.Example.label} ${index + 1}" else InputKind.Example.label
        return examples[index]?.let { Case(label, it, answers[InputKind.Example, part, index], Source.Example(index + 1)) }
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
