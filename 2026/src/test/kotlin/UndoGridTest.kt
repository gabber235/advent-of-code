import aoc.DenseGrid
import aoc.Point
import aoc.SparseGrid
import aoc.grid
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class UndoGridTest {
    @Test
    fun transactionKeepsOnNonNullAndUnwindsOnNullOrThrow() {
        val base = "ab\ncd".grid()
        val grid = base.undoable()

        val failed =
            grid.transaction {
                grid[0, 0] = 'x'
                grid[0, 0] = 'y'
                grid[1, 1] = 'z'
                null
            }
        assertNull(failed)
        assertEquals("ab\ncd", base.toString())

        assertThrows(IllegalStateException::class.java) {
            grid.transaction {
                grid[0, 1] = '!'
                error("boom")
            }
        }
        assertEquals("ab\ncd", base.toString())

        val kept =
            grid.transaction {
                grid[1, 0] = 'B'
                "ok"
            }
        assertEquals("ok", kept)
        assertEquals("aB\ncd", base.toString())
    }

    @Test
    fun rollbackAlwaysUnwinds() {
        val base = "ab\ncd".grid()
        val grid = base.undoable()

        val snapshot =
            grid.rollback {
                grid[0, 0] = 'X'
                grid[1, 1] = 'Y'
                grid.toString()
            }

        assertEquals("Xb\ncY", snapshot)
        assertEquals("ab\ncd", base.toString())
    }

    @Test
    fun nestedTransactionsRollBackToTheRightLevel() {
        val base = "..\n..".grid()
        val grid = base.undoable()

        // Inner fails: outer changes remain.
        val outerKept =
            grid.transaction {
                grid[0, 0] = '1'
                grid.transaction {
                    grid[1, 0] = '2'
                    grid[0, 0] = '9'
                    null
                }
                assertEquals('1', grid[0, 0])
                assertEquals('.', grid[1, 0])
                "done"
            }
        assertEquals("done", outerKept)
        assertEquals("1.\n..", base.toString())

        // Inner succeeds, then outer fails: both roll back.
        val outerFailed =
            grid.transaction {
                grid[0, 1] = 'A'
                val inner =
                    grid.transaction {
                        grid[1, 1] = 'B'
                        "inner"
                    }
                assertEquals("inner", inner)
                assertEquals("1.\nAB", base.toString())
                null
            }
        assertNull(outerFailed)
        assertEquals("1.\n..", base.toString())
    }

    @Test
    fun sparseGridAndRotatedViewRemoveAddedPointsOnRollback() {
        val sparse = SparseGrid(mapOf(Point(0, 0) to 'a'))
        val grid = sparse.undoable()

        grid.rollback {
            grid[0, 0] = 'b'
            grid[5, -3] = 'c'
            assertEquals(2, sparse.size)
        }
        assertEquals(1, sparse.size)
        assertEquals('a', sparse[0, 0])
        assertFalse(Point(5, -3) in sparse)

        val view = sparse.view().rotateClockwise().undoable()
        view.rollback {
            view[0, 2] = 'z' // writes (2, 0) in sparse
            assertEquals('z', sparse[2, 0])
        }
        assertFalse(Point(2, 0) in sparse)
        assertEquals(1, sparse.size)
    }

    @Test
    fun handlesNullableGridFailedWritesAndCheckpoints() {
        val nullable = DenseGrid<Int?>(2, 1) { null }
        val grid = nullable.undoable()

        grid.rollback {
            grid[0, 0] = 42
            assertEquals(42, nullable[0, 0])
        }
        assertNull(nullable[0, 0])

        val mark = grid.checkpoint()
        assertThrows(IndexOutOfBoundsException::class.java) {
            grid[9, 9] = 1
        }
        assertEquals(mark, grid.checkpoint())

        assertThrows(IllegalArgumentException::class.java) {
            grid.rollbackTo(-1)
        }
        assertThrows(IllegalArgumentException::class.java) {
            grid.rollbackTo(mark + 1)
        }
        assertSame(grid, grid.undoable())
    }
}
