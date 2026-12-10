import aoc.aStar
import aoc.bfs
import aoc.dijkstra
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class SearchTest {
    @Test
    fun bfsNamesTheStateThatStoppedIt() {
        val result = bfs(0, stop = { it == 7 }) { listOf(it + 1, it + 2) }
        assertEquals(7, result.stoppedAt)
        assertEquals(4, result.stopDistance)
        assertEquals(4, result[7])
    }

    @Test
    fun bfsCanStopAtTheStart() {
        val result = bfs(3, stop = { it == 3 }) { listOf(it + 1) }
        assertEquals(3, result.stoppedAt)
        assertEquals(0, result.stopDistance)
    }

    @Test
    fun bfsWithoutAStopReachesEverythingAndNamesNothing() {
        val result = bfs(0) { if (it < 5) listOf(it + 1) else emptyList() }
        assertNull(result.stoppedAt)
        assertNull(result.stopDistance)
        assertEquals((0..5).associateWith { it }, result.toMap())
    }

    @Test
    fun dijkstraNamesTheStateThatStoppedIt() {
        val edges = mapOf("a" to listOf("b" to 5L, "c" to 1L), "c" to listOf("b" to 2L), "b" to listOf("d" to 1L))
        val result = dijkstra("a", stop = { it == "b" }) { edges[it].orEmpty() }
        assertEquals("b", result.stoppedAt)
        assertEquals(3L, result.stopDistance)
        assertNull(result["d"])
    }

    @Test
    fun dijkstraWithoutAStopNamesNothing() {
        val result = dijkstra(1) { if (it < 3) listOf(it + 1 to 10L) else emptyList() }
        assertNull(result.stoppedAt)
        assertEquals(20L, result[3])
    }

    @Test
    fun aStarFindsTheCheapestWayOnAGrid() {
        // 10 by 10 open grid with a wall at x = 5 except a gap at y = 9.
        val open = { x: Int, y: Int -> x in 0..9 && y in 0..9 && (x != 5 || y == 9) }
        val goal = 9 to 0
        val result = aStar(
            0 to 0,
            stop = { it == goal },
            estimate = { (x, y) -> (Math.abs(goal.first - x) + Math.abs(goal.second - y)).toLong() },
        ) { (x, y) ->
            listOf(x + 1 to y, x - 1 to y, x to y + 1, x to y - 1).filter { (a, b) -> open(a, b) }.map { it to 1L }
        }
        assertEquals(goal, result.stoppedAt)
        assertEquals(27L, result.stopDistance)
    }

    @Test
    fun aStarAgreesWithDijkstraWhenTheEstimateIsZero() {
        val edges = mapOf("a" to listOf("b" to 5L, "c" to 1L), "c" to listOf("b" to 2L), "b" to listOf("d" to 1L))
        val result = aStar("a", stop = { it == "d" }, estimate = { 0L }) { edges[it].orEmpty() }
        assertEquals(4L, result.stopDistance)
    }

    @Test
    fun aStarStillFindsTheCheapestWayWhenTheEstimateIsUneven() {
        // The estimate is never too high but jumps around, so "c" is first reached the long way.
        val edges = mapOf("s" to listOf("a" to 1L, "b" to 4L), "a" to listOf("c" to 5L), "b" to listOf("c" to 1L), "c" to listOf("g" to 3L))
        val guess = mapOf("s" to 0L, "a" to 0L, "b" to 4L, "c" to 0L, "g" to 0L)
        val result = aStar("s", stop = { it == "g" }, estimate = { guess.getValue(it) }) { edges[it].orEmpty() }
        assertEquals(8L, result.stopDistance)
    }

    @Test
    fun aStarWithAnUnreachableGoalNamesNothing() {
        val result = aStar(0, stop = { it == 99 }, estimate = { 0L }) { if (it < 3) listOf(it + 1 to 1L) else emptyList() }
        assertNull(result.stoppedAt)
        assertEquals(3L, result[3])
    }
}
