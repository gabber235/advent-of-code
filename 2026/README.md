# Advent of Code 2026

Kotlin, written by hand. 12 puzzles, December 1 to 12.

## Daily flow

| Step | Command |
|---|---|
| Create the day | `aoc new` (today) or `aoc new 3` |
| Paste the example | `days/day03/example.txt`, its answer in `expected.toml` |
| Run | play button next to `fun main()`, or `aoc run 3` |
| Examples only | `aoc run 3 -e` |
| One part | `aoc run 3 -p 2` |
| Part 2 has a new example | `aoc split 3`, then paste it into `example_2.txt` |
| Rewrite a solved day | `aoc version 3`, then edit `days/day03/v2/Day03.kt` |
| Run an older version | `aoc run 3 -v 1` |
| Check every day | `aoc test` |
| Benchmark | `aoc bench 3`, or `aoc bench all` for every day plus a total |

`aoc run` times one cold run, slowed by JVM warmup. `aoc bench` warms up for 1 second, then runs the real input again and again for 3 seconds with empty memo caches each time, and prints the median, min, and max.

To rewrite a day, for example to make it faster, `aoc version` copies the newest solution into `v2/DayNN.kt` (then `v3`, and so on) with its own package, so every earlier version stays as it was. `aoc run` and the play button run the newest version; `aoc test` checks every version; `aoc bench 3` benchmarks every version and shows how much faster or slower each is than version 1; `aoc bench all` counts only the newest.

A part that takes too long to benchmark gets `@Slow` above its function. `aoc bench all` then skips it and leaves it out of the total; `aoc bench 3` still benchmarks it when you name the day.

The input downloads on `aoc new` or on the first run, once the puzzle has unlocked.
When part 2 brings a different example, `aoc split` moves `example.txt` to `example_1.txt` and creates an empty `example_2.txt`. Each part then reads its own file; both answers stay under `[example]` in `expected.toml`.

## A day

```kotlin
package day03

import aoc.*

fun part1(input: String): Any? = input.lines().sumOf { it.ints().sum() }

fun part2(input: String): Any? {
    TODO()
}

fun main() = solve(3)
```

## Helpers (`src/main/kotlin/aoc`)

| Area | What |
|---|---|
| Parsing | `ints()`, `longs()`, `blocks()`, `grid()`; stdlib `lines()` and `Regex.destructured` |
| Geometry | `Point`, `Direction` (`right`, `left`, `opposite`, `of('^')`), `Grid` |
| Recursion | `memo { key -> ... callRecursive(next) }`: cached, no stack overflow, stats after each run |
| Search | `bfs(start) { neighbors }`, `dijkstra(start) { next to cost }` |
| Math | `gcd`, `lcm`, `product()`; stdlib `mod()` for a modulo that is never negative |

## Libraries

| Library | Use it for |
|---|---|
| Arrow (`parMap`) | brute force over all cores |
| Guava | `TreeRangeSet` for ranges, `Collections2.permutations`, `Sets.combinations`, `HashMultiset` |
| kotlinx.collections.immutable | persistent sets and maps for branching search states |
| Parsus | inputs with a real grammar |
| JGraphT | cliques, minimum cut, matching, graph shortest paths |
| Z3 | equations over integers |
| OR-Tools | integer programming |

## Setup

- `devenv shell` gives the JDK and the `aoc` command.
- Input downloads need the adventofcode.com `session` cookie: in 1Password, vault **HomeLabbing**, item **Advent of Code**, field **session** (see `secretspec.toml`). Without it, paste the input into `input.txt`.
- In IntelliJ, open this `2026` folder as the project.
