package aoc

import aoc.harness.CountingCache
import aoc.harness.Memos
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
 * Arrow keeps the recursion on the heap; the cache counts hits and misses so a run can show them.
 * Every call of a part starts with empty caches, so a memo defined at the top level of a day never
 * leaks answers from the example into the real input, in runs, tests, and benchmarks alike.
 *
 * The cache is a plain HashMap: do not call one memo from several threads at once.
 */
fun <K, V> memo(
    name: String = "memo",
    block: suspend DeepRecursiveScope<K, V>.(K) -> V,
): DeepRecursiveFunction<K, V> = MemoizedDeepRecursiveFunction(CountingCache<K, V>(name), block)
