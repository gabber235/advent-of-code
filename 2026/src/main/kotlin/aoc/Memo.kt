package aoc

import arrow.core.MemoizationCache
import arrow.core.MemoizedDeepRecursiveFunction

/**
 * A memoized recursive function that never overflows the stack. Recurse with `callRecursive`:
 *
 * ```
 * val paths = memo<Pair<String, String>, Long>("paths") { (node, end) ->
 *     if (node == end) 1 else graph[node].orEmpty().sumOf { callRecursive(it to end) }
 * }
 * paths("you" to "out")
 * ```
 *
 * Arrow keeps the recursion on the heap; the cache here counts hits and misses so the runner can
 * print them. The runner clears every cache before each run, so a memo defined at the top level of
 * a day never leaks answers from the example into the real input.
 *
 * The cache is a plain HashMap: do not call one memo from several threads at once.
 */
fun <K, V> memo(
    name: String = "memo",
    block: suspend DeepRecursiveScope<K, V>.(K) -> V,
): DeepRecursiveFunction<K, V> = MemoizedDeepRecursiveFunction(CountingCache<K, V>(name).also(Memos::register), block)

internal class CountingCache<K, V>(val name: String) : MemoizationCache<K, V> {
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

internal object Memos {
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
