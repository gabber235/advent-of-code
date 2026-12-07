import aoc.Graph
import aoc.Point
import aoc.Shape
import aoc.edge
import aoc.graphJson
import aoc.grid
import aoc.kindOf
import aoc.simpleGraph
import aoc.toGraph
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class GraphTest {
    private sealed interface Gate

    private data object And : Gate

    private data class Wire(val name: String)

    @Test
    fun nodesHoldDataAndAKind() {
        val g = Graph<String, Any, Int>()
        g.node("a", And)
        g.node("b", Wire("x"))
        g.node("c", 7, kind = "number")
        assertEquals("And", g["a"].kind)
        assertEquals("Wire", g["b"].kind)
        assertEquals("number", g["c"].kind)
        assertEquals("node", kindOf("text"))
        assertThrows(NoSuchElementException::class.java) { g["missing"] }
        assertNull(g.getOrNull("missing"))
    }

    @Test
    fun undirectedEdgesGoBothWays() {
        val g = "a-b\nb-c\nc: d e".toGraph()
        assertEquals(listOf("a", "c"), g.neighbors("b"))
        assertEquals(listOf("b", "d", "e"), g.neighbors("c"))
        assertEquals(g.edgeBetween("a", "b"), g.edgeBetween("b", "a"))
        assertEquals(4, g.edgeCount)
        g.remove("c")
        assertEquals(listOf("a"), g.neighbors("b"))
        assertEquals(1, g.edgeCount)
    }

    @Test
    fun directedEdgesKeepTheirWay() {
        val g = "a -> b, c\nb -> c".toGraph(directed = true)
        assertEquals(listOf("b", "c"), g.neighbors("a"))
        assertEquals(listOf("a", "b"), g.incoming("c"))
        assertNull(g.edgeBetween("b", "a"))
        assertEquals(listOf("a", "b", "c"), g.topologicalOrder())
        assertNull(g.cycle())
        g.edge("c", "a")
        assertEquals(setOf("a", "b", "c"), g.cycle()!!.toSet())
        assertThrows(IllegalStateException::class.java) { g.topologicalOrder() }
        assertEquals(listOf(setOf("a", "b", "c")), g.stronglyConnected())
    }

    @Test
    fun pathsFollowTheCheapestRoute() {
        val g = Graph<String, Unit, Int>(newNode = { })
        g.edge("a", "b", 1)
        g.edge("b", "c", 1)
        g.edge("a", "c", 5)
        assertEquals(listOf("a", "c"), g.path("a", "c"))
        assertEquals(listOf("a", "b", "c"), g.path("a", "c") { it.data.toLong() })
        assertEquals(2L, g.distance("a", "c") { it.data.toLong() })
        g.node("z", Unit)
        assertNull(g.path("a", "z"))
        assertEquals(mapOf("a" to 0L, "b" to 1L, "c" to 2L), g.distances("a") { it.data.toLong() })
    }

    @Test
    fun reachableStopsAtADepth() {
        val g = "a -> b\nb -> c\nc -> d\nx -> a".toGraph(directed = true)
        assertEquals(mapOf("a" to 0, "b" to 1, "c" to 2, "d" to 3), g.reachable("a"))
        assertEquals(setOf("a", "b", "c"), g.reachable("a", depth = 2).keys)
        assertEquals(mapOf("a" to 0), g.reachable("a", depth = 0))
        assertEquals(setOf("x", "a", "b", "c", "d"), "a-b\nb-c\nc-d\nx-a".toGraph().reachable("b").keys)
    }

    @Test
    fun componentsCliquesAndCuts() {
        val g = simpleGraph<Int>()
        for ((a, b) in listOf(1 to 2, 2 to 3, 3 to 1, 3 to 4, 4 to 5, 5 to 6, 6 to 4)) g.edge(a, b)
        g.edge(7, 8)
        assertEquals(listOf(setOf(1, 2, 3, 4, 5, 6), setOf(7, 8)), g.components())
        assertEquals(3, g.cliques().first().size)
        val (weight, side) = g.filter { it.key <= 6 }.minCut()
        assertEquals(1.0, weight)
        assertTrue(side == setOf(1, 2, 3) || side == setOf(4, 5, 6))
        assertTrue(g.cycle() != null)
        assertFalse(simpleGraph<Int>().apply { edge(1, 2) }.cycle() != null)
    }

    @Test
    fun corridorsShrinkToJunctions() {
        val maze = "#######\n#.....#\n#.###.#\n#.....#\n#######".grid()
        val g = maze.toGraph { it == '.' }
        assertEquals(12, g.size)
        g.contract(keep = { it.key == Point(1, 1) }) { a, b -> a + b }
        // The loop of 12 cells becomes the kept corner and one node opposite, joined two ways round.
        assertTrue(g.size < 12)
        assertEquals(12, g.edges.sumOf { it.data })
    }

    @Test
    fun hyperedgesAreOneStepToEachTarget() {
        val g = simpleGraph<String>(directed = true)
        val link = g.hyperedge("src", listOf("a", "b", "c"), Unit)
        g.edge("a", "d")
        assertEquals(setOf("a", "b", "c"), link.to)
        assertEquals(listOf("a", "b", "c"), g.neighbors("src"))
        assertEquals(listOf("src", "a", "d"), g.path("src", "d"))
        assertEquals(link, g.edgeBetween("src", "b")!!.hyperedge)
        assertNull(g.edgeBetween("a", "d")!!.hyperedge)

        g.removeEdge("src", "b")
        assertEquals(setOf("a", "c"), link.to)
        g.remove("a")
        val copy = g.copy()
        assertEquals(listOf(setOf("c")), copy.hyperedges.map { it.to })
        g.remove("c")
        assertTrue(g.hyperedges.isEmpty())
    }

    @Test
    fun hyperedgesCanJoinManyToMany() {
        val g = simpleGraph<String>(directed = true)
        val funnel = g.hyperedge(listOf("a", "b", "c"), "end", Unit)
        assertEquals(setOf("a", "b", "c"), funnel.from)
        assertEquals(listOf("a", "end"), g.path("a", "end"))
        g.removeEdge("b", "end") // one target: the source leaves, the link stays
        assertEquals(setOf("a", "c"), funnel.from)

        val mesh = g.hyperedge(listOf("p", "q"), listOf("x", "y"), Unit)
        assertEquals(4, mesh.from.size * mesh.to.size)
        assertEquals(listOf(setOf("x", "y")), g.reversed().hyperedges.filter { "p" in it.to }.map { it.from })
        g.remove("q") // a node leaves without breaking the link
        assertEquals(setOf("p"), mesh.from)
        g.hyperedge(listOf("r", "s"), listOf("u", "v"), Unit).also { link ->
            g.removeEdge("r", "u") // many on both sides: the link breaks into ordinary edges
            assertFalse(link in g.hyperedges)
            assertNull(g.edgeBetween("r", "v")!!.hyperedge)
            assertNull(g.edgeBetween("r", "u"))
        }
    }

    @Test
    fun anUndirectedLinkMayShareANodeBetweenItsSides() {
        val g = simpleGraph<String>()
        val link = g.hyperedge(listOf("a", "b"), listOf("b", "c"), Unit)
        assertTrue(link in g.hyperedges)
        assertEquals(link, g.edgeBetween("a", "b")!!.hyperedge)
        assertEquals(link, g.edgeBetween("b", "c")!!.hyperedge)
    }

    @Test
    fun aLookChangesOnlyWhatItSets() {
        val g = Graph<String, Int, Int>(newNode = { 0 })
        g.edge("a", "b", 5)
        g.edge("b", "c", 1)
        val json =
            g.graphJson(
                "look",
                highlight = listOf("c"),
                edge = { if (it.data > 2) color = "red" },
            ) {
                if (it.key == "a") {
                    color = "orange"
                    shape = Shape.Diamond
                    size = 2.0
                    note = "start"
                }
            }
        assertTrue(""""key":"a","label":"a","kind":"node","data":"0","color":"orange","shape":"diamond","size":2.0,"note":"start"}""" in json)
        assertTrue(""""key":"b","label":"b","kind":"node","data":"0"}""" in json)
        assertTrue(""""label":"5","color":"red"}""" in json)
        assertTrue(""""label":"1"}""" in json)
        assertTrue(""""highlight":[2]""" in json)
    }

    @Test
    fun copiesAreSeparate() {
        val g = "a-b".toGraph()
        g.group("pair", listOf("a", "b"))
        val copy = g.copy()
        copy.edge("b", "c")
        assertFalse("c" in g)
        assertEquals(setOf("a", "b"), copy.groups["pair"])
        assertEquals(listOf("b"), g.reversed().neighbors("a"))
    }
}
