package harness

import aoc.Direction
import aoc.Point
import aoc.harness.Part
import aoc.harness.Step
import aoc.harness.TraceFile
import aoc.harness.TraceRun
import aoc.harness.TracedCopy
import aoc.harness.Traces
import aoc.harness.json
import aoc.harness.leaks
import aoc.harness.plain
import aoc.trace
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class TracesTest {
    private val original = """
        package day12.v2

        fun part1(input: String): Int {
            val x = input.length
            return x
        }

    """.trimIndent()

    private val copy = """
        package day12.v2

        fun part1(input: String): Int {
            trace { "start" } // trace
            val x = input.length
            trace(line = 6, every = 3) { x } // trace
            trace( // trace
                every = 2, // trace
            ) { x }  // trace
            return x
        }

    """.trimIndent()

    @Test
    fun tracingIsOffOutsideATraceRun() {
        assertFalse(Traces.ON)
        trace { error("the data of a step is never computed while tracing is off") }
    }

    @Test
    fun strippingTheTraceLinesGivesTheOriginal() {
        assertEquals(original, TracedCopy(copy).original)
        assertNull(TracedCopy(copy).differenceFrom(original))
    }

    @Test
    fun stripKeepsWindowsLineEndingsAndAMissingLastNewline() {
        val crlf = "a\r\nb() // trace\r\nc"
        assertEquals("a\r\nc", TracedCopy(crlf).original)
    }

    @Test
    fun aChangedOriginalLineFailsTheStripCheckAtThatLine() {
        val edited = copy.replace("return x", "return x + 1")
        assertEquals(5, TracedCopy(edited).differenceFrom(original))
    }

    @Test
    fun aMissingOrExtraLineFailsTheStripCheck() {
        assertEquals(7, TracedCopy(copy + "// extra\n").differenceFrom(original))
        assertEquals(1, TracedCopy(copy).differenceFrom("// header\n$original"))
    }

    @Test
    fun theCompiledCopyMovesPackageAndTellsEachCallItsLine() {
        val expected = """
            package traced.day12.v2

            fun part1(input: String): Int {
                aoc.harness.traceAt(3) { "start" } // trace
                val x = input.length
                aoc.harness.traceAt(4, line = 6, every = 3) { x } // trace
                aoc.harness.traceAt(4,  // trace
                    every = 2, // trace
                ) { x }  // trace
                return x
            }

        """.trimIndent()
        assertEquals(expected, TracedCopy(copy).compiled())
    }

    @Test
    fun aStepBelongsToItsNamedLineElseTheLineAbove() {
        val recorded = Traces.record(sampling = false) {
            Traces.step(above = 4, line = 0, every = 1) { "a" }
            Traces.step(above = 4, line = 9, every = 1) { "b" }
            "answer"
        }
        assertEquals("answer", recorded.value)
        assertEquals(listOf(Step(4, "a"), Step(9, "b")), recorded.steps)
        assertEquals("all", recorded.sampled)
    }

    @Test
    fun everyKeepsTheFirstAndEachNthCallOnlyWhenSampling() {
        fun calls(sampling: Boolean) = Traces.record(sampling) {
            for (i in 1..5) Traces.step(above = 7, line = 0, every = 2) { i }
        }
        assertEquals(listOf(1, 3, 5).map { Step(7, it.toLong()) }, calls(sampling = true).steps)
        assertEquals("line 7: 1 in 2", calls(sampling = true).sampled)
        assertEquals((1..5).map { Step(7, it.toLong()) }, calls(sampling = false).steps)
        assertEquals("all", calls(sampling = false).sampled)
    }

    @Test
    fun aStepKeepsTheDataAsItWasThen() {
        val list = mutableListOf(1)
        val recorded = Traces.record(sampling = false) {
            Traces.step(above = 1, line = 0, every = 1) { list }
            list += 2
        }
        assertEquals(listOf(Step(1, listOf(1L))), recorded.steps)
    }

    @Test
    fun aTraceFileHasTheReplayShape() {
        val data = mapOf(
            "p" to Point(1, 2),
            "xs" to intArrayOf(1, 2),
            "ok" to true,
            "c" to 'a',
            "d" to Direction.Up,
            "n" to null,
            "pair" to (1 to "b"),
            "half" to 0.5,
        )
        val file = TraceFile("example-1", listOf(TraceRun(2, Part.One, "all", listOf(Step(11, plain(data)), Step(12, plain(listOf("x")))))))
        assertEquals(
            """{"input":"example-1","runs":[{"version":2,"part":1,"sampled":"all","steps":[""" +
                """{"line":11,"data":{"p":{"x":1,"y":2},"xs":[1,2],"ok":true,"c":"a","d":"Up","n":null,"pair":[1,"b"],"half":0.5}},""" +
                """{"line":12,"data":["x"]}]}]}""",
            file.json(),
        )
    }

    private fun traceOf(vararg data: Any?) = TraceFile("mine", listOf(TraceRun(1, Part.One, "all", data.map { Step(3, plain(it)) })))

    private val input = "#..#.##.#\n...\n12345678"

    @Test
    fun aTraceWithoutInputOrAnswersPasses() {
        assertEquals(emptyList<String>(), traceOf(mapOf("count" to 3, "row" to "#..#"), "...").leaks(input, listOf("3703702", "7")))
    }

    @Test
    fun aRawInputLineIsALeakWhereverItShows() {
        assertEquals(listOf("v1 part 1, line 3: input line 1"), traceOf("#..#.##.#").leaks(input, emptyList()))
        assertEquals(listOf("v1 part 1, line 3: input line 1"), traceOf(listOf("[#..#.##.#]")).leaks(input, emptyList()))
        assertEquals(listOf("v1 part 1, line 3: input line 1"), traceOf(mapOf("#..#.##.#" to 1)).leaks(input, emptyList()))
        assertEquals(listOf("v1 part 1, line 3: input line 3"), traceOf(12345678).leaks(input, emptyList()))
    }

    @Test
    fun anAnswerIsALeak() {
        assertEquals(listOf("v1 part 1, line 3: an answer"), traceOf(mapOf("sum" to 3703702)).leaks(input, listOf("3703702")))
        assertEquals(listOf("v1 part 1, line 3: an answer"), traceOf("total 3703702").leaks(input, listOf("12", "3703702")))
    }

    @Test
    fun shortLinesAndAnswersAreOrdinaryValues() {
        assertTrue(traceOf("...", 12, 7).leaks(input, listOf("12", "7")).isEmpty())
    }

    private val shortLines = "3\n41\n\n5\n6\n7"

    @Test
    fun aListOfShortInputLinesInOrderIsALeak() {
        assertEquals(listOf("v1 part 1, line 3: input lines 1 to 5 in order"), traceOf(mapOf("xs" to listOf(0, 3, 41, 5, 6))).leaks(shortLines, emptyList()))
    }

    @Test
    fun inputTokensInOrderAreALeak() {
        assertEquals(listOf("v1 part 1, line 3: input tokens 2 to 5 in order"), traceOf(listOf("4", "5", "6", "7")).leaks("3   4,5\n6   7", emptyList()))
    }

    @Test
    fun stepsThatWalkTheInputInOrderAreALeak() {
        val walk = traceOf(*listOf(3, 41, 5, 6).map { mapOf("n" to it, "i" to 0) }.toTypedArray())
        assertEquals(listOf("v1 part 1, line 3: input lines 1 to 5 in order"), walk.leaks(shortLines, emptyList()))
    }

    @Test
    fun threeInARowOrOutOfOrderIsNotARun() {
        assertTrue(traceOf(listOf(3, 41, 5), listOf(41, 3, 5, 6), mapOf("n" to 3), mapOf("n" to 41), mapOf("m" to 5), mapOf("n" to 6)).leaks(shortLines, emptyList()).isEmpty())
    }
}
