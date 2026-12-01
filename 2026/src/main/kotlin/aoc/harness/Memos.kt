package aoc.harness

import arrow.core.MemoizationCache

/**
 * A memo cache that belongs to one run: when a new run starts (see [Memos.newRun]), its first use
 * empties it, so it never carries answers from one input, or one benchmark run, into the next. It
 * counts hits and misses so a run can show how well the memo works.
 */
class CountingCache<K, V>(val name: String) : MemoizationCache<K, V> {
    private val values = HashMap<K, V>()
    private var run = -1L
    var hits = 0L
        private set
    var misses = 0L
        private set
    val size get() = values.size

    override fun get(key: K): V? {
        joinCurrentRun()
        return values[key].also { if (it == null) misses++ else hits++ }
    }

    override fun set(key: K, value: V): V {
        joinCurrentRun()
        values[key] = value
        return value
    }

    private fun joinCurrentRun() {
        if (run == Memos.run) return
        values.clear()
        hits = 0
        misses = 0
        run = Memos.run
        Memos.used(this)
    }
}

/**
 * The memo caches of the current run. Starting a run is O(1): each cache notices the new run on its
 * next use and empties itself, so caches created inside a part are not kept alive by a registry.
 */
object Memos {
    @Volatile
    var run = 0L
        private set

    private val used = mutableListOf<CountingCache<*, *>>()

    /** Starts a new run: every cache is empty again on its next use. */
    @Synchronized
    fun newRun() {
        run++
        used.clear()
    }

    @Synchronized
    fun used(cache: CountingCache<*, *>) {
        used += cache
    }

    /** The caches used since the run started, for the run's statistics. */
    @Synchronized
    fun used(): List<CountingCache<*, *>> = used.toList()
}
