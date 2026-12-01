package aoc.harness

import java.io.File

/** The answers in a day's `expected.toml` that runs and tests check against. Blank answers are missing. */
class Answers private constructor(private val values: Map<Pair<InputKind, Part>, String>) {
    operator fun get(kind: InputKind, part: Part): String? = values[kind to part]

    companion object {
        val TEMPLATE = """
            # Answers to check runs and tests against. Blank answers are skipped.
            [example]
            part1 = ""
            part2 = ""

            [real]
            part1 = ""
            part2 = ""

        """.trimIndent()

        fun read(file: File) = if (file.exists()) parse(file.readText()) else Answers(emptyMap())

        /** Reads the small subset of TOML the file uses: `[example]` and `[real]` sections of `partN = value` lines. */
        fun parse(text: String): Answers {
            var kind: InputKind? = null
            val values = buildMap {
                for (line in text.lines().map { it.substringBefore('#').trim() }) {
                    when {
                        line.startsWith("[") -> kind = InputKind.entries.find { it.label == line.removeSurrounding("[", "]").trim() }
                        "=" in line -> {
                            val part = Part.entries.find { "part${it.number}" == line.substringBefore("=").trim() } ?: continue
                            val value = line.substringAfter("=").trim().removeSurrounding("\"")
                            if (value.isNotEmpty()) kind?.let { put(it to part, value) }
                        }
                    }
                }
            }
            return Answers(values)
        }
    }
}
