package aoc

/**
 * A grid without edges: a value can go on any point, negative coordinates included, and a point
 * with nothing on it is a hole. It grows as values are placed, and [bounds] says how far it reaches.
 * Indexing, `in`, finding and neighbours come from [Grid].
 *
 * It keeps a second index from each value to the points holding it, so finding a value is as quick
 * as reading a point, both ways round:
 *
 * ```
 * val grid = SparseGrid<Int>()
 * grid[-3, 7] = 42
 * grid[0, 0]       // null: a hole
 * 42 in grid       // true, without a scan
 * grid.find(42)    // Point(-3, 7), without a scan
 * ```
 */
class SparseGrid<T>(
    values: Map<Point, T> = emptyMap(),
) : Grid<T> {
    private val cells = HashMap<Point, T>()

    /** Each value to the points holding it; kept in step with [cells] by [set] and [remove]. */
    private val where = HashMap<T, MutableSet<Point>>()

    init {
        for ((point, value) in values) this[point] = value
    }

    /** How many points hold a value. */
    val size get() = cells.size

    fun isEmpty() = cells.isEmpty()

    override operator fun contains(point: Point) = point in cells

    /** The value on [point], or null for a hole. */
    override operator fun get(point: Point): T? = cells[point]

    override operator fun set(
        point: Point,
        value: T,
    ) {
        remove(point)
        cells[point] = value
        where.getOrPut(value) { LinkedHashSet() } += point
    }

    override operator fun contains(value: T) = value in where

    /** Every distinct value in the grid, each once, straight from the back index; a live view, so copy it before changing the grid while looping. */
    override val values: Set<T> get() = where.keys

    /** The point holding [value]; when several do, the one that got it first. Fails when none does. */
    override fun find(value: T): Point = findOrNull(value) ?: throw NoSuchElementException("$value is not in the grid")

    /** The point holding [value]; when several do, the one that got it first. Null when none does. */
    override fun findOrNull(value: T): Point? = where[value]?.first()

    /** Every point holding [value], in the order they got it. */
    override fun findAll(value: T): List<Point> = where[value]?.toList().orEmpty()

    /** Makes [point] a hole again; returns what was there. */
    fun remove(point: Point): T? {
        if (point !in cells) return null
        // The point was checked above, so this is its value, even when T itself allows null.
        @Suppress("UNCHECKED_CAST")
        val value = cells.remove(point) as T
        val points = where.getValue(value)
        points -= point
        if (points.isEmpty()) where -= value
        return value
    }

    /** The points that hold a value, in no particular order. */
    override val points: Sequence<Point> get() = cells.keys.asSequence()

    /** Each point with its value, in no particular order. */
    override val entries: Sequence<Pair<Point, T>> get() = cells.entries.asSequence().map { it.key to it.value }

    fun <R> map(transform: (Point, T) -> R) = SparseGrid(cells.mapValues { (point, value) -> transform(point, value) })

    fun copy() = SparseGrid(cells)

    override fun toString() = render()
}
