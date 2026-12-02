# Showcase site

The Advent of Code solutions and their benchmarks, for aoc.gabber235.dev. SvelteKit, prerendered into plain files.

| Step | Command |
|---|---|
| Write the results | `aoc export` in `2026/` (each year writes `results/<year>/dayNN.json` at the repository root) |
| Work on the site | `site-dev` |
| Check | `site-test` (unit tests and type check) |
| Build | `site-build`, output in `build/` |

The site reads only `results/` and the source files those results point at. `AOC_ROOT` overrides where the repository root is (default: the parent folder).

## Where things live

- `src/lib/server/results.ts`: reads and summarizes the results files.
- `src/lib/components/`: the Aurora pieces (panel, pixel icon, CRT overlay) and the day blocks (bench, phases, code).
- `src/lib/icons.ts`: pixel icons as 9x9 bitmaps, shared with the link preview cards.
