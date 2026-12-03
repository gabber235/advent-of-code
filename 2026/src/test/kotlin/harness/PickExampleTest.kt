package harness

import aoc.harness.HarnessError
import aoc.harness.Part
import aoc.harness.Puzzle
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows

/** Picking one example to run, as `solve(day, input = Input.Example(n))` does. Day 2 has four per part. */
class PickExampleTest {
    private val puzzle = Puzzle(2)

    @Test
    fun anExampleIsCountedFromOneWithItsAnswer() {
        val case = puzzle.example(Part.One, 2)
        assertEquals("example 2", case.label)
        assertEquals(puzzle.cases(Part.One, aoc.harness.InputKind.Example)[1].input, case.input)
        assertEquals("11", case.expected)
    }

    @Test
    fun aMissingExampleSaysHowManyThereAre() {
        val error = assertThrows<HarnessError> { puzzle.example(Part.Two, 5) }
        assertEquals("Part 2 has no example 5", error.message)
        assertEquals("example_2.txt holds 4, counted from 1.", error.hint)
    }
}
