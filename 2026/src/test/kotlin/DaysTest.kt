import aoc.harness.InputKind
import aoc.harness.Part
import aoc.harness.Puzzle
import aoc.harness.withBigStack
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.DynamicContainer.dynamicContainer
import org.junit.jupiter.api.DynamicTest.dynamicTest
import org.junit.jupiter.api.TestFactory

/** One test per answer filled in a day's expected.toml, for every version of the day. */
class DaysTest {
    @TestFactory
    fun days() = Puzzle.all().map { puzzle ->
        val tests = puzzle.solutions().flatMap { solution ->
            Part.entries.flatMap { part ->
                InputKind.entries.mapNotNull { kind ->
                    val expected = puzzle.answers[kind, part] ?: return@mapNotNull null
                    val prefix = solution.label?.let { "$it " } ?: ""
                    dynamicTest("$prefix${part.label} ${kind.label}") {
                        val input = puzzle.input(part, kind) ?: error("expected.toml has an answer for an empty ${kind.label} input")
                        assertEquals(expected, withBigStack { solution.solve(part, input) }.toString())
                    }
                }
            }
        }
        dynamicContainer(puzzle.name, tests)
    }
}
