import aoc.Point
import aoc.SparseGrid
import aoc.grid
import aoc.sparseGrid
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class SparseGridTest {
    @Test
    fun valuesGoAnywhereAndTheRestAreHoles() {
        val grid = SparseGrid<Int>()
        grid[Point(-3, 7)] = 42
        grid[Point(1000, -1000)] = 1
        assertEquals(42, grid[Point(-3, 7)])
        assertNull(grid[Point(0, 0)])
        assertFalse(Point(0, 0) in grid)
        assertEquals(2, grid.size)
        assertEquals(42, grid.remove(Point(-3, 7)))
        assertNull(grid[Point(-3, 7)])
    }

    @Test
    fun xAndYIndexLikeAPoint() {
        val grid = SparseGrid<Char>()
        grid[-1, 2] = 'a'
        assertEquals('a', grid[Point(-1, 2)])
        assertEquals('a', grid[-1, 2])
        assertNull(grid[0, 0])

        val dense = "ab\ncd".grid()
        dense[1, 0] = 'x'
        assertEquals('x', dense[Point(1, 0)])
        assertEquals('c', dense[0, 1])
    }

    @Test
    fun inTellsWhetherAValueIsInTheGrid() {
        val sparse = "#.\n.@".sparseGrid()
        assertTrue('@' in sparse)
        assertFalse('.' in sparse)
        assertTrue(Point(1, 1) in sparse)

        val dense = "#.\n.@".grid()
        assertTrue('.' in dense)
        assertFalse('x' in dense)
        assertEquals(Point(1, 1), dense.find('@'))
        assertEquals(Point(1, 1), dense.findOrNull('@'))
        assertNull(dense.findOrNull('x'))
        assertEquals(2, dense.count { it == '.' })
    }

    @Test
    fun findingAValueFollowsEverySetAndRemove() {
        val grid = SparseGrid<Int>()
        grid[0, 0] = 1
        grid[5, -2] = 2
        assertEquals(Point(5, -2), grid.find(2))

        grid[5, -2] = 3 // overwriting drops 2
        assertFalse(2 in grid)
        assertEquals(Point(5, -2), grid.find(3))

        grid[1, 1] = 1
        assertEquals(listOf(Point(0, 0), Point(1, 1)), grid.findAll(1))
        grid.remove(Point(0, 0))
        assertEquals(Point(1, 1), grid.find(1))
        grid.remove(Point(1, 1))
        assertFalse(1 in grid)
        assertEquals(emptyList<Point>(), grid.findAll(1))
        assertThrows(NoSuchElementException::class.java) { grid.find(1) }
        assertNull(grid.findOrNull(1))
        assertEquals(Point(5, -2), grid.findOrNull(3))
    }

    @Test
    fun valuesListEachValueOnce() {
        val sparse = "#.#\n.@.".sparseGrid()
        assertEquals(setOf('#', '@'), sparse.values)
        sparse.remove(Point(1, 1))
        assertEquals(setOf('#'), sparse.values)
        assertEquals(setOf('#', '.', '@'), "#.#\n.@.".grid().values)
    }

    @Test
    fun boundsReachEveryValue() {
        val grid = SparseGrid(mapOf(Point(-2, 5) to 'a', Point(3, -1) to 'b'))
        assertEquals(-2..3 to -1..5, grid.bounds)
        assertTrue(SparseGrid<Char>().bounds.first.isEmpty())
    }

    @Test
    fun neighborsSkipHoles() {
        val grid = "#.\n##".sparseGrid()
        assertEquals(listOf(Point(0, 1)), grid.neighbors4(Point(0, 0)))
        assertEquals(setOf(Point(0, 1), Point(1, 1)), grid.neighbors8(Point(0, 0)).toSet())
    }

    @Test
    fun parsingLeavesHolesOutAndRenderingPutsThemBack() {
        val grid = "#..\n.#.\n..#".sparseGrid()
        assertEquals(3, grid.size)
        assertEquals("#..\n.#.\n..#", grid.render())
        assertEquals("# \n #", SparseGrid(mapOf(Point(-1, -1) to '#', Point(0, 0) to '#')).render(hole = ' '))
    }

    @Test
    fun mapAndCopyLeaveTheOriginalAlone() {
        val grid = SparseGrid(mapOf(Point(0, 0) to 1))
        val doubled = grid.map { _, value -> value * 2 }
        val copy = grid.copy().apply { set(Point(5, 5), 9) }
        assertEquals(2, doubled[Point(0, 0)])
        assertEquals(1, grid.size)
        assertEquals(2, copy.size)
    }
}
