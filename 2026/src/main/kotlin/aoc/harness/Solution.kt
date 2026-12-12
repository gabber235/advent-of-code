package aoc.harness

import aoc.Slow
import aoc.Source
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

    private val functions: Map<Part, Lazy<Method?>> = Part.entries.associateWith { part ->
        lazy { partFunction(Class.forName((if (traced) "$TRACED_PACKAGE." else "") + "$packageName.${puzzle.fileName.removeSuffix(".kt")}Kt"), part) }
    }

    private fun function(part: Part) = functions.getValue(part).value

    /** Whether the day's file defines the part at all; a day may leave `part2` out until it is needed. */
    fun has(part: Part): Boolean = function(part) != null

    /**
     * Calls the part on [input] as a new run, so every memo starts empty (see [Memos]). A part that
     * takes a [Source] is told [source]. What the part throws comes out unwrapped, so its stack
     * trace points at the day's code. A part the file does not define counts as not written yet, as
     * if it called `TODO()`, so benchmarks and traces show it the same way.
     */
    fun solve(part: Part, input: String, source: Source): Any? {
        val function = function(part) ?: throw NotImplementedError("${puzzle.fileName} has no part${part.number}")
        Memos.newRun()
        return callPart(function, input, source)
    }

    /** Whether the part carries [Slow], which keeps it out of `aoc bench all`. */
    fun isSlow(part: Part): Boolean = function(part)?.isAnnotationPresent(Slow::class.java) == true

    /**
     * Whether any Kotlin file of this version's package calls `section`, so `aoc bench` should
     * measure the shares. Comment lines do not count.
     */
    val usesSections: Boolean
        get() = source.parentFile.listFiles { file: File -> file.isFile && file.extension == "kt" }.orEmpty()
            .any { file -> file.readLines().any { line -> !line.trimStart().startsWith("//") && "section(" in line } }
}

/**
 * The `part1` or `part2` function of a day's file class: `partN(input: String, source: Source)` when
 * the part asks which input it solves, else `partN(input: String)`. Null when the file has neither.
 */
internal fun partFunction(fileClass: Class<*>, part: Part): Method? {
    val name = "part${part.number}"
    return runCatching { fileClass.getMethod(name, String::class.java, Source::class.java) }.getOrNull()
        ?: runCatching { fileClass.getMethod(name, String::class.java) }.getOrNull()
}

/** Calls a [partFunction] on [input], passing [source] only when it takes one, and unwraps what it throws. */
internal fun callPart(function: Method, input: String, source: Source): Any? = try {
    if (function.parameterCount == 2) function.invoke(null, input, source) else function.invoke(null, input)
} catch (e: InvocationTargetException) {
    throw e.cause ?: e
}

/** Runs [block] on a thread with a 1 GiB stack, so plain deep recursion in a solution works too. */
fun <T> withBigStack(block: () -> T): T {
    var result: Result<T>? = null
    val thread = Thread(null, { result = runCatching(block) }, "solve", 1L shl 30)
    thread.start()
    thread.join()
    return result!!.getOrThrow()
}
