package aoc.harness

/** What one `aoc` invocation asks for, checked before anything runs. */
sealed interface Command {
    data object Help : Command

    data class New(val day: Int) : Command

    data class Run(val day: Int, val parts: List<Part>, val version: Int?, val examplesOnly: Boolean) : Command

    data class Split(val day: Int) : Command

    data class Version(val day: Int) : Command

    data class Bench(val day: Int, val parts: List<Part>, val detail: Boolean) : Command

    data object BenchAll : Command

    data class Profile(val day: Int, val parts: List<Part>, val version: Int?) : Command

    /** Started by bench and profile to run one [Job] in a fresh JVM. */
    data class Child(val job: Job) : Command

    companion object {
        /**
         * Reads the arguments after `aoc`. The day may go anywhere among the flags and defaults to
         * [today]. Fails with a [HarnessError] on anything it does not understand.
         */
        fun parse(args: List<String>, today: Int?): Command {
            val name = args.firstOrNull() ?: return Help
            val rest = args.drop(1)
            return when (name) {
                "help", "-h", "--help" -> Help
                "child" -> Child(Job.parse(rest))
                "new" -> Args(name, rest).run { New(day(today)) }
                "run" -> Args(name, rest, Flag.Part, Flag.Version, Flag.Examples).run {
                    Run(day(today), parts(), version(), Flag.Examples in this)
                }
                "split" -> Args(name, rest).run { Split(day(today)) }
                "version" -> Args(name, rest).run { Version(day(today)) }
                "bench" ->
                    if (rest.firstOrNull() == "all") Args("bench all", rest.drop(1)).run { BenchAll }
                    else Args(name, rest, Flag.Part, Flag.Detail).run { Bench(day(today), parts(), Flag.Detail in this) }
                "profile" -> Args(name, rest, Flag.Part, Flag.Version).run { Profile(day(today), parts(), version()) }
                else -> throw HarnessError("Unknown command: $name", "Run `aoc help` to see the commands.")
            }
        }
    }
}

private enum class Flag(val names: List<String>, val value: String? = null) {
    Part(listOf("-p"), "1|2"),
    Version(listOf("-v"), "N"),
    Examples(listOf("-e")),
    Detail(listOf("-d", "--detail")),
}

/** The arguments of one command: at most one day, and only the flags that command takes. */
private class Args(private val command: String, tokens: List<String>, vararg allowed: Flag) {
    private val values = mutableMapOf<Flag, String?>()
    private val day: String?

    init {
        val positional = mutableListOf<String>()
        val iterator = tokens.iterator()
        for (token in iterator) {
            if (!token.startsWith("-")) {
                positional += token
                continue
            }
            val flag = Flag.entries.find { token in it.names } ?: throw HarnessError("Unknown option: $token", "Run `aoc help` to see the options.")
            if (flag !in allowed) throw HarnessError("aoc $command does not take $token")
            values[flag] = if (flag.value == null) null else {
                if (!iterator.hasNext()) throw HarnessError("$token needs a value: $token ${flag.value}")
                iterator.next()
            }
        }
        if (positional.size > 1) throw HarnessError("aoc $command takes one day, not ${positional.joinToString(" ")}")
        day = positional.firstOrNull()
    }

    operator fun contains(flag: Flag) = flag in values

    fun day(today: Int?): Int = when (val given = day) {
        null -> today ?: throw HarnessError("Which day?", "Give a day number, for example: aoc $command 3")
        else -> given.toIntOrNull()?.takeIf { it in DAYS }
            ?: throw HarnessError("Not a puzzle day: $given", "Days run ${DAYS.first} to ${DAYS.last}.")
    }

    fun parts(): List<Part> = values[Flag.Part]?.let { listOf(Part.of(number(it, "-p"))) } ?: Part.entries

    fun version(): Int? = values[Flag.Version]?.let { number(it, "-v").takeIf { v -> v >= 1 } ?: throw HarnessError("Versions start at 1") }

    private fun number(text: String, flag: String) = text.toIntOrNull() ?: throw HarnessError("$flag needs a number, not $text")
}
