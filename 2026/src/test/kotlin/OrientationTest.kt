import aoc.Direction
import aoc.Orientation
import aoc.Point
import aoc.SparseGrid
import aoc.Transform
import aoc.grid
import aoc.sparseGrid
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class OrientationTest {
    private val samples = listOf(Point(0, 0), Point(1, 0), Point(2, -3), Point(-5, 7))

    @Test
    fun clockwiseIsAsSeenOnScreen() {
        assertEquals(Direction.Right.delta, Orientation.CLOCKWISE(Direction.Up.delta))
        assertEquals(Direction.Left.delta, Orientation.COUNTERCLOCKWISE(Direction.Up.delta))
        assertEquals(Point(-2, -3), Orientation.HALF_TURN(Point(2, 3)))
        assertEquals(Point(-2, 3), Orientation.MIRROR_X(Point(2, 3)))
        assertEquals(Point(2, -3), Orientation.MIRROR_Y(Point(2, 3)))
    }

    @Test
    fun thereAreEightDifferentOrientationsAndHalfOfThemMirror() {
        assertEquals(8, Orientation.ALL.map { it(Point(1, 2)) }.toSet().size)
        assertEquals(4, Orientation.ALL.count { it.mirrors })
        for (a in Orientation.ALL) for (b in Orientation.ALL) assertTrue((a then b) in Orientation.ALL)
    }

    @Test
    fun inversesUndo() {
        for (o in Orientation.ALL) {
            assertEquals(Orientation.IDENTITY, o then o.inverse)
            val t = Transform(o, Point(4, -9))
            for (p in samples) assertEquals(p, t.inverse(t(p)))
        }
    }

    @Test
    fun transformsApplyInTheOrderTheyAreBuilt() {
        val t = Transform.IDENTITY.rotateClockwise().mirrorX().shift(Point(10, 0))
        assertEquals(Point(9, 0), t(Point(0, -1)))
        val a = Transform(Orientation.CLOCKWISE, Point(1, 2))
        val b = Transform(Orientation.MIRROR_Y, Point(-3, 0))
        for (p in samples) assertEquals(b(a(p)), (a then b)(p))
    }

    @Test
    fun aViewReadsAndWritesThroughToTheGrid() {
        val grid = SparseGrid<Char>()
        grid[1, 0] = 'a'
        val turned = grid.view().rotateClockwise()
        assertEquals('a', turned[0, 1])
        assertNull(turned[1, 0])

        turned[5, 5] = 'b'
        assertEquals('b', grid[turned.transform.inverse(Point(5, 5))])
        assertEquals(Point(5, 5), turned.find('b'))
        assertEquals(Point(5, 5), turned.findOrNull('b'))
        assertNull(turned.findOrNull('z'))
        assertTrue('b' in turned)
        assertEquals(setOf('a', 'b'), turned.values)
    }

    @Test
    fun turningAViewNeverChangesTheGrid() {
        val grid = "ab\ncd".sparseGrid()
        val before = grid.render()
        assertEquals("ca\ndb", grid.view().rotateClockwise().render())
        assertEquals("ba\ndc", grid.view().mirrorX().render())
        assertEquals(before, grid.render())
    }

    @Test
    fun viewsStack() {
        val grid = "ab\ncd".sparseGrid()
        val twice = grid.view().rotateClockwise().view(Transform().rotateClockwise())
        assertEquals(grid.view().rotateHalf().render(), twice.render())
        assertEquals("dc\nba", twice.render())
    }

    @Test
    fun neighboursByDirection() {
        val p = Point(5, 5)
        assertEquals(Point(5, 4), p.up)
        assertEquals(Point(5, 6), p.down)
        assertEquals(Point(4, 5), p.left)
        assertEquals(Point(6, 5), p.right)

        //  a
        // bxc
        //  d
        val grid = ".a.\nbxc\n.d.".sparseGrid()
        val x = grid.find('x')
        assertEquals('a', grid.above(x))
        assertEquals('d', grid.below(x))
        assertEquals('b', grid.leftOf(x))
        assertEquals('c', grid.rightOf(x))
        assertEquals('a', grid[x, Direction.Up])
        assertNull(grid.above(grid.find('a')))

        val dense = "ab\ncd".grid()
        assertNull(dense.above(Point(0, 0))) // outside a dense grid gives null, not an error
        assertEquals('c', dense.below(Point(0, 0)))
    }

    @Test
    fun aboveInAViewMeansAboveAsTheViewShowsIt() {
        val grid = ".a.\nbxc\n.d.".sparseGrid()
        val turned = grid.view().rotateClockwise()
        val x = turned.find('x')
        assertEquals('b', turned.above(x)) // b was left of x; a clockwise turn brings it to the top
        assertEquals('a', turned.rightOf(x))
    }

    @Test
    fun aDenseGridCanBeViewedToo() {
        val view = "ab\ncd".grid().view().shift(Point(10, 10))
        assertEquals('d', view[11, 11])
        assertFalse(Point(0, 0) in view)
        assertEquals(10..11 to 10..11, view.bounds)
    }
}
