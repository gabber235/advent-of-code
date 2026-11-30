package aoc

/**
 * The `aoc` command:
 *
 *     aoc new [day]                    create days/dayNN/ and download its input
 *     aoc run [day] [-p 1|2] [-e]      run a day; -e runs only the examples
 *     aoc bench [day|all] [-p 1|2]     time a day's real input after warmup
 *
 * The day defaults to today's puzzle. `aoc test` runs the Gradle tests instead (see devenv.nix).
 */
fun main(args: Array<String>) {
    val command = args.firstOrNull()
    val day = args.getOrNull(1)?.toIntOrNull() ?: runCatching { Puzzle.today() }.getOrNull()
    val part = args.indexOf("-p").takeIf { it >= 0 }?.let { args[it + 1].toInt() }
    val parts = part?.let(::listOf) ?: listOf(1, 2)
    when {
        command == "bench" && args.getOrNull(1) == "all" -> benchAll()
        command == null || day == null && command in setOf("new", "run", "bench") -> usage()
        command == "new" -> newDay(day!!)
        command == "run" -> solve(day!!, parts, exampleOnly = "-e" in args)
        command == "bench" -> bench(day!!, parts)
        else -> usage()
    }
}

private fun usage() = println(
    """
    aoc new [day]                    create days/dayNN/ and download its input
    aoc run [day] [-p 1|2] [-e]      run a day; -e runs only the examples
    aoc bench [day|all] [-p 1|2]     time a day's real input after warmup
    aoc test                         check every day against its expected.toml
    """.trimIndent(),
)

private fun newDay(day: Int) {
    val puzzle = Puzzle(day)
    puzzle.dir.mkdirs()
    fun create(name: String, content: String) {
        val file = puzzle.dir.resolve(name)
        if (file.exists()) println("  kept    ${file.relativeTo(Puzzle.root)}")
        else file.writeText(content).also { println("  created ${file.relativeTo(Puzzle.root)}") }
    }
    create(puzzle.source.name, TEMPLATE.replace("NN", "%02d".format(day)).replace("DAY", "$day"))
    create("example.txt", "")
    create("expected.toml", EXPECTED)
    if (puzzle.input.exists()) return
    runCatching { puzzle.download() }
        .onSuccess { println("  created ${puzzle.input.relativeTo(Puzzle.root)}") }
        .onFailure { println("  input not downloaded: ${it.message}\n  It downloads on the first run.") }
}

private val TEMPLATE = """
    package dayNN

    import aoc.*

    fun part1(input: String): Any? {
        TODO()
    }

    fun part2(input: String): Any? {
        TODO()
    }

    fun main() = solve(DAY)

""".trimIndent()

private val EXPECTED = """
    # Answers to check runs and tests against. Blank answers are skipped.
    [example]
    part1 = ""
    part2 = ""

    [real]
    part1 = ""
    part2 = ""

""".trimIndent()
