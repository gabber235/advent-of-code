package aoc.harness

import aoc.Point
import aoc.Source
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
 * This many input lines or tokens in their order, however short, are the input itself: a list of
 * them in a trace, or one value per step walking through them, would publish it piece by piece.
 * Three in a row still turn up by chance (`1, 2, 3`); four rarely do.
 */
const val PRIVATE_RUN = 4

/**
 * The runs of [PRIVATE_RUN] input pieces in order, keyed by their text: consecutive non-blank
 * lines (numbered as in the input), and tokens split at whitespace and commas (numbered from 1).
 */
private class InputRuns(input: String) {
    private val lines = runs(input.lines().withIndex().filter { it.value.isNotBlank() }.map { IndexedValue(it.index + 1, it.value.trim()) }, "lines")
    private val tokens = runs(input.split(Regex("""[\s,]+""")).filter { it.isNotEmpty() }.mapIndexed { index, token -> IndexedValue(index + 1, token) }, "tokens")

    private fun runs(pieces: List<IndexedValue<String>>, noun: String): Map<List<String>, String> =
        pieces.windowed(PRIVATE_RUN).reversed().associate { run -> run.map { it.value } to "input $noun ${run.first().index} to ${run.last().index} in order" }

    /** Where [values] holds a run of input lines, else of tokens, in order; null breaks a run. */
    fun findIn(values: List<String?>): String? {
        val windows = values.windowed(PRIVATE_RUN).filter { window -> window.all { it != null } }
        return windows.firstNotNullOfOrNull { lines[it] } ?: windows.firstNotNullOfOrNull { tokens[it] }
    }
}

/** The text a value shows in a sequence, or null for a list or map, which breaks a run. */
private fun scalarText(value: Any?): String? = when (value) {
    null, is List<*>, is Map<*, *> -> null
    is String -> value.trim()
    else -> value.toString()
}

/** Every list inside [value], [value] included. */
private fun lists(value: Any?): List<List<*>> = when (value) {
    is List<*> -> listOf(value) + value.flatMap(::lists)
    is Map<*, *> -> value.values.flatMap(::lists)
    else -> emptyList()
}

/** The scalar leaves of [value] by their path, such as `n` or `pos.x`. */
private fun leaves(value: Any?, path: String = ""): List<Pair<String, String>> = when (value) {
    is List<*> -> value.flatMapIndexed { index, item -> leaves(item, "$path[$index]") }
    is Map<*, *> -> value.entries.flatMap { (key, item) -> leaves(item, if (path.isEmpty()) "$key" else "$path.$key") }
    else -> scalarText(value)?.let { listOf(path to it) }.orEmpty()
}

/**
 * The privacy check: each place where this trace shows a raw line of [input] (at least
 * [PRIVATE_LINE_LENGTH] characters), one of the [answers] (at least [PRIVATE_ANSWER_LENGTH]), or
 * [PRIVATE_RUN] input lines or tokens in their order, in one list or as the same value along the
 * steps of a run. Each reads like `v1 part 1, line 9: input line 3`, and never names the secret.
 */
fun TraceFile.leaks(input: String, answers: List<String>): List<String> {
    val lines = input.lines().map(String::trim).withIndex().filter { it.value.length >= PRIVATE_LINE_LENGTH }
    val secrets = answers.map(String::trim).filter { it.length >= PRIVATE_ANSWER_LENGTH }.distinct()
    val inputRuns = InputRuns(input)
    return runs.flatMap { run ->
        fun at(line: Int, found: String) = "v${run.version} part ${run.part.number}, line $line: $found"
        val inSteps = run.steps.flatMap { step ->
            val values = scalars(step.data)
            val found = lines.filter { (_, line) -> values.any { it.shows(line) } }.map { "input line ${it.index + 1}" } +
                listOfNotNull("an answer".takeIf { secrets.any { secret -> values.any { it.shows(secret) } } }) +
                lists(step.data).mapNotNull { list -> inputRuns.findIn(list.map(::scalarText)) }
            found.map { at(step.line, it) }
        }
        val leavesByPath = run.steps.flatMap { step -> leaves(step.data).map { (path, text) -> Triple(path, step.line, text) } }.groupBy { it.first }
        val alongSteps = leavesByPath.values.mapNotNull { sequence ->
            inputRuns.findIn(sequence.map { it.third })?.let { at(sequence.first().second, it) }
        }
        inSteps + alongSteps
    }.distinct()
}

/** Traces over this many steps or bytes per input make a replay slow to load; see docs/extras/roles/replay.md. */
private const val STEP_BUDGET = 2_000
private const val BYTE_BUDGET = 1_000_000

/** Where a day's trace files go for the site. */
fun tracesDir(puzzle: Puzzle) = File(Puzzle.root.parentFile, "site/src/extras/$YEAR/${puzzle.day}")

/** One input to trace on, the parts that read it, and whether it is an example or the developer's input. */
private class TraceInput(val name: String, val text: String, val parts: List<Part>, val kind: InputKind = InputKind.Example) {
    /** What [part] is told it solves: the real input, or its own number for this example (`example-2` may be part 2's example 1). */
    fun source(puzzle: Puzzle, part: Part): Source = when (kind) {
        InputKind.Real -> Source.Real
        InputKind.Example -> Source.Example(puzzle.examples(part).indexOf(text) + 1)
    }
}

/**
 * The examples, each once, numbered `example-1`, `example-2`, … in the order the parts read them
 * (part 1's example file first). An example both parts read is one input with a run of each part.
 */
private fun exampleInputs(puzzle: Puzzle): List<TraceInput> {
    val readers = LinkedHashMap<String, MutableSet<Part>>()
    for (part in Part.entries) for (example in puzzle.examples(part).filterNotNull()) readers.getOrPut(example) { linkedSetOf() } += part
    return readers.entries.mapIndexed { index, (text, parts) -> TraceInput("example-${index + 1}", text, parts.toList()) }
}

/** Shows at most this many findings of a failed check, so a trace that fails everywhere stays readable. */
private const val SHOWN_FINDINGS = 10

private fun findings(found: List<String>, note: String) =
    (found.take(SHOWN_FINDINGS) + listOfNotNull("… ${found.size - SHOWN_FINDINGS} more".takeIf { found.size > SHOWN_FINDINGS }) + note).joinToString("\n")

/**
 * `aoc trace`: runs the traced copies of the day in `extras/` on every example and on the
 * developer's input, and writes one [TraceFile] per input to [tracesDir]. Nothing is written
 * unless three checks pass: the strip check first, then the answer check (every traced run answers
 * like the solution, so no trace call changed what the code does), then the privacy check on the
 * developer's trace. `every` applies only to the developer's input; examples are traced in full.
 */
fun traceDay(puzzle: Puzzle) {
    header("Day ${puzzle.day}", "trace")
    if (!Traces.ON) throw HarnessError("Tracing is off in this run", "Run it through devenv, which compiles the traced copies first: aoc trace ${puzzle.day}")
    puzzle.solution()
    val copies = tracedCopies(puzzle)
    if (copies.isEmpty()) throw HarnessError("Day ${puzzle.day} has no traced copies", "The replay artist makes them in extras/$YEAR/${puzzle.name}/vN/.")
    checkStrip(copies)
    println("    " + "✓".green() + " strip check  " + copies.joinToString("  ") { it.name }.dim())

    val versions = copies.map { it.version }.distinct()
    val mine = TraceInput("mine", puzzle.realInput(), Part.entries, InputKind.Real)
    val inputs = exampleInputs(puzzle) + mine
    val traced = inputs.flatMap { input -> versions.flatMap { version -> input.parts.mapNotNull { traceRun(Solution(puzzle, version, traced = true), it, input) } } }

    val changed = traced.filter { it.answer != it.reference() }.map { "v${it.run.version} ${it.run.part.label} on ${it.input.name}" }
    if (changed.isNotEmpty()) throw HarnessError("Answer check failed: a traced copy answers differently from the solution", findings(changed, "A trace call changed what the code does; trace data must only read."))
    println("    " + "✓".green() + " answer check  " + "every traced run answers like the solution".dim())

    val onMine = traced.filter { it.input == mine }
    val answers = Part.entries.mapNotNull { puzzle.answers[InputKind.Real, it] } + onMine.map { it.answer }
    val leaks = TraceFile(mine.name, onMine.map { it.run }).leaks(mine.text, answers)
    if (leaks.isNotEmpty()) throw HarnessError("Privacy check failed: the trace of your input shows raw input or an answer", findings(leaks, "Nothing is written."))
    println("    " + "✓".green() + " privacy check  " + "no input or answers in trace-mine.json".dim())

    val dir = tracesDir(puzzle)
    dir.listFiles { file: File -> file.name.matches(Regex("""trace-example-\d+\.json""")) }.orEmpty().forEach { it.delete() }
    for (input in inputs) write(dir, TraceFile(input.name, traced.filter { it.input == input }.map { it.run }))
    println()
}

/** One traced run with what it answered. */
private class Traced(val input: TraceInput, val solution: Solution, val run: TraceRun, val answer: String) {
    /**
     * What the solution answers on the same input: the answer in expected.toml, or else the
     * untraced solution's own answer, null when it is not written or crashes.
     */
    fun reference(): String? {
        val puzzle = solution.puzzle
        val expected = when (input.kind) {
            InputKind.Real -> puzzle.answers[InputKind.Real, run.part]
            InputKind.Example -> puzzle.cases(run.part, InputKind.Example).firstOrNull { it.input == input.text }?.expected
        }
        return expected ?: runCatching { withBigStack { Solution(puzzle, run.version).solve(run.part, input.text, input.source(puzzle, run.part)) }.toString() }.getOrNull()
    }
}

/** Runs one part of a traced copy on [input]; null when the part is not written yet. */
private fun traceRun(solution: Solution, part: Part, input: TraceInput): Traced? {
    val recorded = try {
        Traces.record(sampling = input.kind == InputKind.Real) { withBigStack { solution.solve(part, input.text, input.source(solution.puzzle, part)) } }
    } catch (_: NotImplementedError) {
        return null
    } catch (e: ClassNotFoundException) {
        throw HarnessError("The traced copy of v${solution.version} is not compiled", "Run it through devenv, which compiles it: aoc trace ${solution.puzzle.day}", e)
    } catch (e: Throwable) {
        throw HarnessError("v${solution.version} ${part.label} crashed on ${input.name}: $e")
    }
    return Traced(input, solution, TraceRun(solution.version, part, recorded.sampled, recorded.steps), recorded.value.toString())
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
