# Day extras

Every solved day on the site gets four extras made by agents on the developer's machine:

- a **replay** that shows, step by step, what the day's code does, with each step linked to a line of code;
- a pixel **emblem** for the day's calendar door;
- an **unwrap** animation that reveals the day's code;
- the next beat of the wordless, animated ASCII **story** of the year.

The developer's solution code is never changed. Puzzle inputs and answers are never published.

## Flow

A workflow script runs once both parts of a day pass:

1. **Tracer** copies the solution, adds trace calls to the copy, proves the copy without them is
   byte for byte the original, and runs it on the examples and the developer's input. It writes one
   trace per input.
2. **Replay**, **emblem**, **unwrap** and **story** artists work in parallel from the code, the
   puzzle text and the traces.
3. A **critic** per piece records it in a headless browser, checks it against the craft guide and
   sends it back with notes (at most two rounds).
4. The result lands on a branch `extras/<year>-<day>` with a pull request and a preview.

## What every agent reads

- [house-rules.md](house-rules.md): the rules nobody breaks.
- [craft.md](craft.md): how motion and pixel art should feel on this site.
- Its own brief in [roles/](roles/).

## Where things live

| What | Where |
| --- | --- |
| The replay kit (shared code) | `site/src/lib/replay/` |
| A day's extras | `site/src/extras/<year>/<day>/` |
| Traces | `site/src/extras/<year>/<day>/trace-<input>.json` (`example`, `example2`, `mine`) |
| Replay component | `site/src/extras/<year>/<day>/Replay.svelte` |
| Traced copy of the solution | `extras/<year>/day<NN>/` outside the solution folders, never published as code |
