package harness

import aoc.harness.Command
import aoc.harness.Fork
import aoc.harness.Puzzle
import aoc.harness.Traces
import aoc.harness.tracedCopies
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.DynamicTest.dynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory
import org.junit.jupiter.api.io.TempDir
import java.io.File

/**
 * `aoc trace` end to end, on the fixture year in src/test/fixtures/trace: a copy of it per test,
 * run by the real main class in a JVM with tracing on. Its traced copies compile into the test
 * classes (see prepareTracedFixtures in build.gradle.kts).
 */
class TraceCommandTest {
    @TempDir
    lateinit var repo: File

    @BeforeEach
    fun copyFixture() {
        File("src/test/fixtures/trace").copyRecursively(repo)
    }

    private fun aoc(vararg args: String, tracing: Boolean = true): Pair<Int, String> {
        val java = ProcessHandle.current().info().command().orElse("java")
        val options = if (tracing) listOf("-D${Traces.PROPERTY}") else emptyList()
        val command = listOf(java) + options + listOf("-cp", System.getProperty("java.class.path"), Fork.MAIN_CLASS) + args
        val process = ProcessBuilder(command).directory(File(repo, "2026")).redirectErrorStream(true)
            .apply { environment()["NO_COLOR"] = "1" }.start()
        val output = process.inputStream.bufferedReader().readText()
        return process.waitFor() to output
    }

    private fun trace(day: Int, input: String) = File(repo, "site/src/extras/2026/$day/trace-$input.json")

    @Test
    fun traceIsACommandThatTakesADay() {
        assertEquals(Command.Trace(3), Command.parse(listOf("trace", "3"), today = null))
        assertEquals(Command.Trace(5), Command.parse(listOf("trace"), today = 5))
    }

    @Test
    fun everyInputGetsATraceOfEveryPartThatReadsIt() {
        val (exit, output) = aoc("trace", "12")
        assertEquals(0, exit, output)
        assertEquals(
            """{"input":"example-1","runs":[{"version":1,"part":1,"sampled":"all","steps":[""" +
                """{"line":5,"data":{"count":3}},""" +
                """{"line":9,"data":{"digit":3,"at":{"x":3,"y":0}}},""" +
                """{"line":9,"data":{"digit":4,"at":{"x":4,"y":0}}},""" +
                """{"line":9,"data":{"digit":5,"at":{"x":5,"y":0}}}]}]}""" + "\n",
            trace(12, "example-1").readText(),
        )
        assertEquals(
            """{"input":"example-2","runs":[{"version":1,"part":2,"sampled":"all","steps":[{"line":14,"data":[2]}]}]}""" + "\n",
            trace(12, "example-2").readText(),
        )
        assertEquals(
            """{"input":"example-3","runs":[{"version":1,"part":2,"sampled":"all","steps":[{"line":14,"data":[1]}]}]}""" + "\n",
            trace(12, "example-3").readText(),
        )
        assertEquals(
            """{"input":"mine","runs":[""" +
                """{"version":1,"part":1,"sampled":"line 9: 1 in 2","steps":[""" +
                """{"line":5,"data":{"count":3}},""" +
                """{"line":9,"data":{"digit":7,"at":{"x":7,"y":0}}},""" +
                """{"line":9,"data":{"digit":7,"at":{"x":7,"y":0}}}]},""" +
                """{"version":1,"part":2,"sampled":"all","steps":[{"line":14,"data":[3]}]}]}""" + "\n",
            trace(12, "mine").readText(),
        )
        assertFalse(trace(12, "example-4").exists())
        assertTrue("strip check" in output && "answer check" in output && "privacy check" in output, output)
    }

    @Test
    fun aTraceCallThatChangesTheAnswerFailsTheAnswerCheck() {
        val (exit, output) = aoc("trace", "10")
        assertEquals(1, exit, output)
        assertTrue("Answer check failed" in output && "v1 Part 1 on mine" in output, output)
        assertFalse(File(repo, "site").exists())
    }

    @Test
    fun theStripCheckRunsFirstAndStopsAChangedCopy() {
        val copy = File(repo, "extras/2026/day12/v1/Day12.kt")
        copy.writeText(copy.readText().replace("var sum = 0", "var sum = 1"))
        val (exit, output) = aoc("trace", "12")
        assertEquals(1, exit, output)
        assertTrue("v1/Day12.kt" in output && "line 7" in output, output)
        assertFalse(File(repo, "site").exists())
    }

    @Test
    fun thePrivacyCheckRejectsATraceOfTheRealInput() {
        val (exit, output) = aoc("trace", "11")
        assertEquals(1, exit, output)
        assertTrue("input line 1" in output, output)
        assertFalse("abcdefgh" in output, output)
        assertFalse(trace(11, "mine").exists())
    }

    @Test
    fun withoutTracingOnTheCommandSaysHowToRunIt() {
        val (exit, output) = aoc("trace", "12", tracing = false)
        assertEquals(1, exit, output)
        assertTrue("aoc trace" in output, output)
        assertFalse(File(repo, "site").exists())
    }

    /** The strip check over every traced copy in the repository's extras/. */
    @TestFactory
    fun everyTracedCopyStripsToItsOriginal() = Puzzle.all().flatMap { tracedCopies(it) }.map { copy ->
        dynamicTest(copy.copy.relativeTo(Puzzle.root.parentFile).path) { assertNull(copy.mismatch()) }
    }
}
