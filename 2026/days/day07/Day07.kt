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

fun part1(input: String): Any? {
    val instructions = input.lineSequence().associate { Parse.parseOrThrow(it) }
    val position =
        memo<String, Point> { id ->
            val instruction = instructions[id] ?: throw IllegalStateException("Could not find $id's instruction")

            when (instruction) {
                is Instruction.Coord -> {
                    Point(instruction.x, instruction.y)
                }

                is Instruction.Relative -> {
                    callRecursive(instruction.source) + Point(instruction.dx, instruction.dy)
                }

                is Instruction.Between -> {
                    val a = callRecursive(instruction.source)
                    val b = callRecursive(instruction.target)
                    Point(
                        (a.x - b.x) / 2 + b.x,
                        (a.y - b.y) / 2 + b.y,
                    )
                }
            }
        }

    val point = position("SHOVEL")
    return "${point.x},${point.y}"
}

fun part2(input: String): Any? {
    val rawInstructions = input.lineSequence().map { Parse.parseOrThrow(it) }.toList()

    Context().use { ctx ->
        val vars = mutableMapOf<String, RealExpr>()

        fun v(name: String) = vars.getOrPut(name) { ctx.mkRealConst(name) }

        fun x(n: String) = v("${n}_x")

        fun y(n: String) = v("${n}_y")

        fun int(i: Int) = ctx.mkReal(i)

        val solver = ctx.mkSolver()

        for ((id, instruction) in rawInstructions) {
            when (instruction) {
                is Instruction.Coord -> {
                    solver.add(ctx.mkEq(x(id), int(instruction.x)))
                    solver.add(ctx.mkEq(y(id), int(instruction.y)))
                }

                is Instruction.Relative -> {
                    solver.add(ctx.mkEq(x(id), ctx.mkAdd(x(instruction.source), int(instruction.dx))))
                    solver.add(ctx.mkEq(y(id), ctx.mkAdd(y(instruction.source), int(instruction.dy))))
                }

                is Instruction.Between -> {
                    solver.add(ctx.mkEq(ctx.mkMul(int(2), x(id)), ctx.mkAdd(x(instruction.source), x(instruction.target))))
                    solver.add(ctx.mkEq(ctx.mkMul(int(2), y(id)), ctx.mkAdd(y(instruction.source), y(instruction.target))))
                }
            }
        }

        check(solver.check() == Status.SATISFIABLE) { "No solution" }
        val px = solver.model.eval(x("X"), false)
        val py = solver.model.eval(y("X"), false)

        // Uniqueness check: is there any other X that also fits?
        solver.add(ctx.mkOr(ctx.mkNot(ctx.mkEq(x("X"), px)), ctx.mkNot(ctx.mkEq(y("X"), py))))
        check(solver.check() == Status.UNSATISFIABLE) { "X is not unique" }

        return "$px,$py"
    }
}

fun main() = solve(7)
