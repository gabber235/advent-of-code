package harness

import aoc.harness.downsample
import aoc.harness.histogram
import aoc.harness.medianInterval
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class StatsTest {
    @Test
    fun medianIntervalTakesTheOrderStatisticsAroundTheMiddle() {
        // For 100 samples the 95% interval of the median runs from the 40th to the 61st smallest.
        assertEquals(40L to 61L, medianInterval((1L..100L).toList()))
    }

    @Test
    fun medianIntervalStaysInsideFewSamples() {
        assertEquals(1L to 3L, medianInterval(listOf(1L, 2L, 3L)))
    }

    @Test
    fun histogramCountsEqualBucketsUpToThe99thPercentile() {
        val sorted = (0L until 100L).toList() + 10_000L
        val histogram = histogram(sorted, buckets = 4)
        assertEquals(0L, histogram.from)
        assertEquals(99L, histogram.to)
        assertEquals(listOf(25, 25, 25, 25), histogram.counts)
        assertEquals(1, histogram.above)
    }

    @Test
    fun histogramOfEqualSamplesFillsTheFirstBucket() {
        val histogram = histogram(listOf(5L, 5L, 5L), buckets = 3)
        assertEquals(listOf(3, 0, 0), histogram.counts)
        assertEquals(0, histogram.above)
    }

    @Test
    fun downsampleAveragesEqualChunks() {
        assertEquals(listOf(2L, 6L), downsample(listOf(1L, 3L, 5L, 7L), points = 2))
    }

    @Test
    fun downsampleKeepsShortSeries() {
        assertEquals(listOf(1L, 2L), downsample(listOf(1L, 2L), points = 80))
    }
}
