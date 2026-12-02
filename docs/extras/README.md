# Day extras

Every solved day on the site gets four extras made by agents on the developer's machine:

- a **replay** that shows, step by step, what the day's code does, with each step linked to a line of code;
- a pixel **emblem** for the day's calendar door;
- an **unwrap** animation that reveals the day's code;
- the next beat of the wordless, animated ASCII **story** of the year.

The developer's solution code is never changed. Puzzle inputs and answers are never published.

## Flow

A workflow script runs once both parts of a day pass:

1. **Storyteller** reads the day's puzzle text from the local cache (fetched with the developer's
   session, git ignored, never published) and writes `story.md`: the day's story retold in its own
   words, its title, the things and characters in it, its mood, and how it ties to earlier days.
   It also updates the year's `story-so-far.md`. Every artist reads both.
2. **Replay**, **emblem**, **unwrap** and **story** artists work in parallel from the story and the
   code. The replay artist also traces the code: it copies the solution, adds the trace calls its
   picture needs to the copy, and the harness proves the copy without them is byte for byte the
   original and that the developer's trace holds no raw input or answers. The emblem is the day's
   story as one symbol; the unwrap plays out something from the story; the year story adds the day's
   beat to the thread.
3. A **critic** per piece records it in a headless browser, checks it against the craft guide and
   sends it back with notes (at most two rounds).
   An **analyst** dissects every piece that still fails and recommends changes to the briefs, the
   craft guide, the kit, the tools, or the workflow, so the next day goes better. A failing piece
   does not land (the site keeps its default); its postmortem in `docs/extras/postmortems/` does.
4. The result lands on a branch `extras/<year>-<day>` with a pull request and a preview.

## What every agent reads

- [house-rules.md](house-rules.md): the rules nobody breaks.
- [craft.md](craft.md): how motion and pixel art should feel on this site.
- [tools.md](tools.md): `extras-frames`, the one way makers and critics watch a piece.
- Its own brief in [roles/](roles/).

Every maker, on a fix round, answers each critic note with the check that proves the fix against the
note's **rule**, not only its symptom, and lists every change made beyond the notes. When a suggested
fix would break another rule, say so and fix the rule's problem another way; never ship a fix that
trades one broken rule for another. A known problem that breaks a craft rule is fixed, not reported
as imperfect.

## Where things live

| What | Where |
| --- | --- |
| The replay kit (shared code) | `site/src/lib/replay/` |
| A day's extras | `site/src/extras/<year>/<day>/` |
| The day's story, retold | `site/src/extras/<year>/<day>/story.md` |
| The year's story so far | `site/src/extras/<year>/story-so-far.md` |
| Puzzle text cache (git ignored) | `.cache/puzzles/<year>/<day>.html` |
| Traces | `site/src/extras/<year>/<day>/trace-<input>.json` (`example-1`, `example-2`, `mine`) |
| Replay component | `site/src/extras/<year>/<day>/Replay.svelte` |
| Traced copy of the solution | `extras/<year>/day<NN>/` outside the solution folders, never published as code |
