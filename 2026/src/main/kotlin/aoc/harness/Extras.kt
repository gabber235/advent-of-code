package aoc.harness

import java.io.File

/**
 * A solved day's extras for the site (its story, replay, emblem, unwrap and year story beat) are
 * made with the developer in the loop: the `extras` skill in `.claude/skills/` walks through the
 * story, plans the developer approves, the build, review rounds on their feedback, and the ship.
 * It ends in a pull request on branch `extras/<year>-<dd>`.
 *
 * `aoc run` only hints at it once both real answers are right; `aoc extras` opens the session.
 */

/** The `claude` command line that opens an interactive session running the `extras` skill for a day. */
fun extrasCommand(day: Int): List<String> = listOf("claude", "/extras $day")

/** True once a day has extras, or while their pull request is open: its story exists or its branch does. */
fun extrasMade(repo: File, year: Int, day: Int, branches: Set<String>): Boolean {
    if (File(repo, "site/src/extras/$year/$day/story.md").isFile) return true
    val branch = "extras/$year-%02d".format(day)
    return branches.any { it == branch || it.endsWith("/$branch") }
}

fun shouldHintExtras(bothSolved: Boolean, made: Boolean): Boolean = bothSolved && !made

/** Opens Claude in the foreground at the repository root, running the `extras` skill for [puzzle]. */
fun makeExtras(puzzle: Puzzle) {
    val process = try {
        ProcessBuilder(extrasCommand(puzzle.day)).directory(Puzzle.root.parentFile).inheritIO().start()
    } catch (e: java.io.IOException) {
        throw HarnessError("Could not start Claude for the day's extras", "Is the claude command on the PATH? (${e.message})")
    }
    val code = process.waitFor()
    if (code != 0) throw HarnessError("Claude ended with exit code $code")
}

/** After a run: says how to make the extras once both real answers are right and the day has none yet. */
fun hintExtras(puzzle: Puzzle, bothSolved: Boolean) {
    if (!bothSolved) return
    val repo = Puzzle.root.parentFile
    if (!shouldHintExtras(bothSolved, extrasMade(repo, YEAR, puzzle.day, gitBranches(repo)))) return
    println("    " + "run `aoc extras ${puzzle.day}` (or `/extras ${puzzle.day}` in Claude) to make the site extras".dim())
}

/** Local and remote branch names, or none when git is not there. */
private fun gitBranches(repo: File): Set<String> = try {
    val process = ProcessBuilder("git", "branch", "--all", "--format=%(refname:short)").directory(repo).start()
    val names = process.inputStream.bufferedReader().readLines().map { it.trim() }.toSet()
    if (process.waitFor() == 0) names else emptySet()
} catch (_: java.io.IOException) {
    emptySet()
}
