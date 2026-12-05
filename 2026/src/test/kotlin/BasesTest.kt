import aoc.concat
import aoc.convertBase
import aoc.digitCount
import aoc.digits
import aoc.fromBase
import aoc.fromBin
import aoc.fromDigits
import aoc.fromHex
import aoc.pow
import aoc.shiftLeft
import aoc.shiftRight
import aoc.toBin
import aoc.toHex
import aoc.toOct
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class BasesTest {
    @Test
    fun pow() {
        assertEquals(1L, 7.pow(0))
        assertEquals(1024L, 2.pow(10))
        assertEquals(1_000_000_000_000L, 10L.pow(12))
    }

    @Test
    fun shiftMovesDigitsInTheBase() {
        assertEquals(1200L, 12.shiftLeft(2))
        assertEquals(12L, 1234.shiftRight(2))
        assertEquals(0b10100L, 0b101.shiftLeft(2, base = 2))
        assertEquals(0x12L, 0x1234.shiftRight(2, base = 16))
        assertEquals(12L, 1234.shiftLeft(-2))
        assertEquals(0L, 12.shiftRight(5))
    }

    @Test
    fun digitCount() {
        assertEquals(1, 0.digitCount())
        assertEquals(1, 9.digitCount())
        assertEquals(2, 10.digitCount())
        assertEquals(3, (-123).digitCount())
        assertEquals(8, 255.digitCount(base = 2))
        assertEquals(19, Long.MAX_VALUE.digitCount())
    }

    @Test
    fun concat() {
        assertEquals(12345L, 12L concat 345L)
        assertEquals(120L, 12L concat 0L)
        assertEquals(0b10111L, 0b10L.concat(0b111L, base = 2))
    }

    @Test
    fun digitsRoundTrip() {
        assertEquals(listOf(1, 2, 0, 3), 1203.digits())
        assertEquals(listOf(0), 0.digits())
        assertEquals(listOf(1, 0, 1), 5.digits(base = 2))
        assertEquals(listOf(1, 50), 110.digits(base = 60))
        assertEquals(1203L, listOf(1, 2, 0, 3).fromDigits())
        assertEquals(110L, listOf(1, 50).fromDigits(base = 60))
    }

    @Test
    fun conversions() {
        assertEquals("ff", 255.toHex())
        assertEquals("00ff", 255.toHex(width = 4))
        assertEquals("17", 15.toOct())
        assertEquals("00000101", 5.toBin(8))
        assertEquals(255L, "FF".fromHex())
        assertEquals(5L, "101".fromBin())
        assertEquals(35L, "z".fromBase(36))
        assertEquals("11111111", "ff".convertBase(16, 2))
    }
}
