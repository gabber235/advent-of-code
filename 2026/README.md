# Advent of Code 2026

Kotlin, written by hand. 12 puzzles, December 1 to 12.

## Daily flow

| Step | Command |
|---|---|
| Create the day | `aoc new` (today) or `aoc new 3` |
| Paste the example | `days/day03/example.txt`, its answer in `expected.toml` |
| Run | play button next to `fun main()`, or `aoc run 3` |
| Examples only | `aoc run 3 -e` |
| Real input only | `aoc run 3 -r` |
| One part | `aoc run 3 -p 2` |
| Several examples | put a line `---` between them in `example.txt`, answers as a list: `part1 = ["16", "11"]` |
| Part 2 has a new example | `aoc split 3`, then paste it into `example_2.txt` |
| Rewrite a solved day | `aoc version 3`, then edit `days/day03/v2/Day03.kt` |
| Run an older version | `aoc run 3 -v 1` |
| Check every day | `aoc test` |
| Benchmark | `aoc bench 3` (`-d` adds min, max, runs), or `aoc bench all` for a table of every day plus a total |
| Results for the site | `aoc export` benchmarks every version of every day into `results/2026/dayNN.json` at the repository root |
| Time a phase | `section("parse") { ... }` in the code; `aoc bench` shows its share |
| Flame graph | `aoc profile 3 -p 2`, no code changes |
| Replay traces | `aoc trace 3` runs the traced copies in `extras/2026/day03/` (see `docs/extras/roles/replay.md`) and writes `site/src/extras/2026/3/trace-*.json` after a strip and a privacy check |
| Site extras | `aoc extras 3` opens Claude in the terminal running the `extras` skill (`.claude/skills/extras/`; `/extras 3` inside Claude does the same): it shows you plans for the day's story, replay, emblem, unwrap and year story beat, builds them once you approve, serves them for your review, fixes them on your feedback, and opens a pull request when you approve. `aoc run` reminds you once both real answers are right |

## Benchmarking

`aoc run` times one cold run, slowed by JVM warmup. `aoc bench` gives steady state numbers:

- Each part and version runs in its **own fresh JVM**, so the JIT tunes the code for that run only and the order of runs does not change the results.
- It warms up for at least 1 second and 3 runs, then times the real input again and again for 3 seconds, with empty memo caches each time. Very fast parts are timed in batches, since the clock only ticks every 42ns on Apple Silicon.
- Each row shows the median with a bar, the spread (±, half the middle 50% of runs), and **memory allocated per run**; `-d` adds min, max, and the number of runs. Every answer is checked against `expected.toml`.
- A later version's bar is drawn against version 1, with how much faster or slower it is, or **≈ same** when the middle halves of their timings overlap.
- While a row is measured, a spinner shows the phase (warming up, measuring) in its place.

`section("name") { ... }` marks a phase of a solution, such as parsing or a search. The timed runs keep sections off, and the JIT then removes them completely. A second JVM runs the part with sections on and prints each section's time, its share, and its calls per run below the timing line. A clock read costs about 13ns, so wrap whole phases, not the body of a hot loop; `aoc bench` warns when sections slow a part down.

`aoc profile` finds slow spots without marking anything: it runs a part in a loop, samples it for 5 seconds with async-profiler after warming up, and opens a flame graph from `build/profile/`. `-p` picks a part and `-v` a version.

To rewrite a day, for example to make it faster, `aoc version` copies the newest solution into `v2/DayNN.kt` (then `v3`, and so on) with its own package, so every earlier version stays as it was. `aoc run` and the play button run the newest version; `aoc test` checks every version; `aoc bench 3` benchmarks every version and shows how much faster or slower each is than version 1; `aoc bench all` counts only the newest.

A part that takes too long to benchmark gets `@Slow` above its function. `aoc bench all` then skips it and leaves it out of the total; `aoc bench 3` still benchmarks it when you name the day.

The input downloads on `aoc new` or on the first run, once the puzzle has unlocked.
When part 2 brings a different example, `aoc split` moves `example.txt` to `example_1.txt` and creates an empty `example_2.txt`. Each part then reads its own file; both answers stay under `[example]` in `expected.toml`.

An example file can hold several examples, with a line of `---` between them. Give that part a list of answers, one per example in order (`part1 = ["16", "11", "30"]`, `""` for one without an answer yet). `aoc run` shows a row per example (`example 1`, `example 2`, ...) and `aoc test` checks each one.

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

While debugging, `solve` can run one part on one input: `part = 1` or `2`, and `input =` one of `Input.Example(2)` (the example `aoc run` shows as `example 2`), `Input.Examples`, `Input.Real`, or `Input.All` (the default).

```kotlin
fun main() = solve(3, part = 1, input = Input.Example(2))
```

## Helpers (`src/main/kotlin/aoc`)

| Area | What |
|---|---|
| Parsing | `ints()`, `longs()`, `blocks()`, `grid()`; stdlib `lines()` and `Regex.destructured` |
| Arrays | `swap(i, j)`, `insertAt`, `removeAt`, `rotate(n)`, `nextPermutation()`, `indexOfMax()`, `product()`, `prefixSums()` |
| Geometry | `Point`, `Direction` (`right`, `left`, `opposite`, `of('^')`), `Grid` (`DenseGrid`, `SparseGrid`, `GridView`, `UndoGrid`) |
| Recursion | `memo { key -> ... callRecursive(next) }`: cached, no stack overflow, stats after each run |
| Search | `bfs(start) { neighbors }`, `dijkstra(start) { next to cost }`, `aStar(start, stop, estimate) { next to cost }`; the result is the cost map plus `stoppedAt` and `stopDistance` for the state that matched `stop` |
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

- `devenv shell` at the repository root gives the JDK and the `aoc` command, which works from any folder in the repository (see the root `devenv.nix`). `aoc` builds with Gradle, then runs the program directly so it can redraw progress in the terminal; `NO_COLOR=1` turns colors off.
- The harness lives in `src/main/kotlin/aoc/harness`; `src/main/kotlin/aoc` holds what a day uses (`solve`, `section`, `memo`, `@Slow`, and the helpers).
- Input downloads need the adventofcode.com `session` cookie: in 1Password, vault **HomeLabbing**, item **Advent of Code**, field **session** (see `secretspec.toml` at the repository root). Without it, paste the input into `input.txt`.
- In IntelliJ, open this `2026` folder as the project.

## Encrypted inputs

The puzzle author asks that inputs are not shared, so every year's `input.txt` is committed encrypted with git-crypt, and so are the 2024 answer files (the patterns are in `.gitattributes` at the repository root). Examples and the other years' expected answers stay plain. A fresh clone shows these files as binary until it is unlocked:

1. Sign in to 1Password (`op`); the key is the document **Advent of Code git-crypt key** in vault **HomeLabbing**.
2. Run `inputs-unlock` in the devenv shell. It puts the key in the shared git folder and decrypts the inputs; the main checkout and every worktree use that one key, so it runs once per clone. Do not run `git-crypt unlock` in a worktree: it keeps the key in that worktree only and resets the shared filter settings.
3. Git runs `git-crypt` on every checkout and commit of an encrypted file, so it must be on the `PATH` wherever git runs, including a plain terminal and new worktrees: install it with the machine's packages. The devenv shell has its own copy for CI and `inputs-unlock`.

`scripts/check-encrypted-inputs.sh` fails when a tracked input or answer file is not encrypted; CI runs it, then unlocks with the `GIT_CRYPT_KEY` secret (the key in base64) before benchmarking.
