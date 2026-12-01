package harness

import aoc.harness.Tone
import aoc.harness.bar
import aoc.harness.padEndVisible
import aoc.harness.padStartVisible
import aoc.harness.pretty
import aoc.harness.shortCount
import aoc.harness.styled
import aoc.harness.visibleLength
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import kotlin.time.Duration.Companion.microseconds
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.Duration.Companion.seconds

class TermTest {
    @Test
    fun paddingCountsOnlyVisibleCharacters() {
        val text = "✓".styled(Tone.Green, Tone.Bold, colors = true)
        assertEquals(1, text.visibleLength())
        assertEquals(3, text.padEndVisible(3).visibleLength())
        assertEquals("  ", text.padStartVisible(3).substringBefore('\u001b'))
    }

    @Test
    fun withoutColorsStylingIsPlain() {
        assertEquals("ok", "ok".styled(Tone.Red, colors = false))
    }

    @Test
    fun barsUseEighthBlocks() {
        assertEquals("", bar(0.0, 4))
        assertEquals("██", bar(0.5, 4))
        assertEquals("██▏", bar(17.0 / 32, 4))
        assertEquals("████", bar(1.0, 4))
        assertEquals("████", bar(3.0, 4), "a bar never grows past its cells")
    }

    @Test
    fun anyNonZeroValueGetsAVisibleBar() {
        assertEquals("▏", bar(1e-9, 4))
    }

    @Test
    fun durationsShowThreeSignificantDigits() {
        assertEquals("450 ns", 450.nanoseconds.pretty())
        assertEquals("89.0 µs", 89.microseconds.pretty())
        assertEquals("412 µs", 412.microseconds.pretty())
        assertEquals("1.23 ms", 1234.microseconds.pretty())
        assertEquals("48.0 ms", 48.milliseconds.pretty())
        assertEquals("2.50 s", 2.5.seconds.pretty())
    }

    @Test
    fun roundingNeverShowsAFourthDigit() {
        assertEquals("1.00 ms", 999_600.nanoseconds.pretty())
        assertEquals("10.0 µs", 9_996.nanoseconds.pretty())
        assertEquals("100 µs", 99_960.nanoseconds.pretty())
        assertEquals("1.00 s", 999_600.microseconds.pretty())
        assertEquals("1.0M", shortCount(999_600.0))
        assertEquals("1k", shortCount(999.6))
    }
}
