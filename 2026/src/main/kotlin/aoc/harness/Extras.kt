package aoc.harness

import java.io.File

/**
 * A solved day's extras for the site (its story, replay, emblem, unwrap and year story beat) are
 * made by the `day-extras` workflow in `.claude/workflows/`, in a background Claude session on the
 * developer's machine. It ends in a pull request on branch `extras/<year>-<dd>`.
 *
 * `aoc run` starts it by itself the first time both real answers are right; `aoc extras` starts it
 * by hand. Setting `AOC_EXTRAS=off` stops the automatic start.
 */

/** The `claude` command line that runs the workflow for a day in the background. */
fun extrasCommand(year: Int, day: Int): List<String> = listOf(
    "claude", "--bg", "--permission-mode", "auto",
    """Run the saved workflow day-extras with args {"year": $year, "day": $day}.""",
)

/** True once a day has extras, or while their pull request is open: its story exists or its branch does. */
fun extrasMade(repo: File, year: Int, day: Int, branches: Set<String>): Boolean {
    if (File(repo, "site/src/extras/$year/$day/story.md").isFile) return true
    val branch = "extras/$year-%02d".format(day)
    return branches.any { it == branch || it.endsWith("/$branch") }
}

fun shouldMakeExtras(bothSolved: Boolean, made: Boolean, setting: String?): Boolean =
    bothSolved && !made && setting?.lowercase() != "off"

/** Starts the workflow for [puzzle] and says how to follow it. */
fun makeExtras(puzzle: Puzzle) {
    val repo = Puzzle.root.parentFile
    val process = try {
        ProcessBuilder(extrasCommand(YEAR, puzzle.day)).directory(repo).redirectErrorStream(true).start()
    } catch (e: java.io.IOException) {
        throw HarnessError("Could not start Claude for the day's extras", "Is the claude command on the PATH? (${e.message})")
    }
    val said = process.inputStream.bufferedReader().readText().trim()
    if (process.waitFor() != 0) throw HarnessError("Claude did not start the day's extras", said.ifEmpty { null })
    println("    " + "✦ making day ${puzzle.day}'s replay, emblem, unwrap and story in the background".green())
    if (said.isNotEmpty()) println("      " + said.dim())
    println("      " + "follow it with `claude agents`; it ends in a pull request on extras/$YEAR-%02d".format(puzzle.day).dim())
}

/** After a run: starts the extras the first time both real answers are right. */
fun maybeMakeExtras(puzzle: Puzzle, bothSolved: Boolean) {
    if (!bothSolved) return
    val made = extrasMade(Puzzle.root.parentFile, YEAR, puzzle.day, gitBranches(Puzzle.root.parentFile))
    if (shouldMakeExtras(bothSolved, made, System.getenv("AOC_EXTRAS"))) makeExtras(puzzle)
}

/** Local and remote branch names, or none when git is not there. */
private fun gitBranches(repo: File): Set<String> = try {
    val process = ProcessBuilder("git", "branch", "--all", "--format=%(refname:short)").directory(repo).start()
    val names = process.inputStream.bufferedReader().readLines().map { it.trim() }.toSet()
    if (process.waitFor() == 0) names else emptySet()
} catch (_: java.io.IOException) {
    emptySet()
}
