package aoc

import org.jgrapht.alg.StoerWagnerMinimumCut
import org.jgrapht.alg.clique.BronKerboschCliqueFinder
import org.jgrapht.alg.connectivity.KosarajuStrongConnectivityInspector
import org.jgrapht.graph.DefaultDirectedWeightedGraph
import org.jgrapht.graph.DefaultUndirectedWeightedGraph
import java.util.PriorityQueue

/**
 * A graph of nodes found by a key [K] (a name such as `"AA"`, or a [Point]), each holding data [N]
 * and a kind, joined by edges holding data [E] (a weight, a label, any class). [directed] is set
 * once for the whole graph; an undirected edge can be walked both ways. Two nodes have at most one
 * edge between them (per direction): adding it again replaces its data.
 *
 * ```
 * val g = Graph<String, Valve, Int>()
 * g.node("AA", Valve(rate = 0))              // kind "Valve", from the data's class
 * g.node("BB", Valve(rate = 13), kind = "open")
 * g.edge("AA", "BB", 3)
 * g["AA"].data              // Valve(rate = 0)
 * g.neighbors("AA")         // [BB]
 * g.path("AA", "BB") { it.data.toLong() }   // [AA, BB]
 * g.show()                  // see it in the browser, like a grid
 * ```
 *
 * [hyperedge] links several nodes to several others at once: one step from any of them to any
 * other, drawn as one link through a junction.
 *
 * [newNode] makes the data for a node that [edge] names before it exists; without it, such an
 * edge fails. [simpleGraph] and [String.toGraph] make graphs whose nodes and edges carry nothing.
 * Changing the graph is in place; [copy] keeps a snapshot.
 */
class Graph<K, N, E>(
    val directed: Boolean = false,
    private val newNode: ((K) -> N)? = null,
) {
    /** A node: its [key], its [data], and its [kind], which `show` colours and shapes it by. */
    class Node<K, N>(val key: K, var data: N, var kind: String) {
        override fun toString() = "$key: $data"
    }

    /** An edge from [from] to [to] (either way round when the graph is undirected). */
    class Edge<K, E>(val from: K, val to: K, var data: E) {
        /** The hyperedge this edge is one branch of, or null for an ordinary edge. */
        var hyperedge: Hyperedge<K, E>? = null
            internal set

        /** The end that is not [key]. */
        fun other(key: K): K = if (key == from) to else from

        override fun toString() = "$from-$to: $data"
    }

    /**
     * One link from every node in [from] to every node in [to], made by [hyperedge]. Underneath it
     * is an ordinary edge for each pair, so every search treats it as one step; the page draws
     * those edges as one link through a junction.
     */
    class Hyperedge<K, E>(val data: E) {
        internal val sources = LinkedHashSet<K>()
        internal val targets = LinkedHashSet<K>()
        internal val parts = LinkedHashSet<Edge<K, E>>()

        val from: Set<K> get() = sources
        val to: Set<K> get() = targets

        override fun toString() = "$sources-$targets: $data"
    }

    private val nodeMap = LinkedHashMap<K, Node<K, N>>()
    private val hyperSet = LinkedHashSet<Hyperedge<K, E>>()

    /** Each node to its neighbours and the edge to each; for an undirected graph both ends list the edge. */
    private val out = HashMap<K, LinkedHashMap<K, Edge<K, E>>>()

    /** For a directed graph, each node to the nodes with an edge into it. */
    private val into = HashMap<K, LinkedHashMap<K, Edge<K, E>>>()
    private val edgeSet = LinkedHashSet<Edge<K, E>>()

    /** Named groups of nodes, shown on the page; add with [group]. */
    val groups = LinkedHashMap<String, MutableSet<K>>()

    val size get() = nodeMap.size
    val edgeCount get() = edgeSet.size
    val nodes: Collection<Node<K, N>> get() = nodeMap.values
    val keys: Set<K> get() = nodeMap.keys
    val edges: Collection<Edge<K, E>> get() = edgeSet
    val hyperedges: Collection<Hyperedge<K, E>> get() = hyperSet

    /** Adds the node [key], or gives an existing one new [data] and [kind]. */
    fun node(
        key: K,
        data: N,
        kind: String = kindOf(data),
    ): Node<K, N> {
        nodeMap[key]?.let {
            it.data = data
            it.kind = kind
            return it
        }
        out[key] = LinkedHashMap()
        if (directed) into[key] = LinkedHashMap()
        return Node(key, data, kind).also { nodeMap[key] = it }
    }

    private fun ensure(key: K) {
        if (key in nodeMap) return
        val make = newNode ?: throw NoSuchElementException("$key is not in the graph: add it with node() first, or give the graph a newNode")
        node(key, make(key))
    }

    /** Adds the edge from [from] to [to], or replaces its data. Missing nodes come from [newNode]. */
    fun edge(
        from: K,
        to: K,
        data: E,
    ): Edge<K, E> {
        ensure(from)
        ensure(to)
        removeEdge(from, to)
        val edge = Edge(from, to, data)
        out.getValue(from)[to] = edge
        if (directed) into.getValue(to)[from] = edge else out.getValue(to)[from] = edge
        edgeSet += edge
        return edge
    }

    /**
     * Links every node in [from] to every node in [to] at once, all with [data]: an ordinary edge
     * for each pair (so a path through it is one step and weighs what its data says), bundled as
     * one [Hyperedge]. An edge already between such a pair is replaced. Many sources and many
     * targets make sources times targets edges underneath.
     *
     * Removing one of those edges keeps the link true to what is left: with one source, its
     * target leaves the link; with one target, its source leaves; otherwise the link breaks into
     * ordinary edges. Removing a node takes it out of the link.
     *
     * ```
     * g.hyperedge(listOf("a", "b"), listOf("x", "y", "z"), Unit)
     * ```
     */
    fun hyperedge(
        from: Iterable<K>,
        to: Iterable<K>,
        data: E,
    ): Hyperedge<K, E> {
        val link = Hyperedge<K, E>(data)
        link.sources += from
        link.targets += to
        for (source in link.sources) {
            for (target in link.targets) {
                // Undirected, a node on both sides would replace this link's own edge the other way round.
                if (edgeBetween(source, target)?.hyperedge === link) continue
                val edge = edge(source, target, data)
                edge.hyperedge = link
                link.parts += edge
            }
        }
        if (link.parts.isNotEmpty()) hyperSet += link
        return link
    }

    /** Links [from] to every node in [to] at once; see the general [hyperedge]. */
    fun hyperedge(
        from: K,
        to: Iterable<K>,
        data: E,
    ) = hyperedge(listOf(from), to, data)

    /** Links every node in [from] to [to] at once; see the general [hyperedge]. */
    fun hyperedge(
        from: Iterable<K>,
        to: K,
        data: E,
    ) = hyperedge(from, listOf(to), data)

    /** Takes [key] out of [link] without breaking it, before the node goes. */
    private fun leave(
        link: Hyperedge<K, E>,
        key: K,
    ) {
        link.sources -= key
        link.targets -= key
        val gone = link.parts.filter { it.from == key || it.to == key }
        for (edge in gone) edge.hyperedge = null
        link.parts -= gone.toSet()
        if (link.sources.isEmpty() || link.targets.isEmpty()) dissolve(link)
    }

    /** Turns what is left of [link] into ordinary edges. */
    private fun dissolve(link: Hyperedge<K, E>) {
        for (edge in link.parts) edge.hyperedge = null
        link.parts.clear()
        hyperSet -= link
    }

    operator fun get(key: K): Node<K, N> = nodeMap[key] ?: throw NoSuchElementException("$key is not in the graph")

    fun getOrNull(key: K): Node<K, N>? = nodeMap[key]

    operator fun contains(key: K) = key in nodeMap

    /** The edge from [from] to [to] (either way round when undirected), or null. */
    fun edgeBetween(
        from: K,
        to: K,
    ): Edge<K, E>? = out[from]?.get(to)

    /** The nodes one edge away from [key]: outgoing ones when directed. */
    fun neighbors(key: K): List<K> = links(key).keys.toList()

    /** The nodes with an edge into [key]; the same as [neighbors] when undirected. */
    fun incoming(key: K): List<K> = linksIn(key).keys.toList()

    /** The edges leaving [key] (all of its edges when undirected). */
    fun edges(key: K): List<Edge<K, E>> = links(key).values.toList()

    /** The edges coming into [key]; the same as [edges] when undirected. */
    fun incomingEdges(key: K): List<Edge<K, E>> = linksIn(key).values.toList()

    /** How many neighbours [key] has (outgoing ones when directed). */
    fun degree(key: K) = links(key).size

    private fun links(key: K) = out[key] ?: throw NoSuchElementException("$key is not in the graph")

    private fun linksIn(key: K) = if (directed) into[key] ?: throw NoSuchElementException("$key is not in the graph") else links(key)

    /** Removes the edge from [from] to [to]; returns it, or null when there was none. */
    fun removeEdge(
        from: K,
        to: K,
    ): Edge<K, E>? {
        val edge = out[from]?.remove(to) ?: return null
        if (directed) into[to]?.remove(from) else out[to]?.remove(from)
        edgeSet -= edge
        edge.hyperedge?.let { link ->
            edge.hyperedge = null
            link.parts -= edge
            when {
                link.sources.size == 1 -> leave(link, edge.to)
                link.targets.size == 1 -> leave(link, edge.from)
                else -> dissolve(link)
            }
        }
        return edge
    }

    /** Removes the node [key] with its edges; returns it, or null when there was none. */
    fun remove(key: K): Node<K, N>? {
        val node = nodeMap[key] ?: return null
        for (link in hyperSet.filter { key in it.sources || key in it.targets }) leave(link, key)
        for (edge in edges(key)) removeEdge(edge.from, edge.to)
        if (directed) for (edge in incomingEdges(key)) removeEdge(edge.from, edge.to)
        nodeMap -= key
        out -= key
        into -= key
        for (group in groups.values) group -= key
        return node
    }

    /** Adds [keys] to the group [name], for the page to show together. */
    fun group(
        name: String,
        keys: Iterable<K>,
    ) {
        groups.getOrPut(name) { LinkedHashSet() } += keys
    }

    /** A separate graph with the same nodes, edges, hyperedges and groups; data objects themselves are shared. */
    fun copy(): Graph<K, N, E> = filter { true }

    /** The nodes for which [keep] is true, with the edges and groups between them. */
    fun filter(keep: (Node<K, N>) -> Boolean): Graph<K, N, E> {
        val result = Graph<K, N, E>(directed, newNode)
        for (node in nodes) if (keep(node)) result.node(node.key, node.data, node.kind)
        for (edge in edges) if (edge.hyperedge == null && edge.from in result && edge.to in result) result.edge(edge.from, edge.to, edge.data)
        for (link in hyperedges) {
            val from = link.from.filter { it in result }
            val to = link.to.filter { it in result }
            if (from.isNotEmpty() && to.isNotEmpty()) result.hyperedge(from, to, link.data)
        }
        for ((name, members) in groups) result.groups[name] = members.filterTo(LinkedHashSet()) { it in result }
        return result
    }

    /** The same graph with every edge turned around; a hyperedge's sources and targets swap. */
    fun reversed(): Graph<K, N, E> {
        val result = Graph<K, N, E>(directed, newNode)
        for (node in nodes) result.node(node.key, node.data, node.kind)
        for (edge in edges) if (edge.hyperedge == null) result.edge(edge.to, edge.from, edge.data)
        for (link in hyperedges) result.hyperedge(link.to, link.from, link.data)
        for ((name, members) in groups) result.groups[name] = LinkedHashSet(members)
        return result
    }

    // ---------- Paths ----------

    /** Dijkstra from [from], walking edges the way the graph allows; distances and each node's previous node. */
    private fun search(
        from: K,
        to: K?,
        weight: (Edge<K, E>) -> Long,
    ): Pair<Map<K, Long>, Map<K, K>> {
        get(from)
        val best = hashMapOf(from to 0L)
        val previous = HashMap<K, K>()
        val settled = HashMap<K, Long>()
        val queue = PriorityQueue<Pair<K, Long>>(compareBy { it.second }).apply { add(from to 0L) }
        while (queue.isNotEmpty()) {
            val (current, cost) = queue.poll()
            if (current in settled) continue
            settled[current] = cost
            if (current == to) break
            for ((next, edge) in out.getValue(current)) {
                val step = weight(edge)
                require(step >= 0) { "Edge $edge has a negative weight $step" }
                val nextCost = cost + step
                if (next !in settled && nextCost < (best[next] ?: Long.MAX_VALUE)) {
                    best[next] = nextCost
                    previous[next] = current
                    queue += next to nextCost
                }
            }
        }
        return settled to previous
    }

    /** The lowest total [weight] from [from] to every node it can reach; each edge counts 1 by default. */
    fun distances(
        from: K,
        weight: (Edge<K, E>) -> Long = { 1 },
    ): Map<K, Long> = search(from, null, weight).first

    /** The lowest total [weight] from [from] to [to], or null when [to] cannot be reached. */
    fun distance(
        from: K,
        to: K,
        weight: (Edge<K, E>) -> Long = { 1 },
    ): Long? = search(from, to, weight).first[to]

    /** A cheapest route from [from] to [to], both ends included, or null when there is none. */
    fun path(
        from: K,
        to: K,
        weight: (Edge<K, E>) -> Long = { 1 },
    ): List<K>? {
        val (settled, previous) = search(from, to, weight)
        if (to !in settled) return null
        return generateSequence(to) { if (it == from) null else previous.getValue(it) }.toList().reversed()
    }

    /**
     * Every node [from] can reach in at most [depth] edges (no limit when null), mapped to how many
     * edges away it is, nearest first; [from] itself is 0. Follows edge direction when directed, and
     * counts a hyperedge as one edge to each target.
     */
    fun reachable(
        from: K,
        depth: Int? = null,
    ): Map<K, Int> {
        get(from)
        val seen = linkedMapOf(from to 0)
        val queue = ArrayDeque(listOf(from))
        while (queue.isNotEmpty()) {
            val current = queue.removeFirst()
            val steps = seen.getValue(current)
            if (depth != null && steps >= depth) continue
            for (next in out.getValue(current).keys) {
                if (next !in seen) {
                    seen[next] = steps + 1
                    queue += next
                }
            }
        }
        return seen
    }

    /** The distance between every pair of nodes that can reach each other: one search per node. */
    fun allDistances(weight: (Edge<K, E>) -> Long = { 1 }): Map<K, Map<K, Long>> = keys.associateWith { distances(it, weight) }

    // ---------- Structure ----------

    /** The connected parts, largest first; edge direction is ignored. */
    fun components(): List<Set<K>> {
        val seen = HashSet<K>()
        val parts = mutableListOf<Set<K>>()
        for (start in keys) {
            if (start in seen) continue
            val part = LinkedHashSet<K>()
            val queue = ArrayDeque(listOf(start))
            seen += start
            while (queue.isNotEmpty()) {
                val current = queue.removeFirst()
                part += current
                val around = if (directed) out.getValue(current).keys + into.getValue(current).keys else out.getValue(current).keys
                for (next in around) if (seen.add(next)) queue += next
            }
            parts += part
        }
        return parts.sortedByDescending { it.size }
    }

    /** Every node after all the nodes with an edge into it (dependency order); fails when there is a cycle. */
    fun topologicalOrder(): List<K> {
        check(directed) { "A dependency order needs a directed graph" }
        val waiting = keys.associateWithTo(HashMap()) { into.getValue(it).size }
        val ready = ArrayDeque(keys.filter { waiting.getValue(it) == 0 })
        val order = mutableListOf<K>()
        while (ready.isNotEmpty()) {
            val current = ready.removeFirst()
            order += current
            for (next in out.getValue(current).keys) if (waiting.merge(next, -1, Int::plus) == 0) ready += next
        }
        check(order.size == size) { "The graph has a cycle, so it has no dependency order: ${cycle()}" }
        return order
    }

    /** Some cycle as its nodes in order (the first not repeated at the end), or null when there is none. */
    fun cycle(): List<K>? = if (directed) directedCycle() else undirectedCycle()

    private fun directedCycle(): List<K>? {
        val state = HashMap<K, Int>() // 1: on the current path, 2: done
        val parent = HashMap<K, K>()
        for (start in keys) {
            if (start in state) continue
            val stack = ArrayDeque(listOf(start to out.getValue(start).keys.iterator()))
            state[start] = 1
            while (stack.isNotEmpty()) {
                val (current, next) = stack.last()
                if (!next.hasNext()) {
                    state[current] = 2
                    stack.removeLast()
                    continue
                }
                val child = next.next()
                when (state[child]) {
                    null -> {
                        state[child] = 1
                        parent[child] = current
                        stack += child to out.getValue(child).keys.iterator()
                    }
                    1 -> return generateSequence(current) { if (it == child) null else parent.getValue(it) }.toList().reversed()
                }
            }
        }
        return null
    }

    private fun undirectedCycle(): List<K>? {
        val root = HashMap<K, K>()
        fun find(key: K): K {
            var k = key
            while (root.getValue(k) != k) k = root.getValue(k)
            return k
        }
        for (key in keys) root[key] = key
        for (edge in edges) {
            if (edge.from == edge.to) return listOf(edge.from)
            val a = find(edge.from)
            val b = find(edge.to)
            // The first edge inside one part closes a cycle: the route between its ends, then the edge back.
            if (a == b) return filter { true }.apply { removeEdge(edge.from, edge.to) }.path(edge.from, edge.to)
            root[a] = b
        }
        return null
    }

    /** The groups of nodes that can all reach each other along edges, largest first (directed graphs). */
    fun stronglyConnected(): List<Set<K>> {
        check(directed) { "Strongly connected parts need a directed graph; use components()" }
        return KosarajuStrongConnectivityInspector(toJGraphT()).stronglyConnectedSets().sortedByDescending { it.size }
    }

    /** Every maximal clique (nodes all joined to each other), largest first; edge direction is ignored. */
    fun cliques(): List<Set<K>> = BronKerboschCliqueFinder(toJGraphT(undirected = true)).toList().sortedByDescending { it.size }

    /**
     * The cheapest set of edges whose removal splits the graph in two, by total [weight]: returns
     * that total and the nodes on one side. Edge direction is ignored.
     */
    fun minCut(weight: (Edge<K, E>) -> Double = { 1.0 }): Pair<Double, Set<K>> {
        val cut = StoerWagnerMinimumCut(toJGraphT(undirected = true, weight = weight))
        return cut.minCutWeight() to cut.minCut()
    }

    /**
     * This graph as a JGraphT graph, for its other algorithms; the vertices are the keys and the
     * edges are this graph's [Edge]s, weighted by [weight].
     */
    fun toJGraphT(
        undirected: Boolean = !directed,
        weight: (Edge<K, E>) -> Double = { 1.0 },
    ): org.jgrapht.Graph<K, Edge<K, E>> {
        val graph: org.jgrapht.Graph<K, Edge<K, E>> =
            if (undirected) DefaultUndirectedWeightedGraph(null, null) else DefaultDirectedWeightedGraph(null, null)
        for (key in keys) graph.addVertex(key)
        for (edge in edges) {
            if (graph.containsEdge(edge.from, edge.to)) continue
            graph.addEdge(edge.from, edge.to, edge)
            graph.setEdgeWeight(edge, weight(edge))
        }
        return graph
    }

    // ---------- Shrinking ----------

    /**
     * Shrinks corridors: every node that is not kept and has exactly two neighbours goes, and its
     * two edges become one, with data from [join]. Undirected graphs only. A node whose two
     * neighbours already share an edge stays, so no route is lost, and so does one on a hyperedge.
     *
     * ```
     * val junctions = maze.toGraph { it != '#' }.apply { contract(keep = { it.key == start || it.key == end }) { a, b -> a + b } }
     * ```
     */
    fun contract(
        keep: (Node<K, N>) -> Boolean = { false },
        join: (E, E) -> E,
    ) {
        check(!directed) { "Shrinking corridors needs an undirected graph" }
        var changed = true
        while (changed) {
            changed = false
            for (node in nodes.toList()) {
                val links = out[node.key] ?: continue
                if (keep(node) || links.size != 2 || node.key in links || links.values.any { it.hyperedge != null }) continue
                val (a, b) = links.keys.toList()
                if (edgeBetween(a, b) != null) continue
                val joined = join(links.getValue(a).data, links.getValue(b).data)
                remove(node.key)
                edge(a, b, joined)
                changed = true
            }
        }
    }

    override fun toString() = "Graph(${if (directed) "directed, " else ""}$size nodes, $edgeCount edges)"
}

/** The kind a node gets when none is given: an enum's name, or the class of its data; plain values are just "node". */
fun kindOf(data: Any?): String =
    when (data) {
        null, is Unit, is String, is Number, is Char, is Boolean -> "node"
        is Enum<*> -> data.name
        else -> data::class.simpleName ?: "node"
    }

/** A graph whose nodes and edges carry nothing; an edge to a new key adds that node. */
fun <K> simpleGraph(directed: Boolean = false) = Graph<K, Unit, Unit>(directed) { }

/** Adds the node [key] to a graph whose nodes carry nothing. */
fun <K, E> Graph<K, Unit, E>.node(
    key: K,
    kind: String = "node",
) = node(key, Unit, kind)

/** Adds the edge from [from] to [to] in a graph whose edges carry nothing. */
fun <K, N> Graph<K, N, Unit>.edge(
    from: K,
    to: K,
) = edge(from, to, Unit)

/**
 * A graph from lines that each name a node and then the nodes it links to, in any of the usual
 * spellings: `a-b`, `a: b c`, `a -> b, c`, `a <-> b`. Names are runs of letters, digits and `_`.
 */
fun String.toGraph(directed: Boolean = false): Graph<String, Unit, Unit> {
    val graph = simpleGraph<String>(directed)
    for (line in lines()) {
        val names = Regex("\\w+").findAll(line).map { it.value }.toList()
        if (names.isEmpty()) continue
        graph.node(names.first())
        for (other in names.drop(1)) graph.edge(names.first(), other)
    }
    return graph
}

/**
 * A graph of this grid's cells for which [open] is true: each is a node holding its value, joined
 * to its open neighbours up, down, left and right by edges of weight 1.
 */
fun <T> BaseGrid<T>.toGraph(open: (T) -> Boolean): Graph<Point, T, Int> {
    val graph = Graph<Point, T, Int>()
    for ((point, value) in entries) if (open(value)) graph.node(point, value)
    for (point in graph.keys.toList()) for (next in point.neighbors4) if (next in graph) graph.edge(point, next, 1)
    return graph
}
