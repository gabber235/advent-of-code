package aoc

import com.sun.net.httpserver.HttpExchange
import com.sun.net.httpserver.HttpServer
import java.net.InetAddress
import java.net.InetSocketAddress
import java.util.concurrent.Executors
import kotlin.concurrent.thread

/**
 * Shows this grid in the browser and pauses until you continue. Each value is a spot that stays
 * visible at any zoom, with its value written beside it wherever there is room; hovering shows its
 * point. Scroll or pinch to zoom, drag to move, `f` to fit. The panel finds values (text,
 * `/regex/` or `x,y`), shows a clicked spot's nearest neighbours, groups spots into clusters by
 * how close they are, and, when values repeat, lets you hide one (such as the `.` of a map).
 *
 * The program waits until you press Continue (or Enter) in the page, or close the tab. A later
 * `show` updates the same tab in place and keeps the zoom, so calling it in a loop steps through
 * the grid, and the page keeps earlier steps to look back at; Run to end stops pausing for the rest
 * of the run. After a closed tab the next `show` opens a new one.
 *
 * ```
 * grid.show()                                         // pauses on the grid
 * grid.show("visited") { if (it) "#" else "." }       // [label]: what each value shows as
 * repeat(10) { step(grid); grid.show("step $it") }    // steps through, one pause each
 * ```
 *
 * Spots are coloured by value: numbers on a scale from lowest to highest; values that repeat one
 * colour each, kept from step to step, with a value covering most of the grid drawn quietly as
 * background; unique values all alike, so finds and the selection stand out.
 * A debugging aid: it waits for the browser, so take it out before the day is tested or committed.
 */
fun <T> BaseGrid<T>.show(
    name: String = "grid",
    label: (T) -> String = { it.toString() },
) {
    if (GridPage.skipping) return
    val labels = LinkedHashMap<String, Int>()
    val xs = StringBuilder()
    val ys = StringBuilder()
    val vs = StringBuilder()
    for ((point, value) in entries) {
        if (xs.isNotEmpty()) {
            xs.append(',')
            ys.append(',')
            vs.append(',')
        }
        xs.append(point.x)
        ys.append(point.y)
        vs.append(labels.getOrPut(label(value)) { labels.size })
    }
    GridPage.pause(name, """{"type":"grid","name":${json(name)},"labels":[${labels.keys.joinToString(",", transform = ::json)}],"x":[$xs],"y":[$ys],"v":[$vs]}""")
}

/**
 * Shows this graph in the same tab and pauses, like a grid's [show]: nodes coloured and shaped by
 * kind, edge data on the edges, each hyperedge as one link through a junction dot, the
 * graph's [Graph.groups] in the panel. Hover a node for its data,
 * click it to light up its neighbours, shift-click a second node for the shortest path between
 * them. Nodes and edges new since the last graph step are marked.
 *
 * [node] decides how each node looks: it starts from the defaults (named by its key, coloured and
 * shaped by kind) and changes what it likes, see [NodeLook]. [edge] and [link] do the same for
 * edges and hyperedges, see [EdgeLook]. [highlight] is a shortcut that rings the nodes it holds.
 *
 * The layout is layered top to bottom for a directed graph, a spring layout otherwise, and the real
 * positions when the keys are [Point]s; the panel switches between them.
 *
 * ```
 * graph.show()
 * graph.show("after step $i", highlight = visited)
 * graph.show { if (it.key in seen) color = "orange"; label = "${it.key} ${it.data}" }
 * graph.show(edge = { if (it.data > 10) { width = 3.0; color = "red" } }) { size = it.data.rate / 5.0 }
 * ```
 */
fun <K, N, E> Graph<K, N, E>.show(
    name: String = "graph",
    highlight: Collection<K> = emptyList(),
    edge: EdgeLook.(Graph.Edge<K, E>) -> Unit = {},
    link: EdgeLook.(Graph.Hyperedge<K, E>) -> Unit = {},
    node: NodeLook.(Graph.Node<K, N>) -> Unit = {},
) {
    if (GridPage.skipping) return
    GridPage.pause(name, graphJson(name, highlight, edge, link, node))
}

/** The shapes a node can be drawn as. */
enum class Shape(internal val drawn: String) {
    Circle("ellipse"),
    Square("rectangle"),
    RoundSquare("round-rectangle"),
    Diamond("diamond"),
    Triangle("triangle"),
    Pentagon("pentagon"),
    Hexagon("hexagon"),
    Octagon("octagon"),
    Star("star"),
    Tag("tag"),
}

/**
 * How one node is drawn by [show]. Every field starts at its default, so set only what should
 * differ. Colours are any CSS colour: `"red"`, `"#e8a33d"`, `"hsl(200 70% 60%)"`.
 */
class NodeLook internal constructor(
    /** The name on the page; the key by default. */
    var label: String,
) {
    /** The fill; null colours it by kind. */
    var color: String? = null

    /** The shape; null shapes it by kind. */
    var shape: Shape? = null

    /** How big, as a multiple of the normal size. */
    var size: Double = 1.0

    /** Rings the node, like [show]'s highlight. */
    var highlight: Boolean = false

    /** An extra line shown on hover and in the panel, such as a state or a count. */
    var note: String? = null
}

/** How one edge (or hyperedge) is drawn by [show]; see [NodeLook] for colours. */
class EdgeLook internal constructor(
    /** The text on the edge; its data by default, nothing for Unit. */
    var label: String,
) {
    /** The line's colour; null for the quiet default. */
    var color: String? = null

    /** How thick, as a multiple of the normal width. */
    var width: Double = 1.0

    /** Draws the line in the highlight colour, thick. */
    var highlight: Boolean = false

    /** Draws the line dashed. */
    var dashed: Boolean = false
}

/** What [show] sends to the page for this graph: nodes by index, then edges, hyperedges and groups. */
internal fun <K, N, E> Graph<K, N, E>.graphJson(
    name: String,
    highlight: Collection<K> = emptyList(),
    edge: EdgeLook.(Graph.Edge<K, E>) -> Unit = {},
    link: EdgeLook.(Graph.Hyperedge<K, E>) -> Unit = {},
    node: NodeLook.(Graph.Node<K, N>) -> Unit = {},
): String {
    val index = HashMap<K, Int>()
    val ringed = highlight.toSet()
    val lit = mutableListOf<Int>()
    val nodes =
        nodes.mapIndexed { i, n ->
            index[n.key] = i
            val look = NodeLook(n.key.toString()).apply { this.highlight = n.key in ringed }.apply { node(n) }
            if (look.highlight) lit += i
            val at = (n.key as? Point)?.let { ""","x":${it.x},"y":${it.y}""" }.orEmpty()
            """{"key":${json(n.key.toString())},"label":${json(look.label)},"kind":${json(n.kind)},"data":${json(text(n.data))}$at""" +
                look.color?.let { ""","color":${json(it)}""" }.orEmpty() +
                look.shape?.let { ""","shape":${json(it.drawn)}""" }.orEmpty() +
                (if (look.size != 1.0) ""","size":${look.size}""" else "") +
                look.note?.let { ""","note":${json(it)}""" }.orEmpty() + "}"
        }
    val edges =
        edges.filter { it.hyperedge == null }.map {
            """{"s":${index.getValue(it.from)},"t":${index.getValue(it.to)}${lookJson(EdgeLook(text(it.data)).apply { edge(it) })}}"""
        }
    val hyper =
        hyperedges.map { h ->
            val ends = { keys: Set<K> -> keys.joinToString(",") { index.getValue(it).toString() } }
            """{"s":[${ends(h.from)}],"t":[${ends(h.to)}]${lookJson(EdgeLook(text(h.data)).apply { link(h) })}}"""
        }
    val groups = groups.map { (group, members) -> """{"name":${json(group)},"nodes":[${members.mapNotNull { index[it] }.joinToString(",")}]}""" }
    return """{"type":"graph","name":${json(name)},"directed":$directed,"nodes":[${nodes.joinToString(",")}],"edges":[${edges.joinToString(",")}],"hyper":[${hyper.joinToString(",")}],""" +
        """"groups":[${groups.joinToString(",")}],"highlight":[${lit.joinToString(",")}]}"""
}

/** An edge's look as JSON fields, leaving out what is still the default. */
private fun lookJson(look: EdgeLook) =
    ""","label":${json(look.label)}""" +
        look.color?.let { ""","color":${json(it)}""" }.orEmpty() +
        (if (look.width != 1.0) ""","width":${look.width}""" else "") +
        (if (look.highlight) ""","lit":true""" else "") +
        (if (look.dashed) ""","dashed":true""" else "")

/** What a node's or an edge's data shows as: nothing for Unit. */
private fun text(data: Any?) = if (data == Unit) "" else data.toString()

/**
 * The local server behind [show]. The page asks for each new grid by long polling `/grid`, so one
 * tab follows every step; `/continue`, `/end` and `/closed` come back from its buttons and from
 * closing it. Every field is guarded by [lock].
 */
private object GridPage {
    private val lock = Object()
    private var server: HttpServer? = null

    /** The grid being shown, and how many have been shown so far (the page's step). */
    private var grid = "null"
    private var step = 0

    /** The last step the page let go of. */
    private var continued = 0

    /**
     * The open tab: each page load has its own id, so a closed tab's poll that is still running
     * cannot pass for a live page. [polls] counts this page's open long polls.
     */
    private var page: String? = null
    private val closed = HashSet<String>()
    private var lastSeen = 0L
    private var polls = 0

    /** When a tab was last opened, so a page that never loads does not stall the run for ever. */
    private var openedAt = 0L

    @Volatile var skipping = false
        private set

    /** Shows [data], opening a tab when none is open, and waits until the page lets it go. */
    fun pause(
        name: String,
        data: String,
    ) {
        synchronized(lock) {
            step++
            grid = data
            lock.notifyAll()
            val url = start()
            if (!alive()) {
                ProcessBuilder("open", url).start()
                openedAt = System.currentTimeMillis()
            }
            println("Showing $name (step $step) at $url; continue in the page")
            while (continued < step && !skipping) {
                lock.wait(250)
                if (!alive() && System.currentTimeMillis() - openedAt > LOAD_WAIT) break
            }
        }
    }

    /** Whether a page is open: it has a poll waiting, or asked very recently. */
    private fun alive() = page != null && (polls > 0 || System.currentTimeMillis() - lastSeen < 3_000)

    private fun start(): String {
        val running = server ?: HttpServer.create(InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0).also {
            it.createContext("/") { exchange -> handle(exchange) }
            // Daemon threads, so a waiting poll never keeps the program alive once the solution is done.
            it.executor = Executors.newCachedThreadPool { task -> Thread(task, "grid-page").apply { isDaemon = true } }
            // The server's own listening thread copies the daemon flag of the thread that starts it.
            thread(isDaemon = true) { it.start() }.join()
            server = it
        }
        return "http://127.0.0.1:${running.address.port}/"
    }

    private fun handle(exchange: HttpExchange) {
        exchange.use {
            val query = exchange.requestURI.query.orEmpty().split('&').associate { it.substringBefore('=') to it.substringAfter('=') }
            when (exchange.requestURI.path) {
                "/" -> reply(exchange, 200, "text/html", html)
                "/grid" -> reply(exchange, 200, "application/json", poll(query["page"].orEmpty(), query["after"]?.toIntOrNull() ?: 0))
                "/continue" -> release(exchange) { continued = maxOf(continued, query["step"]?.toIntOrNull() ?: 0) }
                "/end" -> release(exchange) { skipping = true }
                // Closing the tab lets the current step go; a later show opens a new tab.
                "/closed" -> release(exchange) {
                    val id = query["page"].orEmpty()
                    closed += id
                    if (page == id) {
                        page = null
                        continued = step
                    }
                }
                else -> reply(exchange, 404, "text/plain", "")
            }
        }
    }

    /** Waits up to a few seconds for a step after [after], then answers [id]'s page with the newest one. */
    private fun poll(
        id: String,
        after: Int,
    ): String =
        synchronized(lock) {
            if (id in closed) return """{"closed":true}"""
            if (page != id) {
                page = id
                polls = 0
            }
            polls++
            try {
                val until = System.currentTimeMillis() + POLL_WAIT
                while (step <= after && page == id && System.currentTimeMillis() < until) lock.wait(until - System.currentTimeMillis())
                lastSeen = System.currentTimeMillis()
                """{"step":$step,"paused":${continued < step && !skipping},"grid":$grid}"""
            } finally {
                if (page == id) polls--
            }
        }

    private fun release(
        exchange: HttpExchange,
        change: () -> Unit,
    ) {
        synchronized(lock) {
            change()
            lock.notifyAll()
        }
        reply(exchange, 204, "text/plain", "")
    }

    private fun reply(
        exchange: HttpExchange,
        status: Int,
        type: String,
        body: String,
    ) {
        val bytes = body.toByteArray()
        exchange.responseHeaders["Content-Type"] = "$type; charset=utf-8"
        exchange.responseHeaders["Cache-Control"] = "no-store"
        exchange.sendResponseHeaders(status, if (bytes.isEmpty()) -1 else bytes.size.toLong())
        if (bytes.isNotEmpty()) exchange.responseBody.write(bytes)
    }

    private val html by lazy { GridPage::class.java.getResource("/aoc/show.html")!!.readText() }

    private const val POLL_WAIT = 8_000L
    private const val LOAD_WAIT = 20_000L
}

/** [text] as a JSON string. */
private fun json(text: String) =
    buildString {
        append('"')
        for (c in text) {
            when {
                c == '"' -> append("\\\"")
                c == '\\' -> append("\\\\")
                c < ' ' -> append("\\u%04x".format(c.code))
                else -> append(c)
            }
        }
        append('"')
    }
