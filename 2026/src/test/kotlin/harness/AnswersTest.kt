package harness

import aoc.harness.Answers
import aoc.harness.InputKind
import aoc.harness.Part
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class AnswersTest {
    private val answers = Answers.parse(
        """
        # Answers to check runs and tests against. Blank answers are skipped.
        [example]
        part1 = "186276"   # quoted
        part2 = ""

        [real]
        part1 = 145344468
        part2 = "11290448"

        [notes]
        part1 = "ignored"
        """.trimIndent(),
    )

    @Test
    fun readsQuotedAndBareValues() {
        assertEquals("186276", answers[InputKind.Example, Part.One])
        assertEquals("145344468", answers[InputKind.Real, Part.One])
        assertEquals("11290448", answers[InputKind.Real, Part.Two])
    }

    @Test
    fun blankAnswersAreMissing() {
        assertNull(answers[InputKind.Example, Part.Two])
    }

    @Test
    fun anEmptyFileHasNoAnswers() {
        assertNull(Answers.parse("")[InputKind.Real, Part.One])
    }

    @Test
    fun readsOneAnswerPerExampleFromAList() {
        val answers = Answers.parse(
            """
            [example]
            part1 = ["16", 11, "", "35"]
            """.trimIndent(),
        )
        assertEquals("16", answers[InputKind.Example, Part.One, 0])
        assertEquals("11", answers[InputKind.Example, Part.One, 1])
        assertNull(answers[InputKind.Example, Part.One, 2])
        assertEquals("35", answers[InputKind.Example, Part.One, 3])
        assertEquals(4, answers.count(InputKind.Example, Part.One))
    }
}
