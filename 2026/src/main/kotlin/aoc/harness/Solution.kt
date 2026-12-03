package aoc.harness

import aoc.Slow
import java.io.File
import java.lang.reflect.InvocationTargetException
import java.lang.reflect.Method

/**
 * One existing version of a day's solution: the `part1` and `part2` functions of its file. Get one from
 * [Puzzle.solution]. With [traced], the functions of its traced copy (see [traceDay]) instead.
 */
class Solution internal constructor(val puzzle: Puzzle, val version: Int, private val traced: Boolean = false) {
    init {
        require(version in puzzle.versions) { "Day ${puzzle.day} has no version $version" }
    }

    val packageName get() = puzzle.packageOf(version)
    val source get() = puzzle.sourceOf(version)

    /** `v2` and so on when the day has several versions, null when it has one. */
    val label: String? get() = if (puzzle.versions.size > 1) "v$version" else null

    private val functions: Map<Part, Lazy<Method>> = Part.entries.associateWith { part ->
        lazy { Class.forName((if (traced) "$TRACED_PACKAGE." else "") + "$packageName.${puzzle.fileName.removeSuffix(".kt")}Kt").getMethod("part${part.number}", String::class.java) }
    }

    private fun function(part: Part) = functions.getValue(part).value

    /**
     * Calls the part as a new run, so every memo starts empty (see [Memos]). What the part throws
     * comes out unwrapped, so its stack trace points at the day's code.
     */
    fun solve(part: Part, input: String): Any? {
        Memos.newRun()
        return try {
            function(part).invoke(null, input)
        } catch (e: InvocationTargetException) {
            throw e.cause ?: e
        }
    }

    /** Whether the part carries [Slow], which keeps it out of `aoc bench all`. */
    fun isSlow(part: Part): Boolean = function(part).isAnnotationPresent(Slow::class.java)

    /**
     * Whether any Kotlin file of this version's package calls `section`, so `aoc bench` should
     * measure the shares. Comment lines do not count.
     */
    val usesSections: Boolean
        get() = source.parentFile.listFiles { file: File -> file.isFile && file.extension == "kt" }.orEmpty()
            .any { file -> file.readLines().any { line -> !line.trimStart().startsWith("//") && "section(" in line } }
}

/** Runs [block] on a thread with a 1 GiB stack, so plain deep recursion in a solution works too. */
fun <T> withBigStack(block: () -> T): T {
    var result: Result<T>? = null
    val thread = Thread(null, { result = runCatching(block) }, "solve", 1L shl 30)
    thread.start()
    thread.join()
    return result!!.getOrThrow()
}
