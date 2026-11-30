package aoc

import java.util.PriorityQueue

/**
 * Breadth first search from [start]. Returns the number of steps to every state it reached.
 * Stops early, after recording it, at the first state for which [stop] is true.
 */
fun <T> bfs(start: T, stop: (T) -> Boolean = { false }, neighbors: (T) -> Iterable<T>): Map<T, Int> {
    val distances = hashMapOf(start to 0)
    val queue = ArrayDeque(listOf(start))
    while (queue.isNotEmpty()) {
        val current = queue.removeFirst()
        if (stop(current)) break
        for (next in neighbors(current)) {
            if (next !in distances) {
                distances[next] = distances.getValue(current) + 1
                queue += next
            }
        }
    }
    return distances
}

/**
 * Shortest paths from [start] where each step has a cost. [neighbors] gives each next state with
 * the cost of stepping to it. Returns the lowest cost to every state it settled. Stops early at the
 * first settled state for which [stop] is true.
 */
fun <T> dijkstra(start: T, stop: (T) -> Boolean = { false }, neighbors: (T) -> Iterable<Pair<T, Long>>): Map<T, Long> {
    val best = hashMapOf(start to 0L)
    val settled = hashMapOf<T, Long>()
    val queue = PriorityQueue<Pair<T, Long>>(compareBy { it.second }).apply { add(start to 0L) }
    while (queue.isNotEmpty()) {
        val (current, cost) = queue.poll()
        if (current in settled) continue
        settled[current] = cost
        if (stop(current)) break
        for ((next, step) in neighbors(current)) {
            val nextCost = cost + step
            if (next !in settled && nextCost < (best[next] ?: Long.MAX_VALUE)) {
                best[next] = nextCost
                queue += next to nextCost
            }
        }
    }
    return settled
}
