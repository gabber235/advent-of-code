import aoc.Puzzle
import aoc.withBigStack
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.DynamicContainer.dynamicContainer
import org.junit.jupiter.api.DynamicTest.dynamicTest
import org.junit.jupiter.api.TestFactory

/** One test per answer filled in a day's expected.toml, for every version of the day. */
class DaysTest {
    @TestFactory
    fun days() = Puzzle.all().map { puzzle ->
        dynamicContainer(puzzle.name, puzzle.versions.flatMap { version -> (1..2).flatMap { part -> listOf(true, false).mapNotNull { example ->
            val expected = puzzle.expected(part, example) ?: return@mapNotNull null
            val prefix = if (puzzle.versions.size > 1) "v$version " else ""
            dynamicTest("${prefix}part $part ${if (example) "example" else "real"}") {
                val input = if (example) puzzle.example(part).readText().trimEnd('\n', '\r') else puzzle.readInput()
                assertEquals(expected, withBigStack { puzzle.solve(part, input, version) }.toString())
            }
        } } })
    }
}
