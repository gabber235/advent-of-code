package aoc

/**
 * The `aoc` command:
 *
 *     aoc new [day]                       create days/dayNN/ and download its input
 *     aoc run [day] [-p 1|2] [-v N] [-e]  run a day; -e runs only the examples
 *     aoc split [day]                     give each part its own example file
 *     aoc version [day]                   copy the newest solution into a new version to rewrite
 *     aoc bench [day|all] [-p 1|2]        time a day's real input after warmup
 *     aoc profile [day] [-p 1|2] [-v N]   record a flame graph of where a part spends its time
 *
 * The day defaults to today's puzzle, and `run` defaults to its newest version. `aoc test` runs the Gradle tests instead (see devenv.nix).
 */
fun main(args: Array<String>) {
    val command = args.firstOrNull()
    val day = args.getOrNull(1)?.toIntOrNull() ?: runCatching { Puzzle.today() }.getOrNull()
    val part = args.indexOf("-p").takeIf { it >= 0 }?.let { args[it + 1].toInt() }
    val parts = part?.let(::listOf) ?: listOf(1, 2)
    val version = args.indexOf("-v").takeIf { it >= 0 }?.let { args[it + 1].toInt() }
    when {
        // Started by bench and profile in a fresh JVM: day, part, version.
        command == "bench-child" -> args.drop(1).map(String::toInt).let { (d, p, v) -> benchChild(d, p, v) }
        command == "profile-child" -> args.drop(1).map(String::toInt).let { (d, p, v) -> profileChild(d, p, v) }
        command == "bench" && args.getOrNull(1) == "all" -> benchAll()
        command == null || day == null && command in setOf("new", "run", "bench", "profile", "split", "version") -> usage()
        command == "new" -> newDay(day!!)
        command == "run" -> solve(day!!, parts, exampleOnly = "-e" in args, version = version)
        command == "bench" -> bench(day!!, parts)
        command == "profile" -> profile(day!!, parts, version)
        command == "split" -> splitExample(day!!)
        command == "version" -> newVersion(day!!)
        else -> usage()
    }
}

private fun usage() = println(
    """
    aoc new [day]                       create days/dayNN/ and download its input
    aoc run [day] [-p 1|2] [-v N] [-e]  run a day; -e runs only the examples
    aoc split [day]                     give each part its own example file
    aoc version [day]                   copy the newest solution into a new version to rewrite
    aoc bench [day|all] [-p 1|2]        time a day's real input after warmup
    aoc profile [day] [-p 1|2] [-v N]   record a flame graph of where a part spends its time
    aoc test                            check every day against its expected.toml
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

/**
 * For a part 2 whose example differs from part 1: renames `example.txt` to `example_1.txt` and
 * creates an empty `example_2.txt` to paste the new example into.
 */
private fun splitExample(day: Int) {
    val puzzle = Puzzle(day)
    val shared = puzzle.dir.resolve("example.txt")
    val (first, second) = (1..2).map { puzzle.dir.resolve("example_$it.txt") }
    fun path(file: java.io.File) = file.relativeTo(Puzzle.root)
    when {
        first.exists() -> println("  kept    ${path(first)}")
        shared.exists() -> shared.renameTo(first).also { println("  renamed ${path(shared)} to ${first.name}") }
        else -> first.writeText("").also { println("  created ${path(first)}") }
    }
    if (second.exists()) println("  kept    ${path(second)}")
    else second.writeText("").also { println("  created ${path(second)}") }
}

/**
 * Copies the newest solution of a day into the next version, `vN/DayNN.kt`, to rewrite (for example
 * to make it faster) while the earlier versions stay as they are. The copy gets its own package, and
 * its play button runs that version.
 */
private fun newVersion(day: Int) {
    val puzzle = Puzzle(day)
    if (!puzzle.source.exists()) return println("Day $day does not exist yet; create it with `aoc new $day`")
    val from = puzzle.latest
    val next = from + 1
    val target = puzzle.source(next)
    val code = puzzle.source(from).readText()
        .replaceFirst(Regex("""^package .*$""", RegexOption.MULTILINE), "package ${puzzle.packageOf(next)}")
        .replaceFirst(Regex("""^fun main\(\).*$""", RegexOption.MULTILINE), "fun main() = solve($day, version = $next)")
    target.parentFile.mkdirs()
    target.writeText(code)
    println("  created ${target.relativeTo(Puzzle.root)} from version $from")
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
