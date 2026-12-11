# Day extras

Every solved day on the site gets four extras made by agents on the developer's machine:

- a **replay** that shows, step by step, what the day's code does, with each step linked to a line of code;
- a pixel **emblem**, the seal on the day's panel of the year's comic page;
- an **unwrap** animation that reveals the day's code;
- a **scene** for the day's panel on the year's comic page: a short looping ASCII comic of how the
  day works, with a bigger move on hover. Panel by panel the page tells the year's story.

The developer's solution code is never changed. Puzzle inputs and answers are never published. The inputs are committed encrypted (see 2026/README.md, Encrypted inputs); never copy a decrypted input into another committed file.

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
   **Publish first:** every version a maker hands back (the first build and each fix) ships at once
   on its own pull request, titled "Extras for `<year>` day `<day>`: `<what>`", which merges into
   main with a merge commit as soon as the checks pass. The critic reviews what is live; its fixes
   are updates. Ships run one at a time, each from the newest main.
4. **Review** (stage `fix`), checkpoint 2. The skill serves main on a local preview and gives the
   developer links to each piece. Their notes go to each piece's artist, who fixes it on its branch;
   the fix publishes, then gets one critic round. At most two such rounds per piece: after the
   second the piece stays live with its known issues listed, or the developer asks to drop it.
5. **Ship** (stage `ship`). Only for a piece branch changed outside the workflow (a small fix made
   in place): it publishes that branch the same way. Build and fix publish on their own.

Every stage starts from these branches, never from an earlier stage's memory, so the stages can run in
separate turns. Run without a stage, the workflow still does the whole thing unattended (story, build,
review, analyse), publishing every version as it goes.

## What every agent reads

- [house-rules.md](house-rules.md): the rules nobody breaks.
- [craft.md](craft.md): how motion and pixel art should feel on this site.
- [tools.md](tools.md): `extras`, the one way makers and critics watch a piece (`extras help` lists every command).
- [Working fast](#working-fast) below.
- Its own brief in [roles/](roles/).

Every maker, on a fix round, answers each critic note and each also seen line with the check that
proves the fix against the note's **rule**, not only its symptom (or, for an also seen line, why it
stays), and lists every change made beyond the notes. When a suggested
fix would break another rule, say so and fix the rule's problem another way; never ship a fix that
trades one broken rule for another. A known problem that breaks a craft rule is fixed, not reported
as imperfect.

## Working fast

Days 1 to 4 of 2026 took days each. Most of that time went to tooling loops, leftover processes and
rounds that never closed, not to the pieces. These rules hold for every agent and for the session
that runs the skill.

**Raise blockers early**

The costliest pattern was an agent quietly working around a broken tool or a missing kit part for
hours, when one line back to the developer would have fixed it for every day. Stop and hand back
with `blocked` (what broke, what you tried, what you need) as soon as:

- the same tool or setup failure happens twice;
- you are about to write a helper the tools or the kit should provide (a capture, dump or pace
  script, a copy of a kit part, a hand made `results/`);
- the approved plan cannot be built with the kit as it is;
- two rules conflict, or a note cannot be fixed without breaking another rule.

A blocked hand back is a good result, not a failure. The session running the skill shows it to the
developer at once instead of starting a review.

**Scope and rounds**

- **Freeze scope** at plan approval. A new idea during build goes in the hand back under `later`,
  not into this round.
- **Two rounds, then stop.** At most two critic rounds and two developer fix rounds per piece. After
  that the piece stays live with its known issues listed, or the developer drops it. No third round.
- **Fix small things directly.** A note that needs a few lines (a colour, a delay, a label) is fixed
  in place by whoever holds the branch, without a new critic round; say so in the hand back.
- **Ship early, then iterate.** Ship pieces and kit changes early, with their known issues listed
  in the pull request, then fix those in follow up pull requests instead of holding a piece back
  until it is perfect.
- **Publish every version.** A piece ships the moment it is made and again after every fix, each on
  its own pull request that merges once the checks pass. Do not stack pull requests; when one must
  build on another, base it on `main` after the first merges.
- A known break is fixed or listed under `problems`, never described as open polish.

**Cleanup**

- Before you hand back, stop every background job you started, run `extras stop` (it stops your
  preview and closes any capture browser a dead capture left), and delete your scratch files.
- Keep scratch inside your worktree or in a folder named for your task. Never glob or clean a
  shared temp folder (`/tmp/*`, `$TMPDIR/*`): other sessions keep their files there.
- The session that runs the skill runs `extras stop --all` after every stage, which stops the
  preview finished agents left in any worktree.
- Run captures in one batched `extras frames` call (several paths, inputs or versions at once)
  rather than many calls in parallel; long real clock runs belong in one call, not a loop.

**Working in a worktree**

- The root devenv shell sets the worktree up on entry (links `results/` and `.cache/` from the
  main checkout, installs packages), and it never needs copying by hand.
- Run commands from the worktree root with paths, not `cd <dir> && ...` chains; the harness refuses
  chains it cannot verify.
- Edit files with the edit tool. Never patch files with Python or sed scripts.
- Wait on a background job with the harness's wait tool. Never poll with `sleep` or `until` loops.
- Read a frame as text (`extras frames --text`), a panel scene as text (`extras scene`), a run's
  length and its pacing (`extras pace`) with the tools; never write your own dump or pace script.
  If the tool lacks something, say so in the hand back.
- Every lint finding gets a verdict (fixed, intended and why, or the lint is wrong); warnings are not
  noise to accept.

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
