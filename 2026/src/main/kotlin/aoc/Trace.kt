package aoc

import aoc.harness.Traces
import aoc.harness.traceAt

/**
 * Records a step for the site's replay of a day, in a traced copy of a solution (see
 * docs/extras/roles/replay.md). Every line of the call ends in `// trace`:
 *
 * ```
 * trace { mapOf("dial" to dial, "turn" to turn) } // trace
 * trace(line = 12, every = 50) { mapOf("pass" to pass) } // trace
 * ```
 *
 * The step belongs to original line [line], above or below the call, or else to the nearest
 * original line above it. On the developer's input, [every] keeps the first call and every Nth
 * after it (counted per line); examples keep every call. [data] is copied to JSON at once: maps,
 * collections, arrays, numbers, strings, booleans, chars, enums, `Point`s and pairs.
 *
 * Only `aoc trace` turns tracing on. Everywhere else [Traces.ON] is a constant false, the JIT
 * removes the call, and [data] never runs.
 */
inline fun trace(line: Int = 0, every: Int = 1, data: () -> Any?) = traceAt(0, line, every, data)
