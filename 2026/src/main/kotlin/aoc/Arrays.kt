package aoc

// In-place helpers for arrays, filling the gaps in the stdlib (which already has fill, reverse,
// sort, copyInto, and sum, each with an optional index range). Kotlin has no generics over
// primitive arrays, so each helper repeats for IntArray, LongArray, CharArray, and Array<T>; the
// primitive versions avoid boxing.

// swap: exchange the elements at two indices.

fun IntArray.swap(
    i: Int,
    j: Int,
) {
    val t = this[i]
    this[i] = this[j]
    this[j] = t
}

fun LongArray.swap(
    i: Int,
    j: Int,
) {
    val t = this[i]
    this[i] = this[j]
    this[j] = t
}

fun CharArray.swap(
    i: Int,
    j: Int,
) {
    val t = this[i]
    this[i] = this[j]
    this[j] = t
}

fun BooleanArray.swap(
    i: Int,
    j: Int,
) {
    val t = this[i]
    this[i] = this[j]
    this[j] = t
}

fun <T> Array<T>.swap(
    i: Int,
    j: Int,
) {
    val t = this[i]
    this[i] = this[j]
    this[j] = t
}

fun <T> MutableList<T>.swap(
    i: Int,
    j: Int,
) {
    this[i] = set(j, this[i])
}

// insertAt: put a value at an index and shift the rest right; the last element falls off.

fun IntArray.insertAt(
    index: Int,
    value: Int,
) {
    copyInto(this, index + 1, index, size - 1)
    this[index] = value
}

fun LongArray.insertAt(
    index: Int,
    value: Long,
) {
    copyInto(this, index + 1, index, size - 1)
    this[index] = value
}

fun CharArray.insertAt(
    index: Int,
    value: Char,
) {
    copyInto(this, index + 1, index, size - 1)
    this[index] = value
}

fun <T> Array<T>.insertAt(
    index: Int,
    value: T,
) {
    copyInto(this, index + 1, index, size - 1)
    this[index] = value
}

// removeAt: drop the element at an index and shift the rest left; the freed last slot gets fill.

fun IntArray.removeAt(
    index: Int,
    fill: Int = 0,
) {
    copyInto(this, index, index + 1, size)
    this[size - 1] = fill
}

fun LongArray.removeAt(
    index: Int,
    fill: Long = 0,
) {
    copyInto(this, index, index + 1, size)
    this[size - 1] = fill
}

fun CharArray.removeAt(
    index: Int,
    fill: Char = ' ',
) {
    copyInto(this, index, index + 1, size)
    this[size - 1] = fill
}

fun <T> Array<T>.removeAt(
    index: Int,
    fill: T,
) {
    copyInto(this, index, index + 1, size)
    this[size - 1] = fill
}

// rotate: move every element distance places right, wrapping around (negative moves left), like
// java.util.Collections.rotate. Three reversals, so no extra array.

fun IntArray.rotate(distance: Int) {
    if (size == 0) return
    val k = (-distance).mod(size)
    reverse(0, k)
    reverse(k, size)
    reverse()
}

fun LongArray.rotate(distance: Int) {
    if (size == 0) return
    val k = (-distance).mod(size)
    reverse(0, k)
    reverse(k, size)
    reverse()
}

fun CharArray.rotate(distance: Int) {
    if (size == 0) return
    val k = (-distance).mod(size)
    reverse(0, k)
    reverse(k, size)
    reverse()
}

fun <T> Array<T>.rotate(distance: Int) {
    if (size == 0) return
    val k = (-distance).mod(size)
    reverse(0, k)
    reverse(k, size)
    reverse()
}

// nextPermutation: rearrange into the next larger order and return true, or return false when this
// is already the largest order. Start from a sorted array to visit every order once:
//
//     val order = intArrayOf(0, 1, 2, 3)
//     do { ... } while (order.nextPermutation())

fun IntArray.nextPermutation(): Boolean {
    var i = size - 2
    while (i >= 0 && this[i] >= this[i + 1]) i--
    if (i < 0) return false
    var j = size - 1
    while (this[j] <= this[i]) j--
    swap(i, j)
    reverse(i + 1, size)
    return true
}

fun CharArray.nextPermutation(): Boolean {
    var i = size - 2
    while (i >= 0 && this[i] >= this[i + 1]) i--
    if (i < 0) return false
    var j = size - 1
    while (this[j] <= this[i]) j--
    swap(i, j)
    reverse(i + 1, size)
    return true
}

fun <T : Comparable<T>> Array<T>.nextPermutation(): Boolean {
    var i = size - 2
    while (i >= 0 && this[i] >= this[i + 1]) i--
    if (i < 0) return false
    var j = size - 1
    while (this[j] <= this[i]) j--
    swap(i, j)
    reverse(i + 1, size)
    return true
}

// indexOfMax and indexOfMin: the first index of the largest or smallest element, or -1 when empty.

fun IntArray.indexOfMax(): Int = indices.maxByOrNull { this[it] } ?: -1

fun IntArray.indexOfMin(): Int = indices.minByOrNull { this[it] } ?: -1

fun LongArray.indexOfMax(): Int = indices.maxByOrNull { this[it] } ?: -1

fun LongArray.indexOfMin(): Int = indices.minByOrNull { this[it] } ?: -1

// product: all elements multiplied, as Long so it does not overflow as soon as an Int would.

fun IntArray.product(): Long = fold(1L) { acc, n -> acc * n }

fun LongArray.product(): Long = fold(1L) { acc, n -> acc * n }

// prefixSums: sums[i] is the sum of the first i elements, so the sum of from..<to is
// sums[to] - sums[from]. One longer than the array, starting at 0.

fun IntArray.prefixSums(): LongArray =
    LongArray(size + 1).also { sums ->
        for (i in indices) sums[i + 1] = sums[i] + this[i]
    }

fun LongArray.prefixSums(): LongArray =
    LongArray(size + 1).also { sums ->
        for (i in indices) sums[i + 1] = sums[i] + this[i]
    }
