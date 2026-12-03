package harness

import aoc.harness.Command
import aoc.harness.extrasCommand
import aoc.harness.extrasMade
import aoc.harness.shouldHintExtras
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.File

class ExtrasTest {
    @Test
    fun extrasIsACommandThatTakesADay() {
        assertEquals(Command.Extras(3), Command.parse(listOf("extras", "3"), today = null))
        assertEquals(Command.Extras(5), Command.parse(listOf("extras"), today = 5))
    }

    @Test
    fun theCommandOpensAnInteractiveSessionRunningTheSkill() {
        assertEquals(listOf("claude", "/extras 4"), extrasCommand(4))
    }

    @Test
    fun aDayHasExtrasOnceItsStoryIsWritten(@TempDir repo: File) {
        assertFalse(extrasMade(repo, 2026, 4, branches = emptySet()))
        File(repo, "site/src/extras/2026/4").mkdirs()
        File(repo, "site/src/extras/2026/4/story.md").writeText("# A title\n")
        assertTrue(extrasMade(repo, 2026, 4, branches = emptySet()))
    }

    @Test
    fun aDayHasExtrasWhileTheirBranchIsOpen(@TempDir repo: File) {
        assertTrue(extrasMade(repo, 2026, 4, branches = setOf("extras/2026-04")))
        assertTrue(extrasMade(repo, 2026, 4, branches = setOf("origin/extras/2026-04")))
        assertFalse(extrasMade(repo, 2026, 4, branches = setOf("extras/2026-14")))
    }

    @Test
    fun theHintShowsOnlyAfterBothRealAnswersAreRightAndBeforeTheExtrasExist() {
        assertTrue(shouldHintExtras(bothSolved = true, made = false))
        assertFalse(shouldHintExtras(bothSolved = false, made = false))
        assertFalse(shouldHintExtras(bothSolved = true, made = true))
    }
}
