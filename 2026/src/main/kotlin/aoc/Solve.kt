package aoc

import aoc.harness.play

/**
 * Runs a day's parts on the example and the real input, checked against expected.toml. This is
 * what the play button next to `fun main()` in a day file does; [version] picks a rewrite, and
 * defaults to the newest. While debugging, [part] runs only that part (1 or 2), and [input] only
 * some inputs:
 *
 * ```
 * fun main() = solve(3, part = 1, input = Input.Example(2))
 * ```
 */
fun solve(
    day: Int,
    version: Int? = null,
    part: Int? = null,
    input: Input = Input.All,
) = play(day, version, part, input)

/** Which inputs [solve] runs each part on. */
sealed interface Input {
    /** Every example, then the real input. */
    data object All : Input

    /** Every example, not the real input. */
    data object Examples : Input

    /** One example, counted from 1 as the run shows it (`example 2`), from the part's example file. */
    data class Example(
        val number: Int,
    ) : Input

    /** Only the real input. */
    data object Real : Input
}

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
