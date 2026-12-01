package aoc.harness

import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.LongAdder
import kotlin.time.Duration.Companion.nanoseconds

/** The time recorded by [aoc.section]: total time and calls per name, in the order first seen. Safe across threads. */
object Sections {
    const val PROPERTY = "aoc.sections"

    /** Set once per JVM by `-Daoc.sections`. A static final field, so the JIT folds it to a constant. */
    @JvmField
    val ON: Boolean = System.getProperty(PROPERTY) != null

    private class Stat(val name: String, val order: Int) {
        val nanos = LongAdder()
        val calls = LongAdder()
    }

    private val stats = ConcurrentHashMap<String, Stat>()
    private val order = AtomicInteger()

    @PublishedApi
    internal fun record(name: String, start: Long) {
        val elapsed = System.nanoTime() - start
        val stat = stats[name] ?: stats.computeIfAbsent(name) { Stat(it, order.getAndIncrement()) }
        stat.nanos.add(elapsed)
        stat.calls.increment()
    }

    fun clear() {
        stats.clear()
        order.set(0)
    }

    fun snapshot(): List<SectionStat> = stats.values.sortedBy { it.order }.map { SectionStat(it.name, it.nanos.sum().nanoseconds, it.calls.sum()) }
}
