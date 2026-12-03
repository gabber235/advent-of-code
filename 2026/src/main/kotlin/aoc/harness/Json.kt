package aoc.harness

internal fun obj(vararg fields: Pair<String, Any?>) = Json.Object(fields.toList())

/**
 * Just enough JSON for the files the site reads ([DayResult], [TraceFile]). Objects keep their
 * field order, so the output is stable. A value is null, a string, a boolean, a number, a list of
 * values, a map with string keys, or a [Json.Object].
 */
internal sealed interface Json {
    class Object(val fields: List<Pair<String, Any?>>) : Json {
        override fun toString() = fields.joinToString(",", "{", "}") { (name, value) -> quote(name) + ":" + value(value) }
    }

    companion object {
        fun value(value: Any?): String = when (value) {
            null -> "null"
            is Json -> value.toString()
            is String -> quote(value)
            is Boolean, is Int, is Long -> value.toString()
            is Double -> if (value.isFinite()) value.toString() else "null"
            is List<*> -> value.joinToString(",", "[", "]") { value(it) }
            is Map<*, *> -> value.entries.joinToString(",", "{", "}") { (name, item) -> quote(name.toString()) + ":" + value(item) }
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
