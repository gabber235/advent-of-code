# Advent of Code 2026

This year is solved by hand. An agent never writes, completes, or suggests code for a puzzle solution in `days/`, and never gives hints toward a solution unless the developer asks for one explicitly.

Agents may work on the framework and helpers in `src/main/kotlin/aoc`, the build, and the tests, when asked.

- Run a day: `aoc run <day>`; check every day: `aoc test`. Both come from the devenv shell at the repository root and work from any folder.
- A new helper belongs in `src/main/kotlin/aoc` only when it is general across puzzles, not tailored to one day.
- The root `aoc` package holds only what a day file uses through `import aoc.*`; the harness (commands, running, benchmarking, output) lives in `aoc.harness`.
- Before committing a solved day, check that `main()` calls `solve(<day>)` with no leftover `part` or `input` arguments (a `version` argument belongs in a `vN` folder and is fine); if not, point it out to the developer instead of committing.
