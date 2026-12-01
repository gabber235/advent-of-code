package aoc.harness

import aoc.Slow
import java.lang.reflect.InvocationTargetException
import java.lang.reflect.Method

/** One version of a day's solution: the `part1` and `part2` functions of its file. */
class Solution(val puzzle: Puzzle, val version: Int) {
    val packageName = if (version == 1) puzzle.name else "${puzzle.name}.v$version"
    val source get() = puzzle.sourceOf(version)

    /** `v2` and so on when the day has several versions, null when it has one. */
    val label: String? get() = if (puzzle.versions.size > 1) "v$version" else null

    private val functions: Map<Part, Lazy<Method>> = Part.entries.associateWith { part ->
        lazy { Class.forName("$packageName.${puzzle.fileName.removeSuffix(".kt")}Kt").getMethod("part${part.number}", String::class.java) }
    }

    private fun function(part: Part) = functions.getValue(part).value

    /** Calls the part. What the part throws comes out unwrapped, so its stack trace points at the day's code. */
    fun solve(part: Part, input: String): Any? = try {
        function(part).invoke(null, input)
    } catch (e: InvocationTargetException) {
        throw e.cause ?: e
    }

    /** Whether the part carries [Slow], which keeps it out of `aoc bench all`. */
    fun isSlow(part: Part): Boolean = function(part).isAnnotationPresent(Slow::class.java)

    /** Whether the file times phases with `section`, so `aoc bench` should measure their shares. */
    val usesSections get() = "section(" in source.readText()
}

/** Runs [block] on a thread with a 1 GiB stack, so plain deep recursion in a solution works too. */
fun <T> withBigStack(block: () -> T): T {
    var result: Result<T>? = null
    val thread = Thread(null, { result = runCatching(block) }, "solve", 1L shl 30)
    thread.start()
    thread.join()
    return result!!.getOrThrow()
}
