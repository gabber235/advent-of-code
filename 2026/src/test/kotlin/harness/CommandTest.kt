package harness

import aoc.Input
import aoc.harness.Command
import aoc.harness.HarnessError
import aoc.harness.Part
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows

class CommandTest {
    private fun parse(vararg args: String, today: Int? = null) = Command.parse(args.toList(), today)

    @Test
    fun runTakesDayPartVersionAndExamplesOnly() {
        assertEquals(Command.Run(3, listOf(Part.Two), version = 1, input = Input.Examples), parse("run", "3", "-p", "2", "-v", "1", "-e"))
    }

    @Test
    fun runTakesRealOnly() {
        assertEquals(Command.Run(3, Part.entries, version = null, input = Input.Real), parse("run", "3", "-r"))
    }

    @Test
    fun runRejectsExamplesAndRealTogether() {
        assertThrows<HarnessError> { parse("run", "3", "-e", "-r") }
    }

    @Test
    fun flagsMayComeBeforeTheDay() {
        assertEquals(Command.Run(3, listOf(Part.One), version = null, input = Input.All), parse("run", "-p", "1", "3"))
    }

    @Test
    fun theDayDefaultsToToday() {
        assertEquals(Command.Run(5, Part.entries, version = null, input = Input.All), parse("run", today = 5))
        assertEquals(Command.New(5), parse("new", today = 5))
    }

    @Test
    fun withoutTodayTheDayIsRequired() {
        assertThrows<HarnessError> { parse("run") }
    }

    @Test
    fun exportTakesNoArguments() {
        assertEquals(Command.Export, parse("export"))
        assertThrows<HarnessError> { parse("export", "3") }
    }

    @Test
    fun benchAllIsItsOwnCommand() {
        assertEquals(Command.BenchAll, parse("bench", "all"))
        assertEquals(Command.Bench(2, Part.entries, detail = true), parse("bench", "2", "--detail"))
    }

    @Test
    fun noArgumentsAndHelpShowHelp() {
        assertEquals(Command.Help, parse())
        assertEquals(Command.Help, parse("help"))
    }

    @Test
    fun badInputIsAnErrorNotACrash() {
        assertThrows<HarnessError> { parse("run", "3", "-p", "3") }
        assertThrows<HarnessError> { parse("run", "3", "-p") }
        assertThrows<HarnessError> { parse("run", "3", "-v", "x") }
        assertThrows<HarnessError> { parse("run", "13") }
        assertThrows<HarnessError> { parse("run", "3", "--fast") }
        assertThrows<HarnessError> { parse("run", "3", "4") }
        assertThrows<HarnessError> { parse("frobnicate") }
    }

    @Test
    fun flagsOnlyWhereTheyMeanSomething() {
        assertThrows<HarnessError> { parse("new", "3", "-p", "1") }
        assertThrows<HarnessError> { parse("bench", "all", "-p", "1") }
    }
}
