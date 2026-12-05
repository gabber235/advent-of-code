package aoc

/** [this] to the power [exponent], by repeated squaring; [exponent] must not be negative. */
fun Long.pow(exponent: Int): Long {
    require(exponent >= 0) { "negative exponent $exponent" }
    var result = 1L
    var factor = this
    var left = exponent
    while (left > 0) {
        if (left and 1 == 1) result *= factor
        factor *= factor
        left = left shr 1
    }
    return result
}

fun Int.pow(exponent: Int): Long = toLong().pow(exponent)

/** Moves the digits [places] to the left in [base], filling with zeros: `12.shiftLeft(2) == 1200`. A negative [places] shifts right. */
fun Long.shiftLeft(places: Int, base: Int = 10): Long =
    if (places >= 0) this * base.pow(places) else shiftRight(-places, base)

/** Drops the last [places] digits in [base]: `1234.shiftRight(2) == 12`. A negative [places] shifts left. */
fun Long.shiftRight(places: Int, base: Int = 10): Long =
    if (places >= 0) this / base.pow(places) else shiftLeft(-places, base)

fun Int.shiftLeft(places: Int, base: Int = 10): Long = toLong().shiftLeft(places, base)

fun Int.shiftRight(places: Int, base: Int = 10): Long = toLong().shiftRight(places, base)

/** How many digits [this] has in [base], ignoring the sign; zero has one digit. */
fun Long.digitCount(base: Int = 10): Int {
    var n = kotlin.math.abs(this)
    var count = 1
    while (n >= base) {
        n /= base
        count++
    }
    return count
}

fun Int.digitCount(base: Int = 10): Int = toLong().digitCount(base)

/** Writes [other]'s digits after this number's in [base]: `12 concat 345 == 12345`. */
infix fun Long.concat(other: Long): Long = concat(other, 10)

fun Long.concat(other: Long, base: Int): Long = shiftLeft(other.digitCount(base), base) + other

/** The digits of [this] in [base], most significant first: `1203.digits() == [1, 2, 0, 3]`. Works for any base, not only up to 36. */
fun Long.digits(base: Int = 10): List<Int> {
    require(this >= 0) { "digits of a negative number $this" }
    val digits = ArrayDeque<Int>()
    var n = this
    do {
        digits.addFirst((n % base).toInt())
        n /= base
    } while (n > 0)
    return digits
}

fun Int.digits(base: Int = 10): List<Int> = toLong().digits(base)

/** The number these digits spell in [base], most significant first: `listOf(1, 2, 0, 3).fromDigits() == 1203`. */
fun Iterable<Int>.fromDigits(base: Int = 10): Long = fold(0L) { acc, digit -> acc * base + digit }

/** [this] written in [base] (2 to 36), left padded with zeros to at least [width] characters. */
fun Long.toBase(base: Int, width: Int = 0): String = toString(base).padStart(width, '0')

fun Int.toBase(base: Int, width: Int = 0): String = toLong().toBase(base, width)

fun Long.toBin(width: Int = 0) = toBase(2, width)

fun Long.toOct(width: Int = 0) = toBase(8, width)

fun Long.toHex(width: Int = 0) = toBase(16, width)

fun Int.toBin(width: Int = 0) = toBase(2, width)

fun Int.toOct(width: Int = 0) = toBase(8, width)

fun Int.toHex(width: Int = 0) = toBase(16, width)

/** Reads [this] as a number in [base] (2 to 36); case does not matter. */
fun String.fromBase(base: Int): Long = toLong(base)

fun String.fromBin() = fromBase(2)

fun String.fromOct() = fromBase(8)

fun String.fromHex() = fromBase(16)

/** Rewrites a number written in base [from] into base [to]: `"ff".convertBase(16, 2) == "11111111"`. */
fun String.convertBase(from: Int, to: Int): String = fromBase(from).toBase(to)
