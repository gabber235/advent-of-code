import aoc.Direction
import aoc.DenseGrid
import aoc.Point
import aoc.SparseGrid
import aoc.grid
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class GridTest {
    @Test
    fun widthHeightAndBoundsWorkAcrossGridTypes() {
        val dense = "abcd\nefgh".grid()
        assertEquals(4, dense.width)
        assertEquals(2, dense.height)
        assertEquals(8, dense.area)
        assertEquals(0..3 to 0..1, dense.bounds)

        val rotated = dense.view().rotateClockwise()
        assertEquals(2, rotated.width)
        assertEquals(4, rotated.height)
        assertEquals(8, rotated.area)
        assertEquals(-1..0 to 0..3, rotated.bounds)

        val sparse = SparseGrid(mapOf(Point(-2, 5) to 'a', Point(1, 3) to 'b'))
        assertEquals(4, sparse.width)
        assertEquals(3, sparse.height)
        assertEquals(12, sparse.area)
        assertEquals(-2..1 to 3..5, sparse.bounds)

        val emptySparse = SparseGrid<Char>()
        assertEquals(0, emptySparse.width)
        assertEquals(0, emptySparse.height)
        assertEquals(0, emptySparse.area)
        assertTrue(emptySparse.bounds.first.isEmpty())
        assertTrue(emptySparse.view().rotateClockwise().bounds.first.isEmpty())

        val emptyDense = DenseGrid(0, 3) { '.' }
        assertEquals(0, emptyDense.area)
        assertTrue(emptyDense.bounds.first.isEmpty())
    }

    @Test
    fun rowsAndColumnsSpanBoundsInsideAndOutside() {
        val grid = "abc\ndef".grid()

        assertEquals(listOf(Point(0, 0), Point(1, 0), Point(2, 0)), grid.row(0).toList())
        assertEquals(listOf(Point(0, -1), Point(1, -1), Point(2, -1)), grid.row(-1).toList())
        assertEquals(listOf(Point(0, 2), Point(1, 2), Point(2, 2)), grid.row(2).toList())

        assertEquals(listOf(Point(0, 0), Point(0, 1)), grid.column(0).toList())
        assertEquals(listOf(Point(-1, 0), Point(-1, 1)), grid.column(-1).toList())
        assertEquals(listOf(Point(3, 0), Point(3, 1)), grid.column(3).toList())

        assertEquals(
            listOf(
                listOf(Point(0, 0), Point(1, 0), Point(2, 0)),
                listOf(Point(0, 1), Point(1, 1), Point(2, 1)),
            ),
            grid.rows.map { it.toList() }.toList(),
        )
        assertEquals(
            listOf(
                listOf(Point(0, 0), Point(0, 1)),
                listOf(Point(1, 0), Point(1, 1)),
                listOf(Point(2, 0), Point(2, 1)),
            ),
            grid.columns.map { it.toList() }.toList(),
        )
    }

    @Test
    fun sideReturnsInsideEdgeOrOutsideStrip() {
        val grid = "abc\ndef\nghi".grid()

        assertEquals(listOf(Point(0, 0), Point(1, 0), Point(2, 0)), grid.side(Direction.Up).toList())
        assertEquals(listOf(Point(0, 2), Point(1, 2), Point(2, 2)), grid.side(Direction.Down).toList())
        assertEquals(listOf(Point(0, 0), Point(0, 1), Point(0, 2)), grid.side(Direction.Left).toList())
        assertEquals(listOf(Point(2, 0), Point(2, 1), Point(2, 2)), grid.side(Direction.Right).toList())

        assertEquals(listOf(Point(0, -1), Point(1, -1), Point(2, -1)), grid.side(Direction.Up, offset = 1).toList())
        assertEquals(listOf(Point(0, 3), Point(1, 3), Point(2, 3)), grid.side(Direction.Down, offset = 1).toList())
        assertEquals(listOf(Point(-1, 0), Point(-1, 1), Point(-1, 2)), grid.side(Direction.Left, offset = 1).toList())
        assertEquals(listOf(Point(3, 0), Point(3, 1), Point(3, 2)), grid.side(Direction.Right, offset = 1).toList())

        assertEquals(listOf(Point(0, -2), Point(1, -2), Point(2, -2)), grid.side(Direction.Up, offset = 2).toList())
    }

    @Test
    fun borderOutsideSidesAndOutsideRingOnThreeByThreeGrid() {
        val grid = "abc\ndef\nghi".grid()

        assertEquals(
            listOf(
                Point(0, 0),
                Point(1, 0),
                Point(2, 0),
                Point(2, 1),
                Point(2, 2),
                Point(1, 2),
                Point(0, 2),
                Point(0, 1),
            ),
            grid.border.toList(),
        )
        assertClosedLoop(grid.border)

        assertEquals(
            listOf(
                Point(0, -1),
                Point(1, -1),
                Point(2, -1),
                Point(3, 0),
                Point(3, 1),
                Point(3, 2),
                Point(0, 3),
                Point(1, 3),
                Point(2, 3),
                Point(-1, 0),
                Point(-1, 1),
                Point(-1, 2),
            ),
            grid.outsideSides.toList(),
        )
        assertEquals(12, grid.outsideSides.toSet().size)

        assertEquals(16, grid.outsideRing.count())
        assertClosedLoop(grid.outsideRing)
        assertEquals(
            setOf(Point(-1, -1), Point(3, -1), Point(3, 3), Point(-1, 3)),
            grid.outsideRing.toSet() - grid.outsideSides.toSet(),
        )
    }

    @Test
    fun borderAndOutsideHandleDegenerateAndEmptyGrids() {
        val empty = SparseGrid<Char>()
        assertTrue(empty.row(0).none())
        assertTrue(empty.column(0).none())
        assertTrue(empty.rows.none())
        assertTrue(empty.columns.none())
        assertTrue(empty.side(Direction.Up, 1).none())
        assertTrue(empty.border.none())
        assertTrue(empty.outsideSides.none())
        assertTrue(empty.outsideRing.none())

        val single = DenseGrid(1, 1) { '#' }
        assertEquals(listOf(Point(0, 0)), single.border.toList())
        assertEquals(
            listOf(Point(0, -1), Point(1, 0), Point(0, 1), Point(-1, 0)),
            single.outsideSides.toList(),
        )
        assertEquals(8, single.outsideRing.count())
        assertClosedLoop(single.outsideRing)

        val wide = "abc".grid()
        assertEquals(listOf(Point(0, 0), Point(1, 0), Point(2, 0)), wide.border.toList())
        assertEquals(8, wide.outsideSides.count())
        assertEquals(8, wide.outsideSides.toSet().size)
        assertEquals(12, wide.outsideRing.count())
        assertClosedLoop(wide.outsideRing)

        val tall = "a\nb\nc".grid()
        assertEquals(listOf(Point(0, 0), Point(0, 1), Point(0, 2)), tall.border.toList())
        assertEquals(8, tall.outsideSides.count())
        assertEquals(8, tall.outsideSides.toSet().size)
        assertEquals(12, tall.outsideRing.count())
        assertClosedLoop(tall.outsideRing)

        val twoByTwo = "ab\ncd".grid()
        assertEquals(listOf(Point(0, 0), Point(1, 0), Point(1, 1), Point(0, 1)), twoByTwo.border.toList())
        assertClosedLoop(twoByTwo.border)
    }

    @Test
    fun sparseGridAndGridViewUseTheirOwnBounds() {
        val sparse = SparseGrid(mapOf(Point(-2, 5) to 'a', Point(0, 4) to 'b'))
        // Bounds are -2..0 by 4..5 (width 3, height 2).
        assertEquals(listOf(Point(-2, 3), Point(-1, 3), Point(0, 3)), sparse.side(Direction.Up, 1).toList())
        assertEquals(6, sparse.border.count())
        assertClosedLoop(sparse.border)
        assertEquals(10, sparse.outsideSides.count())
        assertEquals(14, sparse.outsideRing.count())
        assertClosedLoop(sparse.outsideRing)

        val view = "abcd\nefgh".grid().view().rotateClockwise().shift(Point(10, 20))
        // 4x2 rotated clockwise is -1..0 by 0..3, shifted to 9..10 by 20..23.
        assertEquals(9..10 to 20..23, view.bounds)
        assertEquals(listOf(Point(9, 19), Point(10, 19)), view.side(Direction.Up, 1).toList())
        assertEquals(listOf(Point(8, 20), Point(8, 21), Point(8, 22), Point(8, 23)), view.side(Direction.Left, 1).toList())
        assertEquals(12, view.outsideSides.count())
        assertEquals(16, view.outsideRing.count())
        assertClosedLoop(view.outsideRing)
    }

    private fun assertClosedLoop(sequence: Sequence<Point>) {
        val points = sequence.toList()
        assertEquals(points.size, points.toSet().size, "loop should contain no duplicate points")
        for (i in points.indices) {
            val next = points[(i + 1) % points.size]
            assertEquals(1, points[i].manhattan(next), "${points[i]} and $next should be adjacent")
        }
    }
}
