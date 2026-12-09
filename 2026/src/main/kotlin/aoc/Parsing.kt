package aoc

// A minus counts as a sign only when no digit comes right before it, so "3-7" gives 3 and 7.
private val intPattern = Regex("""(?<!\d)-?\d+""")

/** Every whole number in the text, in order. */
fun String.ints(): List<Int> = intPattern.findAll(this).map { it.value.toInt() }.toList()

/** Every whole number in the text, in order, as Long. */
fun String.longs(): List<Long> = intPattern.findAll(this).map { it.value.toLong() }.toList()

/** The text split on blank lines. */
fun String.blocks(): List<String> = split(Regex("""\n[ \t]*\n"""))

/** The text as a grid of characters, one row per line. */
fun String.grid(): DenseGrid<Char> = lines().let { rows -> DenseGrid(rows[0].length, rows.size) { (x, y) -> rows[y][x] } }

/** The text as a [SparseGrid] of characters, one row per line, leaving every [hole] character out. */
fun String.sparseGrid(hole: Char = '.'): SparseGrid<Char> =
    SparseGrid(lines().flatMapIndexed { y, row -> row.mapIndexedNotNull { x, char -> (Point(x, y) to char).takeIf { char != hole } } }.toMap())
