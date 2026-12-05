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

    fun manhattan(other: Point = ORIGIN) = abs(x - other.x) + abs(y - other.y)

    /** The four points that share an edge with this one. */
    val neighbors4 get() = Direction.entries.map { this + it }

    /** The eight points that share an edge or a corner with this one. */
    val neighbors8 get() = (-1..1).flatMap { dy -> (-1..1).map { dx -> Point(x + dx, y + dy) } }.filter { it != this }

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

class Grid<T>(
    val width: Int,
    val height: Int,
    init: (Point) -> T,
) {
    private val cells = MutableList(width * height) { init(Point(it % width, it / width)) }

    operator fun contains(point: Point) = point.x in 0..<width && point.y in 0..<height

    operator fun get(point: Point): T =
        if (point in
            this
        ) {
            cells[index(point)]
        } else {
            throw IndexOutOfBoundsException("$point is outside the ${width}x$height grid")
        }

    operator fun set(
        point: Point,
        value: T,
    ) {
        if (point !in this) throw IndexOutOfBoundsException("$point is outside the ${width}x$height grid")
        cells[index(point)] = value
    }

    fun getOrNull(point: Point): T? = if (point in this) cells[index(point)] else null

    val points: Sequence<Point> get() = sequence { for (y in 0..<height) for (x in 0..<width) yield(Point(x, y)) }

    fun find(value: T): Point = points.first { this[it] == value }

    fun findAll(value: T): List<Point> = points.filter { this[it] == value }.toList()

    fun count(predicate: (T) -> Boolean) = cells.count(predicate)

    /** The neighbors of a point that lie inside the grid. */
    fun neighbors4(point: Point) = point.neighbors4.filter { it in this }

    fun neighbors8(point: Point) = point.neighbors8.filter { it in this }

    fun <R> map(transform: (Point, T) -> R) = Grid(width, height) { transform(it, this[it]) }

    fun copy() = map { _, value -> value }

    override fun toString() = (0..<height).joinToString("\n") { y -> (0..<width).joinToString("") { x -> this[Point(x, y)].toString() } }
}

private fun Grid<*>.index(point: Point) = point.y * width + point.x
