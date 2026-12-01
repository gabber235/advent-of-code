package aoc

import aoc.harness.play

/**
 * Runs a day's parts on the example and the real input, checked against expected.toml. This is
 * what the play button next to `fun main()` in a day file does; [version] picks a rewrite, and
 * defaults to the newest.
 */
fun solve(day: Int, version: Int? = null) = play(day, version)

/**
 * Marks a part that takes too long to benchmark: `aoc bench all` skips it and leaves it out of the
 * total. `aoc bench <day>` still benchmarks it when asked by name.
 *
 * ```
 * @Slow
 * fun part2(input: String): Any? { ... }
 * ```
 */
@Target(AnnotationTarget.FUNCTION)
@Retention(AnnotationRetention.RUNTIME)
annotation class Slow
