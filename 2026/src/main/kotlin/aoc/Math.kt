package aoc

tailrec fun gcd(a: Long, b: Long): Long = if (b == 0L) kotlin.math.abs(a) else gcd(b, a % b)

fun lcm(a: Long, b: Long): Long = a / gcd(a, b) * b

fun Iterable<Long>.lcm() = reduce(::lcm)

fun Iterable<Long>.product() = fold(1L) { acc, n -> acc * n }

@JvmName("intProduct")
fun Iterable<Int>.product() = fold(1L) { acc, n -> acc * n }
