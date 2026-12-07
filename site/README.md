# Showcase site

The Advent of Code solutions and their benchmarks, for aoc.gabber235.dev. SvelteKit, prerendered into plain files.

The commands come from the devenv shell at the repository root (`devenv shell` there) and work from any folder in the repository. Entering the shell installs the site's packages when they are missing or older than `bun.lock`.

| Step | Command |
|---|---|
| Write the results | `aoc export` (each year writes `results/<year>/dayNN.json` at the repository root) |
| Work on the site | `site-dev` |
| Check | `site-test` (unit tests and type check) |
| Build | `site-build`, output in `build/` |
| Record the animated link cards | `site-cards`, after `site-build`; writes `og/<year>/<day>.gif` and `.png` into `build/` |

The site reads only `results/` and the source files those results point at. `AOC_ROOT` overrides where the repository root is (default: the parent folder).

## Where things live

- `src/lib/server/results.ts`: reads and summarizes the results files.
- `src/lib/components/`: the Aurora pieces (panel, pixel icon, CRT overlay) and the day blocks (bench, phases, code).
- `src/lib/icons.ts`: pixel icons as 9x9 bitmaps, shared with the link preview cards.
- Link preview cards: a day with a panel scene gets an animated card, `src/lib/components/LinkCard.svelte` on `/card/<year>/<day>`, which `site-cards` (`tools/cards/`) films into a GIF and its first frame as the PNG, caching the slow part in `.cache/cards/`. Days without a scene keep the still Satori card from `src/lib/server/card.ts`.
