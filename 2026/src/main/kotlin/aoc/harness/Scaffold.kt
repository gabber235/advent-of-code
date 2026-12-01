package aoc.harness

import java.io.File

/** What a scaffolding command did to one file, shown as one line. */
private sealed interface FileAction {
    val file: File

    data class Created(override val file: File) : FileAction
    data class Kept(override val file: File) : FileAction
    data class Renamed(override val file: File, val from: File) : FileAction
    data class Downloaded(override val file: File) : FileAction
}

private fun FileAction.print() {
    val path = file.relativeTo(Puzzle.root).path
    println(
        "    " + when (this) {
            is FileAction.Created -> "${"+".green()} $path"
            is FileAction.Kept -> "· $path  kept".dim()
            is FileAction.Renamed -> "${"→".cyan()} $path  ${"from ${from.name}".dim()}"
            is FileAction.Downloaded -> "${"↓".cyan()} $path  ${"downloaded".dim()}"
        },
    )
}

/** Writes [content] to [file] unless it exists already. */
private fun create(file: File, content: String): FileAction {
    if (file.exists()) return FileAction.Kept(file)
    file.parentFile.mkdirs()
    file.writeText(content)
    return FileAction.Created(file)
}

/** `aoc new`: creates the day's solution file, example, and answers file, and downloads its input. */
fun newDay(puzzle: Puzzle) {
    header("Day ${puzzle.day}", "new")
    create(puzzle.sourceOf(1), solutionTemplate(puzzle.day)).print()
    create(File(puzzle.dir, "example.txt"), "").print()
    create(puzzle.answersFile, Answers.TEMPLATE).print()
    if (puzzle.inputFile.exists()) {
        FileAction.Kept(puzzle.inputFile).print()
    } else try {
        downloadInput(puzzle)
        FileAction.Downloaded(puzzle.inputFile).print()
    } catch (e: HarnessError) {
        printFailure(HarnessError("Input not downloaded: ${e.message}", e.hint ?: "It downloads on the first run."))
    }
    println()
}

/**
 * `aoc split`: for a part 2 whose example differs, renames `example.txt` to `example_1.txt` and
 * creates an empty `example_2.txt` to paste the new example into.
 */
fun splitExample(puzzle: Puzzle) {
    header("Day ${puzzle.day}", "one example per part")
    val shared = File(puzzle.dir, "example.txt")
    val (first, second) = Part.entries.map { File(puzzle.dir, "example_${it.number}.txt") }
    when {
        first.exists() -> FileAction.Kept(first)
        shared.exists() -> FileAction.Renamed(first, shared).also { shared.renameTo(first) }
        else -> create(first, "")
    }.print()
    create(second, "").print()
    println()
}

/**
 * `aoc version`: copies the newest solution into the next version, `vN/DayNN.kt`, to rewrite (for
 * example to make it faster) while earlier versions stay as they are. The copy gets its own
 * package, and its play button runs that version.
 */
fun newVersion(puzzle: Puzzle) {
    val from = puzzle.solution()
    val next = Solution(puzzle, from.version + 1)
    header("Day ${puzzle.day}", "new version v${next.version}")
    val code = from.source.readText()
        .replaceFirst(Regex("""^package .*$""", RegexOption.MULTILINE), "package ${next.packageName}")
        .replaceFirst(Regex("""^fun main\(\).*$""", RegexOption.MULTILINE), "fun main() = solve(${puzzle.day}, version = ${next.version})")
    create(next.source, code).print()
    println("      " + "copied from v${from.version}".dim())
    println()
}

private fun solutionTemplate(day: Int) = """
    package day%02d

    import aoc.*

    fun part1(input: String): Any? {
        TODO()
    }

    fun part2(input: String): Any? {
        TODO()
    }

    fun main() = solve($day)

""".trimIndent().format(day)
