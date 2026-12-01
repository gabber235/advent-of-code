package aoc

import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.LongAdder
import kotlin.contracts.ExperimentalContracts
import kotlin.contracts.InvocationKind
import kotlin.contracts.contract

/**
 * Times a phase of a solution, such as parsing or a search, so `aoc bench` can show where a part
 * spends its time:
 *
 * ```
 * val grid = section("parse") { input.grid() }
 * ```
 *
 * The timed bench runs happen in a JVM with sections off. [Sections.ON] is then a constant, so the
 * JIT removes the check and a section costs nothing. A second JVM runs the part again with sections
 * on to measure each one's share.
 *
 * Reading the clock costs about 13ns, and on Apple Silicon the clock ticks in 42ns steps. Wrap
 * whole phases, not the body of a hot loop. Inside parallel code, sections add up the time of every
 * thread, so their shares can total more than 100%.
 */
@OptIn(ExperimentalContracts::class)
inline fun <T> section(name: String, block: () -> T): T {
    contract { callsInPlace(block, InvocationKind.EXACTLY_ONCE) }
    if (!Sections.ON) return block()
    val start = System.nanoTime()
    try {
        return block()
    } finally {
        Sections.record(name, start)
    }
}

/** The time recorded by [section]: total time and calls per name, in the order first seen. */
object Sections {
    /** Set once per JVM by `-Daoc.sections`. A static final field, so the JIT folds it to a constant. */
    @JvmField
    val ON: Boolean = System.getProperty("aoc.sections") != null

    class Stat(val name: String, val order: Int) {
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

    fun snapshot(): List<Stat> = stats.values.sortedBy { it.order }
}
