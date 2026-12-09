import aoc.DenseGrid
import aoc.Direction
import aoc.grid
import aoc.gridJson
import aoc.inspectValue
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class ShowTest {
    private enum class PlainKind {
        Open,
        Wall,
    }

    private enum class RichKind(
        val symbol: Char,
        val weight: Int,
    ) {
        Pipe('|', 2),
        Corner('F', 5),
        ;

        val lazyMap: Map<String, String> by lazy { error("lazy delegate should not be evaluated by inspectValue") }
    }

    private sealed interface Cell {
        data class Fixed(
            val kind: RichKind,
        ) : Cell {
            override fun toString() = kind.symbol.toString()
        }

        data class Options(
            val kinds: Set<RichKind>,
        ) : Cell {
            override fun toString() = "."
        }
    }

    private class Node(
        val name: String,
        var next: Node? = null,
    )

    @Test
    fun plainValuesProduceNoExtraDetail() {
        assertEquals("", inspectValue('#'))
        assertEquals("", inspectValue(42))
        assertEquals("", inspectValue("hello"))
        assertEquals("", inspectValue(true))
        assertEquals("", inspectValue(null))
        assertEquals("", inspectValue(PlainKind.Open))

        val json = "#.\n.#".grid().gridJson("plain")
        assertFalse("\"details\"" in json)
    }

    @Test
    fun objectsAndRichEnumsShowFieldsWithoutTriggeringLazyDelegates() {
        val options = Cell.Options(setOf(RichKind.Pipe, RichKind.Corner))
        assertEquals("Cell.Options\nkinds: [Pipe, Corner]", inspectValue(options))

        val fixed = Cell.Fixed(RichKind.Corner)
        assertEquals("Cell.Fixed\nkind: Corner (symbol: F, weight: 5)", inspectValue(fixed))

        val dir = Direction.Up
        assertTrue("delta: Point (x: 0, y: -1)" in inspectValue(dir))
    }

    @Test
    fun circularReferencesDoNotStackOverflow() {
        val a = Node("a")
        a.next = a
        assertEquals("ShowTest.Node\nname: a\nnext: <cycle>", inspectValue(a))
    }

    @Test
    fun gridJsonDeduplicatesDetailsAndSupportsCustomDetail() {
        val grid =
            DenseGrid(2, 1) { p ->
                if (p.x == 0) Cell.Fixed(RichKind.Pipe) else Cell.Options(setOf(RichKind.Pipe, RichKind.Corner))
            }
        val json = grid.gridJson("board")
        assertTrue("\"labels\":[\"|\",\".\"]" in json)
        assertTrue("\"details\":[" in json)
        assertTrue("kinds: [Pipe, Corner]" in json)
        assertTrue("\"d\":[0,1]" in json)

        val custom = grid.gridJson("board", detail = { cell -> "custom:${cell::class.simpleName}" }) { cell -> cell.toString() }
        assertTrue("custom:Fixed" in custom)
        assertTrue("custom:Options" in custom)
    }
}
