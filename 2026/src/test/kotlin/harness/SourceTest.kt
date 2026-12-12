package harness

import aoc.Source
import aoc.harness.InputKind
import aoc.harness.Part
import aoc.harness.Puzzle
import aoc.harness.callPart
import aoc.harness.partFunction
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

/** A part can take a second parameter that tells it which input it solves; see [Source]. */
class SourceTest {
    private val parts = Class.forName("harness.parts.PartsKt")

    @Test
    fun aPartThatTakesOnlyTheInputIsCalledWithIt() {
        assertEquals(3, callPart(partFunction(parts, Part.One)!!, "abc", Source.Real))
    }

    @Test
    fun aPartThatAsksIsToldWhichInputItSolves() {
        val part2 = partFunction(parts, Part.Two)!!
        assertEquals("abc on Example(number=2)", callPart(part2, "abc", Source.Example(2)))
        assertEquals("abc on Real", callPart(part2, "abc", Source.Real))
    }

    @Test
    fun eachExampleCaseCarriesItsNumberCountedFromOne() {
        // Day 2 has four examples per part.
        val cases = Puzzle(2).cases(Part.One, InputKind.Example)
        assertEquals((1..4).map { Source.Example(it) }, cases.map { it.source })
        assertEquals(Source.Example(3), Puzzle(2).example(Part.One, 3).source)
    }
}
