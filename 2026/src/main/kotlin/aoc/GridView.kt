package aoc

/**
 * A grid seen through a [Transform], without copying it: [transform] takes a point of [base] to
 * where this view shows it. Reading and writing a point of the view reads and writes the matching
 * point of [base], so changes show both ways. Turning the view gives a new view of the same grid.
 *
 * ```
 * val grid = SparseGrid<Char>()
 * grid[1, 0] = 'a'
 * val turned = grid.view().rotateClockwise()
 * turned[0, 1]             // 'a': (1, 0) turned clockwise on screen is (0, 1)
 * turned[5, 5] = 'b'       // writes grid at the point that shows at (5, 5)
 * turned.find('a')         // Point(0, 1), from the base grid's own lookup
 * ```
 */
class GridView<T>(
    val base: Grid<T>,
    val transform: Transform,
) : Grid<T> {
    private val back = transform.inverse

    override operator fun get(point: Point): T? = back(point).let { if (it in base) base[it] else null }

    override operator fun set(
        point: Point,
        value: T,
    ) {
        base[back(point)] = value
    }

    override operator fun contains(point: Point) = back(point) in base

    override val points: Sequence<Point> get() = base.points.map { transform(it) }

    override val entries: Sequence<Pair<Point, T>> get() = base.entries.map { (point, value) -> transform(point) to value }

    // Values do not move, so these ask the base grid, which may know without a scan (SparseGrid does).
    override operator fun contains(value: T) = base.contains(value)

    override val values: Set<T> get() = base.values

    override fun find(value: T): Point = transform(base.find(value))

    override fun findOrNull(value: T): Point? = base.findOrNull(value)?.let { transform(it) }

    override fun findAll(value: T): List<Point> = base.findAll(value).map { transform(it) }

    override fun count(predicate: (T) -> Boolean) = base.count(predicate)

    override val bounds: Pair<IntRange, IntRange>
        get() {
            val (xs, ys) = base.bounds
            if (xs.isEmpty() || ys.isEmpty()) return IntRange.EMPTY to IntRange.EMPTY
            val a = transform(Point(xs.first, ys.first))
            val b = transform(Point(xs.last, ys.last))
            return minOf(a.x, b.x)..maxOf(a.x, b.x) to minOf(a.y, b.y)..maxOf(a.y, b.y)
        }

    /** The same grid through [transform], then [next]. */
    fun then(next: Transform) = GridView(base, transform then next)

    fun rotateClockwise() = then(Transform().rotateClockwise())

    fun rotateCounterclockwise() = then(Transform().rotateCounterclockwise())

    fun rotateHalf() = then(Transform().rotateHalf())

    fun mirrorX() = then(Transform().mirrorX())

    fun mirrorY() = then(Transform().mirrorY())

    fun shift(delta: Point) = then(Transform().shift(delta))

    /** A view of this view: [transform] stacks on top of this one, still reading [base] directly. */
    override fun view(transform: Transform) = then(transform)

    override fun toString() = render()
}
