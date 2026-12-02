package harness

import aoc.harness.splitExamples
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ExamplesTest {
    @Test
    fun aFileWithoutSeparatorsIsOneExample() {
        assertEquals(listOf("#.#\n.#.\n\n#.#"), splitExamples("#.#\n.#.\n\n#.#\n"))
    }

    @Test
    fun separatorLinesSplitTheExamples() {
        assertEquals(listOf("obbvb", "roygbv", "a\nb"), splitExamples("obbvb\n---\nroygbv\n --- \r\na\nb\n"))
    }

    @Test
    fun aBlankExampleKeepsItsPlace() {
        assertEquals(listOf("one", null, "three"), splitExamples("one\n---\n\n---\nthree"))
    }

    @Test
    fun dashesInsideALineDoNotSplit() {
        assertEquals(listOf("a---b\n----"), splitExamples("a---b\n----"))
    }

    @Test
    fun anEmptyFileHasNoExample() {
        assertEquals(listOf(null), splitExamples(""))
    }
}
