package aoc.harness

import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.sqrt

/**
 * How a part's runs were spread, kept so the showcase site can draw the distribution instead of
 * only its median. All times are nanoseconds per run.
 */
data class Distribution(
    val histogram: Histogram,
    /** The 95% confidence interval of the median. */
    val medianLow: Long,
    val medianHigh: Long,
    /** Warm-up run times in order, averaged down to a few points: the JIT getting faster. */
    val warmup: List<Long>,
)

/** Counts per equal-width bucket from [from] to [to]; [above] counts the rare slower runs past [to]. */
data class Histogram(val from: Long, val to: Long, val counts: List<Int>, val above: Int)

/** The z score of a two-sided 95% interval. */
private const val Z95 = 1.96

/**
 * The 95% confidence interval of the median of [sorted], from order statistics: no assumption
 * about the shape of the distribution, which for run times has a long slow tail.
 */
fun medianInterval(sorted: List<Long>): Pair<Long, Long> {
    val n = sorted.size
    val half = Z95 * sqrt(n.toDouble()) / 2
    // 1-based ranks of the bounds, clamped to the samples there are.
    val low = floor(n / 2.0 - half).toInt().coerceIn(1, n)
    val high = ceil(1 + n / 2.0 + half).toInt().coerceIn(1, n)
    return sorted[low - 1] to sorted[high - 1]
}

/**
 * [sorted] in [buckets] equal buckets from the fastest run to the 99th percentile, so one stray
 * slow run (a GC pause) does not squash the rest into a single bar.
 */
fun histogram(sorted: List<Long>, buckets: Int = 40): Histogram {
    val from = sorted.first()
    val to = sorted[((sorted.size - 1) * 0.99).toInt()]
    val counts = IntArray(buckets)
    var above = 0
    val width = (to - from).toDouble() / buckets
    for (value in sorted) {
        when {
            value > to -> above++
            width == 0.0 -> counts[0]++
            else -> counts[((value - from) / width).toInt().coerceAtMost(buckets - 1)]++
        }
    }
    return Histogram(from, to, counts.toList(), above)
}

/** [values] averaged over equal chunks to at most [points] points, keeping their order. */
fun downsample(values: List<Long>, points: Int = 80): List<Long> {
    if (values.size <= points) return values
    return (0 until points).map { i ->
        val start = i * values.size / points
        val end = (i + 1) * values.size / points
        values.subList(start, end).average().toLong()
    }
}
