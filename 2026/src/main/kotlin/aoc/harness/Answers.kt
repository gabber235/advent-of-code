package aoc.harness

import java.io.File

/**
 * The answers in a day's `expected.toml` that runs and tests check against. Blank answers are
 * missing. When an example file holds several examples, the part's answer is a list with one
 * answer per example, in order: `part1 = ["16", "11", ""]`.
 */
class Answers private constructor(private val values: Map<Pair<InputKind, Part>, List<String?>>) {
    /** The answer for the example at [index] (counting from 0) of the part's example file, or for the real input. */
    operator fun get(kind: InputKind, part: Part, index: Int = 0): String? = values[kind to part]?.getOrNull(index)

    /** How many answers the part has, blank ones included, so a list longer than the examples shows. */
    fun count(kind: InputKind, part: Part): Int = values[kind to part]?.size ?: 0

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

        /**
         * Reads the small subset of TOML the file uses: `[example]` and `[real]` sections of
         * `partN = value` lines, where a value is a string, a bare word, or a list of those.
         */
        fun parse(text: String): Answers {
            var kind: InputKind? = null
            val values = buildMap {
                for (line in text.lines().map { it.substringBefore('#').trim() }) {
                    when {
                        line.startsWith("[") -> kind = InputKind.entries.find { it.label == line.removeSurrounding("[", "]").trim() }
                        "=" in line -> {
                            val part = Part.entries.find { "part${it.number}" == line.substringBefore("=").trim() } ?: continue
                            val values = values(line.substringAfter("=").trim())
                            if (values.any { it != null }) kind?.let { put(it to part, values) }
                        }
                    }
                }
            }
            return Answers(values)
        }

        private val listItem = Regex(""""[^"]*"|[^,\s\[\]]+""")

        private fun values(text: String): List<String?> {
            val items = if (text.startsWith("[")) listItem.findAll(text).map { it.value }.toList() else listOf(text)
            return items.map { item -> item.removeSurrounding("\"").takeIf { it.isNotEmpty() } }
        }
    }
}
