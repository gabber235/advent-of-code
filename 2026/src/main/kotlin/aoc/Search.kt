package aoc

import java.util.PriorityQueue

/**
 * What [bfs] or [dijkstra] found. It reads as the map of each reached state to its cost, and also
 * says which state stopped the search early ([stoppedAt]) and what that state cost ([stopDistance]).
 * Both are null when the search ran out of states without [stop][bfs] matching.
 */
class SearchResult<T, D>(
    val distances: Map<T, D>,
    val stoppedAt: T?,
) : Map<T, D> by distances {
    /** The cost to [stoppedAt], or null when nothing stopped the search. */
    val stopDistance: D? get() = stoppedAt?.let { distances[it] }

    override fun toString() = "SearchResult(stoppedAt=$stoppedAt, stopDistance=$stopDistance, ${distances.size} states)"
}

/**
 * Breadth first search from [start]. Returns the number of steps to every state it reached.
 * Stops early, after recording it, at the first state for which [stop] is true; the result's
 * [SearchResult.stoppedAt] and [SearchResult.stopDistance] name that state and its steps.
 */
fun <T> bfs(start: T, stop: (T) -> Boolean = { false }, neighbors: (T) -> Iterable<T>): SearchResult<T, Int> {
    val distances = hashMapOf(start to 0)
    val queue = ArrayDeque(listOf(start))
    while (queue.isNotEmpty()) {
        val current = queue.removeFirst()
        if (stop(current)) return SearchResult(distances, current)
        for (next in neighbors(current)) {
            if (next !in distances) {
                distances[next] = distances.getValue(current) + 1
                queue += next
            }
        }
    }
    return SearchResult(distances, null)
}

/**
 * Shortest paths from [start] where each step has a cost. [neighbors] gives each next state with
 * the cost of stepping to it. Returns the lowest cost to every state it settled. Stops early at the
 * first settled state for which [stop] is true; the result's [SearchResult.stoppedAt] and
 * [SearchResult.stopDistance] name that state and its cost.
 */
fun <T> dijkstra(start: T, stop: (T) -> Boolean = { false }, neighbors: (T) -> Iterable<Pair<T, Long>>): SearchResult<T, Long> {
    val best = hashMapOf(start to 0L)
    val settled = hashMapOf<T, Long>()
    val queue = PriorityQueue<Pair<T, Long>>(compareBy { it.second }).apply { add(start to 0L) }
    while (queue.isNotEmpty()) {
        val (current, cost) = queue.poll()
        if (current in settled) continue
        settled[current] = cost
        if (stop(current)) return SearchResult(settled, current)
        for ((next, step) in neighbors(current)) {
            val nextCost = cost + step
            if (next !in settled && nextCost < (best[next] ?: Long.MAX_VALUE)) {
                best[next] = nextCost
                queue += next to nextCost
            }
        }
    }
    return SearchResult(settled, null)
}

/**
 * Like [dijkstra], but guided toward [stop] by [estimate]: a guess of the cost still needed from a
 * state. The search always continues from the state with the lowest cost so far plus estimate, so
 * it reaches the goal while looking at far fewer states.
 *
 * [estimate] must never guess more than the real remaining cost (0 at the goal); then
 * [SearchResult.stopDistance] is the lowest cost. A state is looked at again when a cheaper way to
 * it turns up, so the answer stays right even if the estimate is uneven. The map holds the cost
 * each looked-at state had when last expanded; only the stop state's cost is sure to be the lowest.
 */
fun <T> aStar(
    start: T,
    stop: (T) -> Boolean,
    estimate: (T) -> Long,
    neighbors: (T) -> Iterable<Pair<T, Long>>,
): SearchResult<T, Long> {
    class Entry(val state: T, val cost: Long, val priority: Long)

    val best = hashMapOf(start to 0L)
    val expanded = hashMapOf<T, Long>()
    // Lowest cost plus estimate first; on a tie, the state further along, which reaches the goal sooner.
    val queue = PriorityQueue<Entry>(compareBy<Entry> { it.priority }.thenByDescending { it.cost })
    queue += Entry(start, 0L, estimate(start))
    while (queue.isNotEmpty()) {
        val entry = queue.poll()
        if (entry.cost > best.getValue(entry.state)) continue
        expanded[entry.state] = entry.cost
        if (stop(entry.state)) return SearchResult(expanded, entry.state)
        for ((next, step) in neighbors(entry.state)) {
            val nextCost = entry.cost + step
            if (nextCost < (best[next] ?: Long.MAX_VALUE)) {
                best[next] = nextCost
                queue += Entry(next, nextCost, nextCost + estimate(next))
            }
        }
    }
    return SearchResult(expanded, null)
}
