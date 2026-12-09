package aoc

import kotlin.math.abs

data class Point(
    val x: Int,
    val y: Int,
) {
    operator fun plus(other: Point) = Point(x + other.x, y + other.y)

    operator fun minus(other: Point) = Point(x - other.x, y - other.y)

    operator fun times(factor: Int) = Point(x * factor, y * factor)

    operator fun plus(direction: Direction) = this + direction.delta

    /** The point one step up on screen, where y grows downward: `(x, y - 1)`. */
    val up get() = this + Direction.Up

    /** The point one step down on screen: `(x, y + 1)`. */
    val down get() = this + Direction.Down

    /** The point one step left: `(x - 1, y)`. */
    val left get() = this + Direction.Left

    /** The point one step right: `(x + 1, y)`. */
    val right get() = this + Direction.Right

    fun manhattan(other: Point = ORIGIN) = abs(x - other.x) + abs(y - other.y)

    /** The four points that share an edge with this one. */
    val neighbors4 get() = Direction.entries.map { this + it }

    /** The eight points that share an edge or a corner with this one. */
    val neighbors8 get() = (-1..1).flatMap { dy -> (-1..1).map { dx -> Point(x + dx, y + dy) } }.filter { it != this }

    fun neighbors(directions: Set<Direction> = setOf(Direction.Up, Direction.Down, Direction.Left, Direction.Right)) =
        directions.map {
            this +
                it
        }

    override fun toString() = "($x, $y)"

    companion object {
        val ORIGIN = Point(0, 0)
    }
}

/** Screen directions: y grows downward, as rows do in the input. */
enum class Direction(
    val delta: Point,
) {
    Up(Point(0, -1)),
    Right(Point(1, 0)),
    Down(Point(0, 1)),
    Left(Point(-1, 0)),
    ;

    val right get() = entries[(ordinal + 1) % 4]
    val left get() = entries[(ordinal + 3) % 4]
    val opposite get() = entries[(ordinal + 2) % 4]

    companion object {
        /** Reads `^ > v <`, `U R D L`, and `N E S W`. */
        fun of(char: Char) =
            when (char) {
                '^', 'U', 'N' -> Up
                '>', 'R', 'E' -> Right
                'v', 'D', 'S' -> Down
                '<', 'L', 'W' -> Left
                else -> error("Not a direction: '$char'")
            }
    }
}

/**
 * What every grid can do, the rectangular [DenseGrid] and the edgeless [SparseGrid] alike: index by
 * point or by `x, y`, test whether a point or a value is in it, find values, and step to
 * neighbours. A grid type gives the five members at the top; the rest it gets for free.
 */
interface Grid<T> {
    /** The value on [point], or null when the grid has none there. */
    operator fun get(point: Point): T?

    operator fun set(
        point: Point,
        value: T,
    )

    /** Whether [point] holds a value. */
    operator fun contains(point: Point): Boolean

    /** Each point that holds a value, with that value. */
    val entries: Sequence<Pair<Point, T>>

    /** Each point that holds a value. */
    val points: Sequence<Point> get() = entries.map { it.first }

    /** `grid[x, y]`: the same as `grid[Point(x, y)]`. */
    operator fun get(
        x: Int,
        y: Int,
    ): T? = this[Point(x, y)]

    operator fun set(
        x: Int,
        y: Int,
        value: T,
    ) {
        this[Point(x, y)] = value
    }

    /** The value on [point], or null when the grid has none there; never fails, even outside a [DenseGrid]. */
    fun getOrNull(point: Point): T? = if (point in this) this[point] else null

    /** `grid[point, Direction.Up]`: the value one step from [point] in [direction], or null when there is none. */
    operator fun get(
        point: Point,
        direction: Direction,
    ): T? = getOrNull(point + direction)

    /** The value directly above [point] on screen, or null when there is none. */
    fun above(point: Point): T? = getOrNull(point.up)

    /** The value directly below [point], or null when there is none. */
    fun below(point: Point): T? = getOrNull(point.down)

    /** The value directly left of [point], or null when there is none. */
    fun leftOf(point: Point): T? = getOrNull(point.left)

    /** The value directly right of [point], or null when there is none. */
    fun rightOf(point: Point): T? = getOrNull(point.right)

    /**
     * `'#' in grid`: whether any point holds [value]. On a grid of points, `point in grid` cannot
     * tell this from the point test; call `contains` by name there.
     */
    operator fun contains(value: T): Boolean = entries.any { it.second == value }

    /** Every distinct value in the grid, each once. */
    val values: Set<T> get() = entries.map { it.second }.toSet()

    /** The first point holding [value]; fails when none does. */
    fun find(value: T): Point = entries.first { it.second == value }.first

    /** The first point holding [value], or null when none does. */
    fun findOrNull(value: T): Point? = entries.firstOrNull { it.second == value }?.first

    fun findAll(value: T): List<Point> = entries.filter { it.second == value }.map { it.first }.toList()

    fun count(predicate: (T) -> Boolean): Int = entries.count { predicate(it.second) }

    /** The neighbours of [point] that hold a value: inside the grid, not on a hole. */
    fun neighbors4(point: Point): List<Point> = point.neighbors4.filter { it in this }

    fun neighbors8(point: Point): List<Point> = point.neighbors8.filter { it in this }

    /** The smallest box around every value, as x and y ranges; both empty when the grid is. */
    val bounds: Pair<IntRange, IntRange>
        get() {
            val points = entries.map { it.first }.toList()
            if (points.isEmpty()) return IntRange.EMPTY to IntRange.EMPTY
            return points.minOf { it.x }..points.maxOf { it.x } to points.minOf { it.y }..points.maxOf { it.y }
        }

    /** Width of [bounds] in cells, or 0 when the grid is empty. */
    val width: Int get() = bounds.first.let { if (it.isEmpty()) 0 else it.last - it.first + 1 }

    /** Height of [bounds] in cells, or 0 when the grid is empty. */
    val height: Int get() = bounds.second.let { if (it.isEmpty()) 0 else it.last - it.first + 1 }

    /** Area of [bounds] in cells (`width * height`), or 0 when the grid is empty. */
    val area: Int
        get() =
            bounds.let { (xs, ys) ->
                if (xs.isEmpty() || ys.isEmpty()) 0 else (xs.last - xs.first + 1) * (ys.last - ys.first + 1)
            }

    /** Every point on row [y] across the grid's x range, left to right; works for rows outside the grid too. */
    fun row(y: Int): Sequence<Point> = bounds.first.asSequence().map { x -> Point(x, y) }

    /** Every point on column [x] across the grid's y range, top to bottom; works for columns outside the grid too. */
    fun column(x: Int): Sequence<Point> = bounds.second.asSequence().map { y -> Point(x, y) }

    /** Each row of [bounds] as points, from top to bottom. */
    val rows: Sequence<Sequence<Point>>
        get() =
            bounds.let { (xs, ys) ->
                if (xs.isEmpty() || ys.isEmpty()) emptySequence() else ys.asSequence().map { y -> xs.asSequence().map { x -> Point(x, y) } }
            }

    /** Each column of [bounds] as points, from left to right. */
    val columns: Sequence<Sequence<Point>>
        get() =
            bounds.let { (xs, ys) ->
                if (xs.isEmpty() || ys.isEmpty()) emptySequence() else xs.asSequence().map { x -> ys.asSequence().map { y -> Point(x, y) } }
            }

    /**
     * The points along one side of [bounds], shifted [offset] steps outward in [direction]:
     * `offset = 0` is the edge inside the grid, and `offset = 1` is the strip just outside it.
     */
    fun side(
        direction: Direction,
        offset: Int = 0,
    ): Sequence<Point> {
        val (xs, ys) = bounds
        if (xs.isEmpty() || ys.isEmpty()) return emptySequence()
        return when (direction) {
            Direction.Up -> xs.asSequence().map { x -> Point(x, ys.first - offset) }
            Direction.Down -> xs.asSequence().map { x -> Point(x, ys.last + offset) }
            Direction.Left -> ys.asSequence().map { y -> Point(xs.first - offset, y) }
            Direction.Right -> ys.asSequence().map { y -> Point(xs.last + offset, y) }
        }
    }

    /** The edge points inside [bounds], clockwise with no duplicates. */
    val border: Sequence<Point> get() = bounds.let { (xs, ys) -> boxRing(xs, ys) }

    /**
     * The four strips one step outside [bounds], without the four diagonal corners:
     * top, right, bottom, then left. Every point sits directly next to a grid row or column.
     */
    val outsideSides: Sequence<Point>
        get() {
            val (xs, ys) = bounds
            if (xs.isEmpty() || ys.isEmpty()) return emptySequence()
            return sequence {
                for (x in xs) yield(Point(x, ys.first - 1))
                for (y in ys) yield(Point(xs.last + 1, y))
                for (x in xs) yield(Point(x, ys.last + 1))
                for (y in ys) yield(Point(xs.first - 1, y))
            }
        }

    /** The closed frame one step outside [bounds], including the four diagonal corners, clockwise with no duplicates. */
    val outsideRing: Sequence<Point>
        get() {
            val (xs, ys) = bounds
            if (xs.isEmpty() || ys.isEmpty()) return emptySequence()
            return boxRing((xs.first - 1)..(xs.last + 1), (ys.first - 1)..(ys.last + 1))
        }

    /** Each row of [bounds] on its own line, holes as [hole]; reads best when every value prints as one character. */
    fun render(hole: Char = '.'): String {
        val (xs, ys) = bounds
        return ys.joinToString("\n") { y ->
            xs.joinToString("") { x ->
                Point(x, y).takeIf { it in this }?.let { this[it].toString() }
                    ?: hole.toString()
            }
        }
    }

    /** Shows this grid through [transform] without copying it; see [GridView]. */
    fun view(transform: Transform = Transform.IDENTITY): GridView<T> = GridView(this, transform)

    /** Wraps this grid with a rollback log for backtracking without copying; see [UndoGrid]. */
    fun undoable(): UndoGrid<T> = UndoGrid(this)
}

class DenseGrid<T>(
    override val width: Int,
    override val height: Int,
    init: (Point) -> T,
) : Grid<T> {
    private val cells = MutableList(width * height) { init(Point(it % width, it / width)) }

    override val bounds: Pair<IntRange, IntRange>
        get() = if (width == 0 || height == 0) IntRange.EMPTY to IntRange.EMPTY else 0..<width to 0..<height

    override val area: Int get() = width * height

    override operator fun contains(point: Point) = point.x in 0..<width && point.y in 0..<height

    /** The value on [point]; fails when it is outside the grid. */
    override operator fun get(point: Point): T =
        if (point in this) cells[index(point)] else throw IndexOutOfBoundsException("$point is outside the ${width}x$height grid")

    override operator fun set(
        point: Point,
        value: T,
    ) {
        if (point !in this) throw IndexOutOfBoundsException("$point is outside the ${width}x$height grid")
        cells[index(point)] = value
    }

    override operator fun get(
        x: Int,
        y: Int,
    ): T = this[Point(x, y)]

    override fun getOrNull(point: Point): T? = if (point in this) cells[index(point)] else null

    override val points: Sequence<Point> get() = sequence { for (y in 0..<height) for (x in 0..<width) yield(Point(x, y)) }

    override val entries: Sequence<Pair<Point, T>> get() = points.map { it to this[it] }

    fun <R> map(transform: DenseGrid<T>.(Point, T) -> R) = DenseGrid(width, height) { transform(it, this[it]) }

    fun copy() = map { _, value -> value }

    override fun toString() = (0..<height).joinToString("\n") { y -> (0..<width).joinToString("") { x -> this[Point(x, y)].toString() } }
}

private fun DenseGrid<*>.index(point: Point) = point.y * width + point.x

private fun boxRing(
    xs: IntRange,
    ys: IntRange,
): Sequence<Point> {
    if (xs.isEmpty() || ys.isEmpty()) return emptySequence()
    val x0 = xs.first
    val x1 = xs.last
    val y0 = ys.first
    val y1 = ys.last
    return sequence {
        for (x in x0..x1) yield(Point(x, y0))
        if (y0 < y1) {
            for (y in (y0 + 1)..y1) yield(Point(x1, y))
            if (x0 < x1) {
                for (x in (x1 - 1) downTo x0) yield(Point(x, y1))
                for (y in (y1 - 1) downTo (y0 + 1)) yield(Point(x0, y))
            }
        }
    }
}
