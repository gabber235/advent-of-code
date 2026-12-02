package aoc.harness

import java.io.File
import java.time.Instant

/**
 * The benchmark of one day, as the showcase site reads it: every version of every part. Every
 * year's harness writes this same shape to `results/<year>/dayNN.json` at the repository root,
 * whatever its language, so the site never needs to know how a year runs. Real inputs and answers
 * never go in it.
 */
data class DayResult(val year: Int, val day: Int, val versions: List<VersionResult>, val at: Instant, val runtime: String)

/** One version of a day's solution; [source] is the path from the repository root. */
data class VersionResult(val version: Int, val source: String, val parts: Map<Part, PartResult>)

sealed interface PartResult {
    /** [sections] is null when the version does not use `section`. */
    data class Timed(val timing: Timing, val sections: Report.Sectioned?) : PartResult

    /** Marked `@Slow`, so it is not benchmarked. */
    data object Slow : PartResult

    data object NotWritten : PartResult

    data class Failed(val message: String) : PartResult
}

/** Bumped when a field changes meaning or goes away; adding a field keeps it. */
private const val SCHEMA = 1

private const val LANGUAGE = "kotlin"

fun DayResult.json(): String = obj(
    "schema" to SCHEMA,
    "year" to year,
    "day" to day,
    "run" to obj("at" to at.toString(), "runtime" to runtime),
    "solutions" to listOf(obj("id" to LANGUAGE, "language" to LANGUAGE, "versions" to versions.map { it.json() })),
).toString()

private fun VersionResult.json() = obj(
    "version" to version,
    "source" to source,
    "parts" to Part.entries.mapNotNull { part -> parts[part]?.json(part) },
)

private fun PartResult.json(part: Part): Json.Object {
    val fields: List<Pair<String, Any?>> = when (this) {
        is PartResult.Timed -> listOf(
            "status" to "timed",
            "median_ns" to timing.median.inWholeNanoseconds,
            "p25_ns" to timing.p25.inWholeNanoseconds,
            "p75_ns" to timing.p75.inWholeNanoseconds,
            "min_ns" to timing.min.inWholeNanoseconds,
            "max_ns" to timing.max.inWholeNanoseconds,
            "runs" to timing.runs,
            "alloc_bytes" to timing.allocated,
            "sections" to sections?.stats.orEmpty().map { stat ->
                obj("name" to stat.name, "share" to stat.time / sections!!.total, "calls_per_run" to stat.calls.toDouble() / sections.runs)
            },
        ) + timing.distribution?.let { d ->
            listOf(
                "median_ci_ns" to listOf(d.medianLow, d.medianHigh),
                "histogram" to obj("from_ns" to d.histogram.from, "to_ns" to d.histogram.to, "counts" to d.histogram.counts, "above" to d.histogram.above),
                "warmup_ns" to d.warmup,
            )
        }.orEmpty()
        PartResult.Slow -> listOf("status" to "slow")
        PartResult.NotWritten -> listOf("status" to "todo")
        is PartResult.Failed -> listOf("status" to "failed", "message" to message)
    }
    return Json.Object(listOf("part" to part.number) + fields)
}

/** The file [DayResult.json] goes to for [day]. */
fun resultsFile(day: Int): File = File(Puzzle.root.parentFile, "results/$YEAR/day%02d.json".format(day))

/**
 * `aoc export`: benchmarks every version of every day like `aoc bench`, sections included, and
 * writes each day to [resultsFile]. Parts marked `@Slow` are left out, as in `aoc bench all`.
 */
fun export() {
    header("Export", "every day · every version → results/$YEAR")
    val runtime = "jvm ${Runtime.version().feature()}"
    for (puzzle in Puzzle.all()) {
        val versions = puzzle.solutions().map { solution ->
            VersionResult(solution.version, solution.source.relativeTo(Puzzle.root.parentFile).invariantSeparatorsPath, exportParts(solution))
        }
        val file = resultsFile(puzzle.day)
        file.parentFile.mkdirs()
        file.writeText(DayResult(YEAR, puzzle.day, versions, Instant.now(), runtime).json() + "\n")
        val failed = versions.sumOf { version -> version.parts.values.count { it is PartResult.Failed } }
        println("    " + "Day ${puzzle.day}".bold() + "  " + "${versions.size} version${if (versions.size == 1) "" else "s"}".dim() + if (failed > 0) "  " + "✗ $failed failed".red() else "")
    }
    println()
}

private fun exportParts(solution: Solution): Map<Part, PartResult> {
    try {
        solution.puzzle.realInput()
    } catch (e: HarnessError) {
        return Part.entries.associateWith { PartResult.Failed(listOfNotNull(e.message, e.hint).joinToString(" ")) }
    }
    val day = solution.puzzle.day
    return Part.entries.associateWith { part ->
        if (solution.isSlow(part)) return@associateWith PartResult.Slow
        val label = "    " + "Day $day · ${solution.label ?: "v1"} · ${part.label}  ".dim()
        val outcome = withProgress(label, "starting") { progress -> Fork.measure(day, part, solution.version) { progress.update(it.name, it.seconds) } }
        when (outcome) {
            is Outcome.Done -> {
                val sections = if (solution.usesSections) (withProgress(label, "timing sections") { Fork.sections(day, part, solution.version) } as? Outcome.Done)?.value else null
                PartResult.Timed(outcome.value, sections)
            }
            Outcome.NotWritten -> PartResult.NotWritten
            is Outcome.Failed -> PartResult.Failed(outcome.message)
        }
    }
}

private fun obj(vararg fields: Pair<String, Any?>) = Json.Object(fields.toList())

/** Just enough JSON for [DayResult]: objects keep their field order, so the output is stable. */
private sealed interface Json {
    class Object(val fields: List<Pair<String, Any?>>) : Json {
        override fun toString() = fields.joinToString(",", "{", "}") { (name, value) -> quote(name) + ":" + value(value) }
    }

    companion object {
        fun value(value: Any?): String = when (value) {
            null -> "null"
            is Json -> value.toString()
            is String -> quote(value)
            is Int, is Long -> value.toString()
            is Double -> if (value.isFinite()) value.toString() else "null"
            is List<*> -> value.joinToString(",", "[", "]") { value(it) }
            else -> error("No JSON for ${value::class}")
        }

        fun quote(text: String) = buildString {
            append('"')
            for (char in text) when {
                char == '"' -> append("\\\"")
                char == '\\' -> append("\\\\")
                char == '\n' -> append("\\n")
                char == '\r' -> append("\\r")
                char == '\t' -> append("\\t")
                char < ' ' -> append("\\u%04x".format(char.code))
                else -> append(char)
            }
            append('"')
        }
    }
}
