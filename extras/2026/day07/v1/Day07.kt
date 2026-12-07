package day07

import aoc.*
import com.microsoft.z3.Context
import com.microsoft.z3.RealExpr
import com.microsoft.z3.Status
import me.alllex.parsus.parser.Grammar
import me.alllex.parsus.parser.Parser
import me.alllex.parsus.parser.map
import me.alllex.parsus.parser.or
import me.alllex.parsus.parser.times
import me.alllex.parsus.parser.unaryMinus
import me.alllex.parsus.token.literalToken
import me.alllex.parsus.token.regexToken
import com.microsoft.z3.Expr // trace
import com.microsoft.z3.RatNum // trace
import kotlin.math.roundToInt // trace

private sealed interface Instruction {
    data class Coord(
        val x: Int,
        val y: Int,
    ) : Instruction

    data class Relative(
        val source: String,
        val dx: Int,
        val dy: Int,
    ) : Instruction

    data class Between(
        val source: String,
        val target: String,
    ) : Instruction
}

private object Parse : Grammar<Pair<String, Instruction>>() {
    init {
        regexToken("""\s+""", ignored = true)
    }

    val numTok by regexToken("""[+-]?\d+""")

    val commaTok by literalToken(",")
    val isTok by literalToken("is")
    val atTok by literalToken("at")
    val betweenTok by literalToken("between")
    val andTok by literalToken("and")
    val fromTok by literalToken("from")

    val number by numTok map { it.text.removePrefix("+").toInt() }
    val id by regexToken("""[A-Z]+""") map { it.text }

    val cord by -atTok * number * -commaTok * number map { (x, y) -> Instruction.Coord(x, y) }
    val relative by number * -commaTok * number * -fromTok * id map { (x, y, source) -> Instruction.Relative(source, x, y) }
    val between by -betweenTok * id * -andTok * id map { (source, target) -> Instruction.Between(source, target) }

    val instruction by cord or relative or between
    override val root: Parser<Pair<String, Instruction>> by id * -isTok * instruction map { (id, instruction) -> id to instruction }
}
// An input of a few lines is an example: traced clue by clue, its names and numbers shown. A longer one is the // trace
// developer's: its names, numbers and coordinates are the input and its two spots the answers, so the trace keys // trace
// each spot by the order its name first turns up in the input (`key`), places it as a cell on a 100 by 100 grid // trace
// over the box of every coordinate clue (`cell`, the same box in both parts), and keeps every name, number and // trace
// answer out (null), which the watch shows hidden. Its parses and part 2's loop come in chunks. // trace
var example = true // trace
val order = HashMap<String, Int>() // trace
var box = doubleArrayOf(0.0, 0.0, 1.0, 1.0) // trace
var depth = 0 // trace
var returned: Point? = null // trace
val slots = HashMap<String, Int>() // trace
const val CHUNK = 50 // trace
const val CLUE_CHUNK = 25 // trace
fun setUp(input: String) { // trace
    example = input.lines().size <= 20 // trace
    order.clear(); slots.clear(); depth = 0; returned = null // trace
    for (line in input.lines()) for (name in Regex("""[A-Z]+""").findAll(line)) order.getOrPut(name.value) { order.size } // trace
    val coords = input.lines().mapNotNull { Regex("""at (-?\d+),(-?\d+)""").find(it) }.map { it.groupValues[1].toDouble() to it.groupValues[2].toDouble() } // trace
    box = doubleArrayOf(coords.minOf { it.first }, coords.minOf { it.second }, coords.maxOf { it.first }, coords.maxOf { it.second }) // trace
} // trace
fun key(name: String): Any = if (example) name else order.getValue(name) // trace
fun shown(value: Any?): Any? = if (example) value else null // trace
fun scale(v: Double, lo: Double, hi: Double): Int = ((v - lo) * 99.0 / maxOf(1.0, hi - lo)).roundToInt() // trace
fun cellOf(x: Double, y: Double): List<Any> = if (example) listOf(x, y) else listOf(scale(x, box[0], box[2]), scale(y, box[1], box[3])) // trace
fun cell(p: Point): List<Any> = cellOf(p.x.toDouble(), p.y.toDouble()) // trace
fun num(e: Expr<*>): Double = (e as? RatNum)?.let { it.bigIntNumerator.toDouble() / it.bigIntDenominator.toDouble() } ?: e.toString().toDouble() // trace
fun sign(n: Int) = if (n < 0) "$n" else "+$n" // trace
private fun kindOf(instruction: Instruction) = when (instruction) { is Instruction.Coord -> "at"; is Instruction.Relative -> "from"; is Instruction.Between -> "between" } // trace
private fun clue(instruction: Instruction) = when (instruction) { // trace
    is Instruction.Coord -> "at ${instruction.x},${instruction.y}" // trace
    is Instruction.Relative -> "${sign(instruction.dx)},${sign(instruction.dy)} from ${instruction.source}" // trace
    is Instruction.Between -> "between ${instruction.source} and ${instruction.target}" // trace
} // trace
private fun names(id: String, instruction: Instruction) = listOf(id) + when (instruction) { is Instruction.Coord -> emptyList(); is Instruction.Relative -> listOf(instruction.source); is Instruction.Between -> listOf(instruction.source, instruction.target) } // trace
// A clue card: its place in the list, its kind, and on an example its clue and its name. // trace
private fun card(at: Int, id: String, instruction: Instruction): List<Any?> = listOf(at, kindOf(instruction), shown(clue(instruction)), shown(id)) // trace
// Part 1's parse, replayed line by line after `associate` built the map (it reads the same lines the same way). // trace
// A repeated name keeps its place in the map and its new card shoves the old one out. On the developer's input it // trace
// goes in chunks of 50 lines, the first repeat alone. // trace
fun traceParse1(input: String) { // trace
    val seen = LinkedHashMap<String, Instruction>(); var pushed = 0 // trace
    val lines = input.lines(); val parsed = lines.map { Parse.parseOrThrow(it) } // trace
    val first = parsed.map { it.first }.withIndex().firstOrNull { (i, id) -> parsed.take(i).any { it.first == id } }?.index ?: -1 // trace
    var cards = mutableListOf<List<Any?>>(); var shoves = mutableListOf<List<Any?>>() // trace
    for ((i, pair) in parsed.withIndex()) { // trace
        val (id, instruction) = pair; val old = seen[id] // trace
        seen[id] = instruction; slots.getOrPut(id) { slots.size } // trace
        if (old != null) pushed++ // trace
        if (old == null) cards += card(slots.getValue(id), id, instruction) else shoves += listOf(slots.getValue(id), kindOf(old), kindOf(instruction), shown(clue(instruction))) // trace
        val row = i + 1 // trace
        val end = example || row == lines.size || row == first || row == first + 1 || ((first < 0 || row < first) && row % CHUNK == 0) || (first in 0..<row && (row - first - 1) % CHUNK == 0 && row > first + 1) // trace
        if (end) { trace(line = 60) { mapOf("it" to shown(lines[i]), "row" to row, "cards" to cards, "shoves" to shoves, "instructions.size" to seen.size, "pushed out" to pushed) }; cards = mutableListOf(); shoves = mutableListOf() } // trace
    } // trace
} // trace
private fun call(id: String, instruction: Instruction) { // trace
    depth++ // trace
    trace(line = 62) { mapOf("id" to shown(id), "spot" to key(id), "depth" to depth) } // trace
    trace(line = 63) { mapOf("instruction" to shown(clue(instruction)), "card" to slots.getValue(id), "kind" to kindOf(instruction)) } // trace
} // trace
fun back(line: Int, p: Point, extra: Map<String, Any?> = emptyMap()) { // trace
    depth--; returned = p // trace
    trace(line = line) { mapOf("position(id)" to shown(p), "at" to cell(p)) + extra } // trace
} // trace
// Part 2's parse, replayed after `toList` built the list: every line a card, a repeated name a second card. // trace
private fun traceParse2(input: String, raw: List<Pair<String, Instruction>>) { // trace
    val lines = input.lines(); var cards = mutableListOf<List<Any?>>() // trace
    for ((i, pair) in raw.withIndex()) { // trace
        val earlier = raw.take(i).indexOfLast { it.first == pair.first } // trace
        cards += card(i, pair.first, pair.second) + listOf(earlier.takeIf { it >= 0 }) // trace
        if (example || (i + 1) % CHUNK == 0 || i == raw.lastIndex) { trace(line = 87) { mapOf("it" to shown(lines[i]), "row" to i + 1, "cards" to cards, "rawInstructions.size" to i + 1) }; cards = mutableListOf() } // trace
    } // trace
} // trace
// Part 2's equations as the ledger writes them: on an example with the names, on the developer's input by shape only. // trace
private fun equation(id: String, instruction: Instruction, axis: String): String? = shown(when (instruction) { // trace
    is Instruction.Coord -> "${id}_$axis = ${if (axis == "x") instruction.x else instruction.y}" // trace
    is Instruction.Relative -> "${id}_$axis = ${instruction.source}_$axis ${sign(if (axis == "x") instruction.dx else instruction.dy).replace("+", "+ ").replace("-", "- ")}" // trace
    is Instruction.Between -> "2 · ${id}_$axis = ${instruction.source}_$axis + ${instruction.target}_$axis" // trace
}) as String? // trace
// Which spots the clues fix: a solver of its own, in a context of its own, over variables of its own, so the code's // trace
// context, solver, vars and model are never touched. A spot is fixed on an axis when no other value fits there. // trace
private fun glide(raw: List<Pair<String, Instruction>>): Map<String, Any?> { // trace
    Context().use { c -> // trace
        val vs = HashMap<String, RealExpr>(); fun w(n: String) = vs.getOrPut(n) { c.mkRealConst(n) } // trace
        val s = c.mkSolver() // trace
        for ((id, ins) in raw) for (a in listOf("x", "y")) s.add(when (ins) { // trace
            is Instruction.Coord -> c.mkEq(w("${id}_$a"), c.mkReal(if (a == "x") ins.x else ins.y)) // trace
            is Instruction.Relative -> c.mkEq(w("${id}_$a"), c.mkAdd(w("${ins.source}_$a"), c.mkReal(if (a == "x") ins.dx else ins.dy))) // trace
            is Instruction.Between -> c.mkEq(c.mkMul(c.mkReal(2), w("${id}_$a")), c.mkAdd(w("${ins.source}_$a"), w("${ins.target}_$a"))) // trace
        }) // trace
        check(s.check() == Status.SATISFIABLE) // trace
        val model = s.model // trace
        val all = raw.flatMap { (id, ins) -> names(id, ins) }.distinct() // trace
        fun fixed(n: String, a: String): Double? { // trace
            val v = model.eval(w("${n}_$a"), false); s.push(); s.add(c.mkNot(c.mkEq(w("${n}_$a"), v))) // trace
            val only = s.check() == Status.UNSATISFIABLE; s.pop() // trace
            return if (only) num(v) else null // trace
        } // trace
        val fixedSpots = mutableListOf<List<Any?>>(); val free = mutableListOf<Any>() // trace
        for (n in all) { val fx = fixed(n, "x"); val fy = fx?.let { fixed(n, "y") }; if (fx != null && fy != null) fixedSpots += listOf(key(n)) + cellOf(fx, fy) else free += key(n) } // trace
        return mapOf("solver.check()" to "SATISFIABLE", "fixed" to fixedSpots, "free" to free) // trace
    } // trace
} // trace

fun part1(input: String): Any? {
    setUp(input) // trace
    val instructions = input.lineSequence().associate { Parse.parseOrThrow(it) }
    traceParse1(input) // trace

    fun position(id: String): Point =
        when (val instruction = instructions[id] ?: error("Could not find $id's instruction")) {
            is Instruction.Coord -> {
                call(id, instruction) // trace
                Point(instruction.x, instruction.y)
                    .also { back(65, it) } // trace
            }

            is Instruction.Relative -> {
                call(id, instruction) // trace
                position(instruction.source) + Point(instruction.dx, instruction.dy)
                    .also { back(69, returned!! + it, mapOf("from" to cell(returned!!))) } // trace
            }

            is Instruction.Between -> {
                call(id, instruction) // trace
                val a = position(instruction.source)
                trace(line = 73) { mapOf("a" to shown(a), "aAt" to cell(a)) } // trace
                val b = position(instruction.target)
                trace(line = 74) { mapOf("b" to shown(b), "bAt" to cell(b)) } // trace
                Point(
                    (a.x - b.x) / 2 + b.x,
                    (a.y - b.y) / 2 + b.y,
                )
                    .also { back(75, it) } // trace
            }
        }

    trace(line = 82) { mapOf("id" to "SHOVEL", "spot" to key("SHOVEL")) } // trace
    val point = position("SHOVEL")
    trace(line = 82) { mapOf("point" to shown(point), "at" to cell(point), "found" to true) } // trace
    trace(line = 83) { mapOf("\"\${point.x},\${point.y}\"" to shown("${point.x},${point.y}")) } // trace
    return "${point.x},${point.y}"
}

fun part2(input: String): Any? {
    setUp(input) // trace
    val rawInstructions = input.lineSequence().map { Parse.parseOrThrow(it) }.toList()
    traceParse2(input, rawInstructions) // trace

    Context().use { ctx ->
        trace(line = 89) { mapOf<String, Any?>() } // trace
        val vars = mutableMapOf<String, RealExpr>()

        fun v(name: String) = vars.getOrPut(name) { ctx.mkRealConst(name) }

        fun x(n: String) = v("${n}_x")

        fun y(n: String) = v("${n}_y")

        fun int(i: Int) = ctx.mkReal(i)

        val solver = ctx.mkSolver()
        trace(line = 100) { mapOf("solver" to 0) } // trace
        // On the developer's input the first clue of each kind and every clue that names X play one by one; the // trace
        // rest go in chunks of 25 clues on the loop's line, each listing the clues it ties in. // trace
        val firsts = listOf("at", "from", "between").map { k -> rawInstructions.indexOfFirst { kindOf(it.second) == k } } // trace
        val detail = rawInstructions.indices.filter { example || it in firsts || "X" in names(rawInstructions[it].first, rawInstructions[it].second) }.toSet() // trace
        var clueAt = -1; var added = 0; val knotted = HashSet<String>(); var chunk = mutableListOf<List<Any?>>(); var fresh = mutableListOf<Any>() // trace
        fun knots(id: String, ins: Instruction): List<Any> = names(id, ins).filter { knotted.add(it) }.map { key(it) } // trace
        fun flush() { if (chunk.isNotEmpty()) { trace(line = 102) { mapOf("id" to null, "instruction" to null, "clues" to chunk, "new" to fresh, "vars.size" to vars.size, "solver" to added) }; chunk = mutableListOf(); fresh = mutableListOf() } } // trace

        for ((id, instruction) in rawInstructions) {
            clueAt++ // trace
            val full = clueAt in detail // trace
            if (full) flush() // trace
            if (full) trace(line = 102) { mapOf("id" to shown(id), "instruction" to shown(clue(instruction)), "clue" to clueAt, "kind" to kindOf(instruction), "spots" to names(id, instruction).map { key(it) }) } // trace
            if (!full) { fresh.addAll(knots(id, instruction)); added += 2; chunk.add(listOf(clueAt, kindOf(instruction)) + names(id, instruction).map { key(it) }) } // trace
            when (instruction) {
                is Instruction.Coord -> {
                    solver.add(ctx.mkEq(x(id), int(instruction.x)))
                    if (full) { val k = knots(id, instruction); added++; trace(line = 105) { mapOf("eq" to equation(id, instruction, "x"), "new" to k, "vars.size" to vars.size, "solver" to added) } } // trace
                    solver.add(ctx.mkEq(y(id), int(instruction.y)))
                    if (full) { added++; trace(line = 106) { mapOf("eq" to equation(id, instruction, "y"), "vars.size" to vars.size, "solver" to added) } } // trace
                }

                is Instruction.Relative -> {
                    solver.add(ctx.mkEq(x(id), ctx.mkAdd(x(instruction.source), int(instruction.dx))))
                    if (full) { val k = knots(id, instruction); added++; trace(line = 110) { mapOf("eq" to equation(id, instruction, "x"), "new" to k, "vars.size" to vars.size, "solver" to added) } } // trace
                    solver.add(ctx.mkEq(y(id), ctx.mkAdd(y(instruction.source), int(instruction.dy))))
                    if (full) { added++; trace(line = 111) { mapOf("eq" to equation(id, instruction, "y"), "vars.size" to vars.size, "solver" to added) } } // trace
                }

                is Instruction.Between -> {
                    solver.add(ctx.mkEq(ctx.mkMul(int(2), x(id)), ctx.mkAdd(x(instruction.source), x(instruction.target))))
                    if (full) { val k = knots(id, instruction); added++; trace(line = 115) { mapOf("eq" to equation(id, instruction, "x"), "new" to k, "vars.size" to vars.size, "solver" to added) } } // trace
                    solver.add(ctx.mkEq(ctx.mkMul(int(2), y(id)), ctx.mkAdd(y(instruction.source), y(instruction.target))))
                    if (full) { added++; trace(line = 116) { mapOf("eq" to equation(id, instruction, "y"), "vars.size" to vars.size, "solver" to added) } } // trace
                }
            }
            if (!full && (chunk.size == CLUE_CHUNK || clueAt == rawInstructions.lastIndex)) flush() // trace
        }

        check(solver.check() == Status.SATISFIABLE) { "No solution" }
        trace(line = 121) { glide(rawInstructions) } // trace
        val px = solver.model.eval(x("X"), false)
        trace(line = 122) { mapOf("px" to shown(px.toString()), "at" to cellOf(num(px), 0.0)[0]) } // trace
        val py = solver.model.eval(y("X"), false)
        trace(line = 123) { mapOf("py" to shown(py.toString()), "at" to cellOf(0.0, num(py))[1]) } // trace

        trace(line = 125) { mapOf("\"\$px,\$py\"" to shown("$px,$py")) } // trace
        return "$px,$py"
    }
}

fun main() = solve(7)
