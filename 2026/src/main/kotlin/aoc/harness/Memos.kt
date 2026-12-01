package aoc.harness

import arrow.core.MemoizationCache

/** A memo cache that counts hits and misses, so a run can show how well the memo works. */
class CountingCache<K, V>(val name: String) : MemoizationCache<K, V> {
    private val values = HashMap<K, V>()
    var hits = 0L
        private set
    var misses = 0L
        private set
    val size get() = values.size

    override fun get(key: K): V? = values[key].also { if (it == null) misses++ else hits++ }

    override fun set(key: K, value: V): V {
        values[key] = value
        return value
    }

    fun clear() {
        values.clear()
        hits = 0
        misses = 0
    }
}

/**
 * Every memo cache created by [aoc.memo]. The harness clears them all before each run, so a memo
 * defined at the top level of a day never carries answers from one input, or one benchmark run,
 * into the next.
 */
object Memos {
    private val caches = mutableListOf<CountingCache<*, *>>()

    @Synchronized
    fun register(cache: CountingCache<*, *>) {
        caches += cache
    }

    @Synchronized
    fun clear() = caches.forEach { it.clear() }

    @Synchronized
    fun used(): List<CountingCache<*, *>> = caches.filter { it.hits + it.misses > 0 }
}
