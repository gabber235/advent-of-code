package aoc

/**
 * A [Grid] wrapper that records every write in a flat undo log so backtracking code can
 * unwind changes in time proportional to the cells touched, without copying the whole grid.
 *
 * ```
 * val grid = denseGrid.undoable()
 * val found = grid.transaction {
 *     grid[point] = candidate
 *     if (!valid(grid)) return@transaction null
 *     search(grid)
 * }
 * ```
 */
class UndoGrid<T>(
    val base: Grid<T>,
) : Grid<T> {
    private class Entry<T>(
        val point: Point,
        val old: T?,
        val existed: Boolean,
    )

    private val log = ArrayList<Entry<T>>()

    override operator fun get(point: Point): T? = base[point]

    override operator fun set(
        point: Point,
        value: T,
    ) {
        val existed = point in base
        val old = if (existed) base[point] else null
        base[point] = value
        log += Entry(point, old, existed)
    }

    override operator fun contains(point: Point): Boolean = point in base

    override fun getOrNull(point: Point): T? = base.getOrNull(point)

    override val points: Sequence<Point> get() = base.points

    override val entries: Sequence<Pair<Point, T>> get() = base.entries

    override operator fun contains(value: T): Boolean = base.contains(value)

    override val values: Set<T> get() = base.values

    override fun find(value: T): Point = base.find(value)

    override fun findOrNull(value: T): Point? = base.findOrNull(value)

    override fun findAll(value: T): List<Point> = base.findAll(value)

    override fun count(predicate: (T) -> Boolean): Int = base.count(predicate)

    override val bounds: Pair<IntRange, IntRange> get() = base.bounds

    override val width: Int get() = base.width

    override val height: Int get() = base.height

    override val area: Int get() = base.area

    override fun undoable(): UndoGrid<T> = this

    /** Records the current position in the undo log so [rollbackTo] can return here later. */
    fun checkpoint(): Int = log.size

    /** Undoes every write made since [checkpoint], restoring [base] to its earlier state. */
    fun rollbackTo(checkpoint: Int) {
        require(checkpoint in 0..log.size) { "Checkpoint $checkpoint is out of range (log size is ${log.size})" }
        while (log.size > checkpoint) {
            val entry = log.removeLast()
            if (entry.existed) {
                @Suppress("UNCHECKED_CAST")
                base[entry.point] = entry.old as T
            } else {
                removePoint(base, entry.point)
            }
        }
    }

    /**
     * Runs [block]; keeps every write when the lambda produces a non-null result, and rolls back
     * every write made inside [block] when it returns null or throws.
     */
    inline fun <R> transaction(block: () -> R?): R? {
        val mark = checkpoint()
        var keep = false
        return try {
            val result = block()
            keep = result != null
            result
        } finally {
            if (!keep) rollbackTo(mark)
        }
    }

    /** Runs [block] and always rolls back every write made inside it when it finishes. */
    inline fun <R> rollback(block: () -> R): R {
        val mark = checkpoint()
        return try {
            block()
        } finally {
            rollbackTo(mark)
        }
    }

    override fun toString(): String = base.toString()
}

private fun <T> removePoint(
    grid: Grid<T>,
    point: Point,
) {
    when (grid) {
        is SparseGrid<T> -> grid.remove(point)
        is GridView<T> -> removePoint(grid.base, grid.transform.inverse(point))
        is UndoGrid<T> -> removePoint(grid.base, point)
        else -> error("Cannot remove $point from ${grid::class.simpleName}")
    }
}
