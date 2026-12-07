package aoc.harness

import aoc.Input

/** What one `aoc` invocation asks for, checked before anything runs. */
sealed interface Command {
    data object Help : Command

    data class New(val day: Int) : Command

    /** [input] is [Input.All], [Input.Examples] for `-e`, or [Input.Real] for `-r`. */
    data class Run(val day: Int, val parts: List<Part>, val version: Int?, val input: Input) : Command

    data class Split(val day: Int) : Command

    data class Version(val day: Int) : Command

    data class Bench(val day: Int, val parts: List<Part>, val detail: Boolean) : Command

    data object BenchAll : Command

    data object Export : Command

    data class Profile(val day: Int, val parts: List<Part>, val version: Int?) : Command

    data class Trace(val day: Int) : Command
    data class Extras(val day: Int) : Command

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
            if (name in setOf("help", "-h", "--help")) return Help
            if (name == "child") return Child(Job.parse(rest))
            if (name == "bench" && rest.firstOrNull() == "all") return Args(CommandSpec.BenchAll, rest.drop(1)).run { BenchAll }
            val spec = CommandSpec.entries.find { it.command == name } ?: throw HarnessError("Unknown command: $name", "Run `aoc help` to see the commands.")
            return Args(spec, rest).run {
                when (spec) {
                    CommandSpec.New -> New(day(today))
                    CommandSpec.Run -> Run(day(today), parts(), version(), input())
                    CommandSpec.Split -> Split(day(today))
                    CommandSpec.Version -> Version(day(today))
                    CommandSpec.Bench -> Bench(day(today), parts(), Flag.Detail in this)
                    CommandSpec.BenchAll -> BenchAll
                    CommandSpec.Export -> Export
                    CommandSpec.Profile -> Profile(day(today), parts(), version())
                    CommandSpec.Trace -> Trace(day(today))
                    CommandSpec.Extras -> Extras(day(today))
                    CommandSpec.Test -> throw HarnessError("aoc test runs the Gradle tests", "Run it through devenv: aoc test")
                }
            }
        }
    }
}

enum class Flag(val names: List<String>, val value: String? = null) {
    Part(listOf("-p"), "1|2"),
    Version(listOf("-v"), "N"),
    Examples(listOf("-e")),
    Real(listOf("-r")),
    Detail(listOf("-d", "--detail"));

    val usage get() = "[${names.first()}" + (value?.let { " $it" } ?: "") + "]"
}

/** Every `aoc` command: what it takes and what it does. Both parsing and `aoc help` read it. */
enum class CommandSpec(val command: String, val positional: String, val flags: List<Flag>, val description: String) {
    New("new", "[day]", emptyList(), "create days/dayNN/ and download the input"),
    Run("run", "[day]", listOf(Flag.Part, Flag.Version, Flag.Examples, Flag.Real), "run a day; -e runs only the examples, -r only the real input"),
    Split("split", "[day]", emptyList(), "give each part its own example file"),
    Version("version", "[day]", emptyList(), "copy the newest solution into a new version to rewrite"),
    Bench("bench", "[day]", listOf(Flag.Part, Flag.Detail), "time the real input; -d adds min, max, runs"),
    BenchAll("bench all", "", emptyList(), "time the newest version of every day, with a total"),
    Export("export", "", emptyList(), "benchmark every version of every day into results/ for the site"),
    Profile("profile", "[day]", listOf(Flag.Part, Flag.Version), "open a flame graph of where a part spends its time"),
    Trace("trace", "[day]", emptyList(), "trace the copies in extras/ for the site's replay, then check them"),
    Extras("extras", "[day]", emptyList(), "make the day's site extras with Claude, reviewing each step"),
    Test("test", "", emptyList(), "check every day against its expected.toml");

    val arguments get() = (listOf(positional) + flags.map { it.usage }).filter { it.isNotEmpty() }.joinToString(" ")
}

/** The arguments of one command: at most one day, and only the flags that command takes. */
private class Args(private val spec: CommandSpec, tokens: List<String>) {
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
            if (flag !in spec.flags) throw HarnessError("aoc ${spec.command} does not take $token")
            values[flag] = if (flag.value == null) null else {
                if (!iterator.hasNext()) throw HarnessError("$token needs a value: $token ${flag.value}")
                iterator.next()
            }
        }
        if (positional.size > (if (spec.positional.isEmpty()) 0 else 1)) {
            throw HarnessError("aoc ${spec.command} does not take ${positional.joinToString(" ")}", "It takes: aoc ${spec.command} ${spec.arguments}")
        }
        day = positional.firstOrNull()
    }

    operator fun contains(flag: Flag) = flag in values

    fun day(today: Int?): Int = when (val given = day) {
        null -> today ?: throw HarnessError("Which day?", "Give a day number, for example: aoc ${spec.command} 3")
        else -> given.toIntOrNull()?.takeIf { it in DAYS }
            ?: throw HarnessError("Not a puzzle day: $given", "Days run ${DAYS.first} to ${DAYS.last}.")
    }

    fun parts(): List<Part> = values[Flag.Part]?.let { listOf(Part.of(number(it, "-p"))) } ?: Part.entries

    fun input(): Input = when {
        Flag.Examples in this && Flag.Real in this -> throw HarnessError("-e and -r leave nothing to run", "Leave both out to run the examples and the real input.")
        Flag.Examples in this -> Input.Examples
        Flag.Real in this -> Input.Real
        else -> Input.All
    }

    fun version(): Int? = values[Flag.Version]?.let { number(it, "-v").takeIf { v -> v >= 1 } ?: throw HarnessError("Versions start at 1") }

    private fun number(text: String, flag: String) = text.toIntOrNull() ?: throw HarnessError("$flag needs a number, not $text")
}
