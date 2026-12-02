package aoc.harness

import aoc.Point
import java.io.File
import java.math.BigInteger
import kotlin.system.exitProcess

/**
 * What [aoc.trace] records: the steps of one run at a time. On only in the JVM that `aoc trace`
 * starts (see the `trace` task in build.gradle.kts); everywhere else [ON] is a constant false, so
 * the JIT removes every trace call, like [Sections.ON].
 */
object Traces {
    const val PROPERTY = "aoc.traces"

    /** Set once per JVM by `-Daoc.traces`. A static final field, so the JIT folds it to a constant. */
    @JvmField
    val ON: Boolean = System.getProperty(PROPERTY) != null

    /** What a run returned, the steps it traced, and how they were sampled (see [TraceRun.sampled]). */
    class Recorded<T>(val value: T, val steps: List<Step>, val sampled: String)

    private class Run(val sampling: Boolean) {
        val steps = mutableListOf<Step>()
        val calls = HashMap<Int, Int>()

        /** Each line where `every` dropped calls, with its `every`. */
        val sampled = sortedMapOf<Int, Int>()
    }

    @Volatile
    private var run: Run? = null

    /**
     * Runs [block] and records the steps traced while it runs. With [sampling], `every` keeps only
     * the first and every Nth call after it (counted per line); without, every call is kept.
     */
    fun <T> record(sampling: Boolean, block: () -> T): Recorded<T> {
        val current = Run(sampling)
        run = current
        try {
            val value = block()
            val sampled = current.sampled.entries.joinToString("; ") { (line, every) -> "line $line: 1 in $every" }.ifEmpty { "all" }
            return Recorded(value, synchronized(current) { current.steps.toList() }, sampled)
        } finally {
            run = null
        }
    }

    @PublishedApi
    internal inline fun step(above: Int, line: Int, every: Int, data: () -> Any?) {
        val at = keep(above, line, every)
        if (at > 0) add(at, data())
    }

    /** The line the step belongs to, or 0 when it is not recorded: no run is going, or sampling drops it. */
    @PublishedApi
    internal fun keep(above: Int, line: Int, every: Int): Int {
        val current = run ?: return 0
        val at = if (line > 0) line else above
        if (!current.sampling || every <= 1) return at
        synchronized(current) {
            val call = current.calls.merge(at, 1, Int::plus)!! - 1
            current.sampled[at] = every
            return if (call % every == 0) at else 0
        }
    }

    /** Records a step, its data copied now ([plain]), so later changes to the solution's objects do not reach it. */
    @PublishedApi
    internal fun add(line: Int, data: Any?) {
        val current = run ?: return
        val step = Step(line, plain(data))
        synchronized(current) { current.steps += step }
    }
}

/**
 * What a `trace` call in a traced copy becomes when it compiles (see [TracedCopy.compiled]):
 * [above] is the nearest original line above the call. Not for solutions; they call [aoc.trace].
 */
inline fun traceAt(above: Int, line: Int = 0, every: Int = 1, data: () -> Any?) {
    if (!Traces.ON) return
    Traces.step(above, line, every, data)
}

/** The package traced copies compile under, so they never clash with the solutions they copy. */
const val TRACED_PACKAGE = "traced"

/** The one rule for what a traced copy adds to its original: whole lines that end in this. */
private const val TRACE_MARK = "// trace"

private fun isTraceLine(line: String) = line.trimEnd().endsWith(TRACE_MARK)

/** Lines with their line breaks, so joining them gives the text back byte for byte. */
private fun linesOf(text: String): List<String> = text.split(Regex("(?<=\n)")).filter { it.isNotEmpty() }

private val traceCall = Regex("""(?<![\w.])trace\s*\(""")
private val traceBlock = Regex("""(?<![\w.])trace\s*\{""")

/**
 * The text of one file of a traced copy: its original solution file with added lines that end in
 * `// trace` (a multi-line trace call has it on every line).
 */
class TracedCopy(val text: String) {
    private val lines = linesOf(text)

    /** The copy without its trace lines; for an honest copy, the original byte for byte. */
    val original: String get() = lines.filterNot(::isTraceLine).joinToString("")

    /** The first line of [original] where this copy without its trace lines differs, or null when it matches byte for byte. */
    fun differenceFrom(original: String): Int? {
        if (this.original == original) return null
        val stripped = linesOf(this.original)
        val expected = linesOf(original)
        val same = stripped.zip(expected).takeWhile { (a, b) -> a == b }.size
        return same + 1
    }

    /**
     * The copy as it compiles for `aoc trace`, line for line, so stack traces point at the copy:
     * its package moves under [TRACED_PACKAGE], and each `trace` call becomes [traceAt] with the
     * nearest original line above it.
     */
    fun compiled(): String {
        var above = 0
        var renamed = false
        return lines.joinToString("") { line ->
            when {
                isTraceLine(line) -> line
                    .replace(traceCall, "aoc.harness.traceAt($above, ")
                    .replace(traceBlock, "aoc.harness.traceAt($above) {")
                else -> {
                    above++
                    if (!renamed && line.startsWith("package ")) {
                        renamed = true
                        "package $TRACED_PACKAGE." + line.removePrefix("package ")
                    } else line
                }
            }
        }
    }
}

/** One file of a traced copy, in `extras/<year>/dayNN/vN/`, and the solution file it copies. */
class CopyFile(val copy: File, val original: File, val version: Int) {
    val name get() = "v$version/${copy.name}"

    /** Why the copy without its trace lines is not the original byte for byte, or null when it is. */
    fun mismatch(): String? {
        val originalPath = original.relativeTo(Puzzle.root.parentFile).path
        if (!original.isFile) return "$name: no solution file $originalPath to copy"
        val line = TracedCopy(copy.readText()).differenceFrom(original.readText()) ?: return null
        return "$name: without its $TRACE_MARK lines it differs from $originalPath at line $line"
    }
}

/** Where the traced copies of a day live: outside the solution folders, never compiled with them. */
fun copiesDir(puzzle: Puzzle) = File(Puzzle.root.parentFile, "extras/$YEAR/${puzzle.name}")

/** Every file of every traced copy of the day, oldest version first. */
fun tracedCopies(puzzle: Puzzle): List<CopyFile> {
    val versions = copiesDir(puzzle).listFiles { file: File -> file.isDirectory && file.name.matches(Regex("""v\d+""")) }.orEmpty()
    return versions.sortedBy { it.name.drop(1).toInt() }.flatMap { dir ->
        val version = dir.name.drop(1).toInt()
        dir.listFiles { file: File -> file.isFile && file.extension == "kt" }.orEmpty().sortedBy { it.name }
            .map { CopyFile(it, File(puzzle.sourceOf(version).parentFile, it.name), version) }
    }
}

/** Fails, naming each file, unless every copy without its trace lines is its original byte for byte. */
private fun checkStrip(copies: List<CopyFile>) {
    val mismatches = copies.mapNotNull { it.mismatch() }
    if (mismatches.isNotEmpty()) {
        throw HarnessError("Strip check failed: a traced copy changes the solution", mismatches.joinToString("\n") + "\nOnly add whole lines that end in $TRACE_MARK.")
    }
}

/**
 * Writes the compiled form ([TracedCopy.compiled]) of every traced copy of every day into the
 * folder given as the only argument, after the strip check. The `prepareTraced` tasks in
 * build.gradle.kts run it from a year folder; the copies there compile in their own source set.
 */
object TracedSources {
    @JvmStatic
    fun main(args: Array<String>) {
        val out = File(args.single())
        try {
            val copies = Puzzle.all().flatMap { tracedCopies(it) }
            checkStrip(copies)
            out.deleteRecursively()
            for (copy in copies) {
                val target = File(out, copy.copy.relativeTo(copy.copy.parentFile.parentFile.parentFile).path)
                target.parentFile.mkdirs()
                target.writeText(TracedCopy(copy.copy.readText()).compiled())
            }
        } catch (e: HarnessError) {
            printFailure(e)
            exitProcess(1)
        }
    }
}

/** One recorded call of `trace`: the original line it belongs to and its data, already [plain]. */
data class Step(val line: Int, val data: Any?)

/**
 * One part of one version on one input. [sampled] says how the steps were thinned: `all`, or for
 * each line where `every` dropped calls, `line 9: 1 in 2`.
 */
data class TraceRun(val version: Int, val part: Part, val sampled: String, val steps: List<Step>)

/** A `trace-<input>.json` for the site: every traced run on one input. */
data class TraceFile(val input: String, val runs: List<TraceRun>)

fun TraceFile.json(): String = obj(
    "input" to input,
    "runs" to runs.map { run ->
        obj(
            "version" to run.version,
            "part" to run.part.number,
            "sampled" to run.sampled,
            "steps" to run.steps.map { obj("line" to it.line, "data" to it.data) },
        )
    },
).toString()

/**
 * A copy of [value] made of what JSON holds: null, strings, booleans, longs, doubles, lists, and
 * maps with string keys. Collections and arrays become lists, a [Point] `{x, y}`, a pair or triple
 * a list, chars and enums strings; anything else becomes its `toString()`.
 */
fun plain(value: Any?): Any? = when (value) {
    null, is String, is Boolean, is Long, is Double -> value
    is Int -> value.toLong()
    is Short -> value.toLong()
    is Byte -> value.toLong()
    is Float -> value.toDouble()
    is BigInteger -> if (value.bitLength() < 64) value.toLong() else value.toString()
    is Char -> value.toString()
    is Enum<*> -> value.name
    is Point -> linkedMapOf("x" to value.x.toLong(), "y" to value.y.toLong())
    is Pair<*, *> -> listOf(plain(value.first), plain(value.second))
    is Triple<*, *, *> -> listOf(plain(value.first), plain(value.second), plain(value.third))
    is Map<*, *> -> value.entries.associateTo(LinkedHashMap()) { (key, item) -> key.toString() to plain(item) }
    is Iterable<*> -> value.map(::plain)
    is Array<*> -> value.map(::plain)
    is IntArray -> value.map { it.toLong() }
    is LongArray -> value.toList()
    is DoubleArray -> value.toList()
    is BooleanArray -> value.toList()
    is CharArray -> value.map { it.toString() }
    else -> value.toString()
}

/**
 * Input lines shorter than this are not checked: short lines (`42`, `L3`, `..#`) also turn up as
 * ordinary counts, names and cells in any trace, so checking them would reject almost every trace,
 * while a line of 8 or more characters is distinctive enough that showing it means showing input.
 */
const val PRIVATE_LINE_LENGTH = 8

/**
 * Answers shorter than this are not checked: values of one or two characters show up in every
 * trace as counts and indexes, and such an answer is easy to guess anyway.
 */
const val PRIVATE_ANSWER_LENGTH = 3

/** A value in a trace: strings (map keys too) are searched, numbers and booleans compared whole. */
private class Scalar(val text: String, val isString: Boolean) {
    fun shows(secret: String) = if (isString) secret in text else text == secret
}

private fun scalars(value: Any?): List<Scalar> = when (value) {
    null -> emptyList()
    is String -> listOf(Scalar(value, isString = true))
    is List<*> -> value.flatMap(::scalars)
    is Map<*, *> -> value.flatMap { (key, item) -> listOf(Scalar(key.toString(), isString = true)) + scalars(item) }
    else -> listOf(Scalar(value.toString(), isString = false))
}

/**
 * The privacy check: each place where this trace shows a raw line of [input] (at least
 * [PRIVATE_LINE_LENGTH] characters) or one of the [answers] (at least [PRIVATE_ANSWER_LENGTH]),
 * such as `v1 part 1, line 9: input line 3`. Never names the secret itself.
 */
fun TraceFile.leaks(input: String, answers: List<String>): List<String> {
    val lines = input.lines().map(String::trim).withIndex().filter { it.value.length >= PRIVATE_LINE_LENGTH }
    val secrets = answers.map(String::trim).filter { it.length >= PRIVATE_ANSWER_LENGTH }.distinct()
    return runs.flatMap { run ->
        run.steps.flatMap { step ->
            val values = scalars(step.data)
            val found = lines.filter { (_, line) -> values.any { it.shows(line) } }.map { "input line ${it.index + 1}" } +
                listOfNotNull("an answer".takeIf { secrets.any { secret -> values.any { it.shows(secret) } } })
            found.map { "v${run.version} part ${run.part.number}, line ${step.line}: $it" }
        }
    }.distinct()
}

/** Traces over this many steps or bytes per input make a replay slow to load; see docs/extras/roles/replay.md. */
private const val STEP_BUDGET = 2_000
private const val BYTE_BUDGET = 1_000_000

/** Where a day's trace files go for the site. */
fun tracesDir(puzzle: Puzzle) = File(Puzzle.root.parentFile, "site/src/extras/$YEAR/${puzzle.day}")

/** One input to trace on, and the parts that read it. */
private class TraceInput(val name: String, val text: String, val parts: List<Part>)

/**
 * The examples, each once, numbered `example-1`, `example-2`, … in the order the parts read them
 * (part 1's example file first). An example both parts read is one input with a run of each part.
 */
private fun exampleInputs(puzzle: Puzzle): List<TraceInput> {
    val readers = LinkedHashMap<String, MutableSet<Part>>()
    for (part in Part.entries) for (example in puzzle.examples(part).filterNotNull()) readers.getOrPut(example) { linkedSetOf() } += part
    return readers.entries.mapIndexed { index, (text, parts) -> TraceInput("example-${index + 1}", text, parts.toList()) }
}

/**
 * `aoc trace`: runs the traced copies of the day in `extras/` on every example and on the
 * developer's input, and writes one [TraceFile] per input to [tracesDir]. The strip check runs
 * first; the privacy check runs on the developer's trace before it is written. `every` applies
 * only to the developer's input; examples are traced in full.
 */
fun traceDay(puzzle: Puzzle) {
    header("Day ${puzzle.day}", "trace")
    if (!Traces.ON) throw HarnessError("Tracing is off in this run", "Run it through devenv, which compiles the traced copies first: aoc trace ${puzzle.day}")
    puzzle.solution()
    val copies = tracedCopies(puzzle)
    if (copies.isEmpty()) throw HarnessError("Day ${puzzle.day} has no traced copies", "The replay artist makes them in extras/$YEAR/${puzzle.name}/vN/.")
    checkStrip(copies)
    println("    " + "✓".green() + " strip check  " + copies.joinToString("  ") { it.name }.dim())

    val solutions = copies.map { it.version }.distinct().map { Solution(puzzle, it, traced = true) }
    val dir = tracesDir(puzzle)
    dir.listFiles { file: File -> file.name.matches(Regex("""trace-example-\d+\.json""")) }.orEmpty().forEach { it.delete() }
    for (input in exampleInputs(puzzle)) {
        write(dir, TraceFile(input.name, solutions.flatMap { solution -> input.parts.mapNotNull { traceRun(solution, it, input) } }.map { it.first }))
    }

    val mine = TraceInput("mine", puzzle.realInput(), Part.entries)
    val recorded = solutions.flatMap { solution -> mine.parts.mapNotNull { traceRun(solution, it, mine) } }
    val trace = TraceFile(mine.name, recorded.map { it.first })
    val answers = Part.entries.mapNotNull { puzzle.answers[InputKind.Real, it] } + recorded.map { it.second }
    val leaks = trace.leaks(mine.text, answers)
    if (leaks.isNotEmpty()) {
        val shown = leaks.take(10) + listOfNotNull("… ${leaks.size - 10} more".takeIf { leaks.size > 10 })
        throw HarnessError("Privacy check failed: the trace of your input shows raw input or an answer", shown.joinToString("\n") + "\ntrace-mine.json is not written.")
    }
    println("    " + "✓".green() + " privacy check  " + "no input lines or answers in trace-mine.json".dim())
    write(dir, trace)
    println()
}

/** Runs one part of a traced copy on [input], with what it answered; null when the part is not written yet. */
private fun traceRun(solution: Solution, part: Part, input: TraceInput): Pair<TraceRun, String>? {
    val recorded = try {
        Traces.record(sampling = input.name == "mine") { withBigStack { solution.solve(part, input.text) } }
    } catch (_: NotImplementedError) {
        return null
    } catch (e: ClassNotFoundException) {
        throw HarnessError("The traced copy of v${solution.version} is not compiled", "Run it through devenv, which compiles it: aoc trace ${solution.puzzle.day}", e)
    } catch (e: Throwable) {
        throw HarnessError("v${solution.version} ${part.label} crashed on ${input.name}: $e")
    }
    return TraceRun(solution.version, part, recorded.sampled, recorded.steps) to recorded.value.toString()
}

private fun write(dir: File, trace: TraceFile) {
    val file = File(dir, "trace-${trace.input}.json")
    val text = trace.json() + "\n"
    dir.mkdirs()
    file.writeText(text)
    val steps = trace.runs.sumOf { it.steps.size }
    val size = text.toByteArray().size.toLong()
    fun count(n: Int, noun: String) = "$n $noun" + if (n == 1) "" else "s"
    val summary = "${count(trace.runs.size, "run")} · ${count(steps, "step")} · ${bytes(size)}"
    val over = steps > STEP_BUDGET || size > BYTE_BUDGET
    println("    " + "✓".green() + " " + file.name.padEnd(22) + (if (over) "$summary  over the budget of $STEP_BUDGET steps or 1 MB; sample with every".yellow() else summary.dim()))
}
