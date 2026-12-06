package aoc

/**
 * One of the 8 ways to turn and mirror a grid around the origin: 4 quarter turns, each with or
 * without a mirror. Turns are as seen on screen, where y grows downward, so [CLOCKWISE] takes
 * [Direction.Up] to [Direction.Right].
 *
 * Kept as the 2x2 matrix `(xx xy / yx yy)`: a point `(x, y)` goes to `(xx*x + xy*y, yx*x + yy*y)`.
 */
data class Orientation private constructor(
    private val xx: Int,
    private val xy: Int,
    private val yx: Int,
    private val yy: Int,
) {
    operator fun invoke(point: Point): Point = Point(xx * point.x + xy * point.y, yx * point.x + yy * point.y)

    /** This orientation, then [next]. */
    infix fun then(next: Orientation): Orientation =
        Orientation(
            next.xx * xx + next.xy * yx,
            next.xx * xy + next.xy * yy,
            next.yx * xx + next.yy * yx,
            next.yx * xy + next.yy * yy,
        )

    /** The orientation that undoes this one. */
    val inverse: Orientation get() = Orientation(xx, yx, xy, yy)

    /** Whether this orientation mirrors, so it cannot be made from turns alone. */
    val mirrors: Boolean get() = xx * yy - xy * yx < 0

    override fun toString(): String =
        when (this) {
            IDENTITY -> "identity"
            CLOCKWISE -> "clockwise"
            HALF_TURN -> "half turn"
            COUNTERCLOCKWISE -> "counterclockwise"
            else -> "mirror x, then " + (MIRROR_X then this).toString()
        }

    companion object {
        val IDENTITY: Orientation = Orientation(1, 0, 0, 1)

        /** A quarter turn clockwise on screen: up becomes right. */
        val CLOCKWISE: Orientation = Orientation(0, -1, 1, 0)
        val HALF_TURN: Orientation = CLOCKWISE then CLOCKWISE
        val COUNTERCLOCKWISE: Orientation = CLOCKWISE.inverse

        /** Mirrors left and right: x becomes -x. */
        val MIRROR_X: Orientation = Orientation(-1, 0, 0, 1)

        /** Mirrors up and down: y becomes -y. */
        val MIRROR_Y: Orientation = Orientation(1, 0, 0, -1)

        /** All 8, the 4 turns first, then each of them after [MIRROR_X]. */
        val ALL: List<Orientation> =
            listOf(IDENTITY, CLOCKWISE, HALF_TURN, COUNTERCLOCKWISE).let { turns -> turns + turns.map { MIRROR_X then it } }
    }
}

/**
 * Turns and mirrors a point with [orientation], then shifts it by [offset]. Every call returns a
 * new transform, so one can be built up step by step:
 *
 * ```
 * val t = Transform.IDENTITY.rotateClockwise().mirrorX().shift(Point(10, 0))
 * t(Point(0, -1))           // Point(9, 0): up turned to right, mirrored to left, shifted
 * t.inverse(t(point))       // point again
 * ```
 */
data class Transform(
    val orientation: Orientation = Orientation.IDENTITY,
    val offset: Point = Point.ORIGIN,
) {
    operator fun invoke(point: Point): Point = orientation(point) + offset

    /** This transform, then [next]. */
    infix fun then(next: Transform): Transform = Transform(orientation then next.orientation, next.orientation(offset) + next.offset)

    /** The transform that undoes this one. */
    val inverse: Transform get() = orientation.inverse.let { back -> Transform(back, Point.ORIGIN - back(offset)) }

    /** Then a quarter turn clockwise around the origin. */
    fun rotateClockwise() = then(Transform(Orientation.CLOCKWISE))

    /** Then a quarter turn counterclockwise around the origin. */
    fun rotateCounterclockwise() = then(Transform(Orientation.COUNTERCLOCKWISE))

    /** Then a half turn around the origin. */
    fun rotateHalf() = then(Transform(Orientation.HALF_TURN))

    /** Then mirror left and right around x = 0. */
    fun mirrorX() = then(Transform(Orientation.MIRROR_X))

    /** Then mirror up and down around y = 0. */
    fun mirrorY() = then(Transform(Orientation.MIRROR_Y))

    /** Then shift by [delta]. */
    fun shift(delta: Point) = then(Transform(offset = delta))

    companion object {
        val IDENTITY = Transform()
    }
}
