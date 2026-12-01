import aoc.indexOfMax
import aoc.indexOfMin
import aoc.insertAt
import aoc.nextPermutation
import aoc.prefixSums
import aoc.product
import aoc.removeAt
import aoc.rotate
import aoc.swap
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test

class ArraysTest {
    @Test
    fun swap() {
        assertEquals(listOf(3, 2, 1), intArrayOf(1, 2, 3).apply { swap(0, 2) }.toList())
        assertEquals(listOf("b", "a"), arrayOf("a", "b").apply { swap(0, 1) }.toList())
        assertEquals(listOf(2, 1), mutableListOf(1, 2).apply { swap(0, 1) })
    }

    @Test
    fun insertAtShiftsRightAndDropsTheLast() {
        assertEquals(listOf(1, 9, 2, 3), intArrayOf(1, 2, 3, 4).apply { insertAt(1, 9) }.toList())
        assertEquals(listOf(1, 2, 3, 9), intArrayOf(1, 2, 3, 4).apply { insertAt(3, 9) }.toList())
    }

    @Test
    fun removeAtShiftsLeftAndFillsTheEnd() {
        assertEquals(listOf(1, 3, 4, -1), intArrayOf(1, 2, 3, 4).apply { removeAt(1, fill = -1) }.toList())
        assertEquals(listOf(1, 2, 3, 0), intArrayOf(1, 2, 3, 4).apply { removeAt(3) }.toList())
    }

    @Test
    fun rotateMatchesCollectionsRotate() {
        for (distance in -6..6) {
            val expected = mutableListOf(1, 2, 3, 4, 5).also { java.util.Collections.rotate(it, distance) }
            assertEquals(expected, intArrayOf(1, 2, 3, 4, 5).apply { rotate(distance) }.toList(), "distance $distance")
        }
        intArrayOf().rotate(3)
    }

    @Test
    fun nextPermutationVisitsEveryOrderOnce() {
        val order = intArrayOf(1, 2, 3)
        val seen = mutableListOf<List<Int>>()
        do seen += order.toList() while (order.nextPermutation())
        assertEquals(
            listOf(listOf(1, 2, 3), listOf(1, 3, 2), listOf(2, 1, 3), listOf(2, 3, 1), listOf(3, 1, 2), listOf(3, 2, 1)),
            seen,
        )
        // Repeated values give each distinct order once.
        val letters = "aab".toCharArray()
        var count = 1
        while (letters.nextPermutation()) count++
        assertEquals(3, count)
        assertFalse(arrayOf("c", "b", "a").nextPermutation())
    }

    @Test
    fun indexOfMaxAndMinPickTheFirst() {
        assertEquals(1, intArrayOf(1, 5, 5, 0).indexOfMax())
        assertEquals(3, intArrayOf(1, 5, 5, 0).indexOfMin())
        assertEquals(-1, intArrayOf().indexOfMax())
    }

    @Test
    fun productAndPrefixSums() {
        assertEquals(24L, intArrayOf(1, 2, 3, 4).product())
        assertEquals(4_000_000_000L, intArrayOf(100_000, 40_000).product())
        val sums = intArrayOf(3, 1, 4, 1).prefixSums()
        assertEquals(listOf(0L, 3L, 4L, 8L, 9L), sums.toList())
        assertEquals(5L, sums[3] - sums[1])
    }
}
