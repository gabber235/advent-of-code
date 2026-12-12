import aoc.harness.InputKind
import aoc.harness.Part
import aoc.harness.Puzzle
import aoc.harness.withBigStack
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.fail
import org.junit.jupiter.api.DynamicContainer.dynamicContainer
import org.junit.jupiter.api.DynamicTest.dynamicTest
import org.junit.jupiter.api.TestFactory

/**
 * One test per answer filled in a day's expected.toml (one per example when there are several), for every version of the day.
 * A part the day's file does not define yet gets no tests.
 */
class DaysTest {
    @TestFactory
    fun days() = Puzzle.all().map { puzzle ->
        val tests = puzzle.solutions().flatMap { solution ->
            Part.entries.filter(solution::has).flatMap { part ->
                val prefix = solution.label?.let { "$it " } ?: ""
                // Only kinds with answers, so a day without answers for the real input never downloads it.
                val kinds = InputKind.entries.filter { puzzle.answers.count(it, part) > 0 }
                val cases = kinds.flatMap { kind -> puzzle.cases(part, kind) }.filter { it.expected != null }
                val tests = cases.map { case ->
                    dynamicTest("$prefix${part.label} ${case.label}") {
                        assertEquals(case.expected, withBigStack { solution.solve(part, case.input, case.source) }.toString())
                    }
                }
                val examples = puzzle.examples(part).size
                val answers = puzzle.answers.count(InputKind.Example, part)
                val unmatched = if (answers > examples) listOf(
                    dynamicTest("$prefix${part.label} example answers") {
                        fail<Unit>("expected.toml has $answers example answers, but the example file has $examples examples")
                    },
                ) else emptyList()
                tests + unmatched
            }
        }
        dynamicContainer(puzzle.name, tests)
    }
}
