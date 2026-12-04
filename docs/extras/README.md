# Day extras

Every solved day on the site gets four extras made by agents on the developer's machine:

- a **replay** that shows, step by step, what the day's code does, with each step linked to a line of code;
- a pixel **emblem**, the seal on the day's panel of the year's comic page;
- an **unwrap** animation that reveals the day's code;
- a **scene** for the day's panel on the year's comic page: a short looping ASCII comic of how the
  day works, with a bigger move on hover. Panel by panel the page tells the year's story.

The developer's solution code is never changed. Puzzle inputs and answers are never published.

## Flow

The developer starts it once both parts of a day pass, with `/extras <day>` in Claude or `aoc extras
<day>` (`aoc run` reminds them). The `extras` skill (`.claude/skills/extras/SKILL.md`) runs the
`day-extras` workflow (`.claude/workflows/day-extras.js`) one stage at a time and stops at two
checkpoints where the developer looks and gives feedback:

1. **Story** (stage `story`). The **storyteller** reads the day's puzzle text from the local cache
   (fetched with the developer's session, git ignored, never published) and writes `story.md`: the
   day's story retold in its own words, its title, the things and characters in it, its mood, and how
   it ties to earlier days. It also updates the year's `story-so-far.md`. Every artist reads both.
   Branch `extras/<year>-<day>-story`. The story is not shown on the site and is no checkpoint of its
   own: the developer sees it at the top of the plans page and approves it with them.
2. **Plans** (stage `plan`), checkpoint 1. Each artist writes `plan-<piece>.md` before building
   anything (see "Plan first" in its brief); the replay's plan is a storyboard of every phase. The
   developer reads them on one page and sends notes; the artists revise until the developer approves.
   The approved plans are committed on the story branch.
3. **Build** (stage `build`). The **replay**, **emblem**, **unwrap** and **scene** artists build from
   their approved plans in parallel, each on `extras/<year>-<day>-<piece>`. The replay artist also
   traces the code: it copies the solution, adds the trace calls its picture needs to the copy, and
   the harness proves the copy without them is byte for byte the original and that the developer's
   trace holds no raw input or answers. A **critic** per piece records it in a headless browser,
   checks it against the craft guide and its plan, and sends it back with notes (at most two rounds).
   An **analyst** dissects every piece that still fails and recommends changes to the briefs, the
   craft guide, the kit, the tools, or the workflow; its postmortem goes in `docs/extras/postmortems/`.
4. **Review** (stage `fix`), checkpoint 2. The skill serves the merged pieces on a local preview and
   gives the developer links to each. Their notes go to each piece's artist, who fixes it on its
   branch, followed by one critic round. This repeats until the developer approves.
5. **Ship** (stage `ship`). Only after approval: the pieces merge into `extras/<year>-<day>`, the
   checks run, and a pull request opens. A piece the developer dropped does not land; the site keeps
   its default.

Every stage starts from these branches, never from an earlier stage's memory, so the stages can run in
separate turns. Run without a stage, the workflow still does the whole thing unattended (story, build,
review, analyse, ship), landing only the pieces that pass review.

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
| Traces | `site/src/extras/<year>/<day>/trace-<input>.json` (`example-N` per example file, `mine`) |
| Staging script | `site/src/extras/<year>/<day>/staging.ts` |
| Approved plans | `site/src/extras/<year>/<day>/plan-<piece>.md` |
| Replay component | `site/src/extras/<year>/<day>/Replay.svelte` |
| Comic panel scene and its size and title | `site/src/extras/<year>/<day>/scene.ts`, `panel.json` |
| Traced copy of the solution | `extras/<year>/day<NN>/` outside the solution folders, never published as code |
