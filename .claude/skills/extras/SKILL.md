---
name: extras
description: Make a solved Advent of Code day its site extras (story, replay, emblem, unwrap, comic panel scene) with the developer reviewing plans and the built pieces before anything ships. Use when the developer runs `/extras <day>` or `aoc extras <day>`, or asks to make, redo or review a day's extras.
argument-hint: "<day> [pieces: replay, emblem, unwrap, scene]"
---

# Extras

Makes one day's site extras together with the developer. The `day-extras` workflow
(`.claude/workflows/day-extras.js`) does the agent work, one **stage** per call; this skill runs the
stages and stops at two checkpoints where the developer looks and gives feedback. Nothing ships until
they approve. The flow and the briefs are in `docs/extras/README.md`.

## Args

- **day**: the day number. The year is the newest year folder with a `days/` directory (today `2026`).
- **pieces** (optional): only these of `replay`, `emblem`, `unwrap`, `scene`. Default: all four.

Names used below: `DD` is the day with two digits, `base` is `extras/<year>-<DD>`, the story branch is
`<base>-story`, a plan branch is `<base>-<piece>-plan`, a piece branch is `<base>-<piece>` (the scene's is `<base>-scene`), and the
day folder is `site/src/extras/<year>/<day>/`.

## Talking to the developer

Follow the repository's rules for the developer: lead with where things stand, rendered pages over text
(`html_render` in T3 Code, otherwise a Markdown table), short bullets, one idea per block, no dash
used as punctuation in prose. Say what each piece is the first time it comes up. Every checkpoint waits
for their answer; silence is not approval.

## Running a stage

Call the Workflow tool with `name: "day-extras"` and `args`:

| Stage | args | Hands back |
| --- | --- | --- |
| story | `{ year, day, stage: "story" }` | `story` (branch, idea) |
| plan | `{ year, day, stage: "plan", pieces? }` | `plans`: per piece its branch, path, idea, questions |
| plan, revise | `{ year, day, stage: "plan", feedback: { <piece>: notes } }` | the revised plans |
| build | `{ year, day, stage: "build", plans: { <piece>: path } }` | `pieces`: branch, commit, idea, critic verdict, evidence, postmortem |
| fix | `{ year, day, stage: "fix", feedback: { <piece>: notes } }` | `pieces`, after one critic round |
| ship | `{ year, day, stage: "ship", pieces?, summary? }` | `shipped`: PR URL, branch, checks |

Each stage reads only branches, so any stage can run in a later turn or session. The workflow runs in
the background; wait for its notification, then continue here.

After every stage, follow "Working fast" in `docs/extras/README.md`: check for leftover servers and
browsers (`pgrep -fl "vite preview|chrom"`) and stop the ones finished agents left, and collect every
piece's `later` list for the developer instead of acting on it. A piece handed back `blocked` goes to
the developer right away, with what the agent needs; do not review it or work around the blocker.

## Flow

### 1. Story

- `git branch --list <base>-story`. If it exists, reuse it and say so.
- When the day already has `story.md` on the current branch (a redo), make the story branch from it: `git branch <base>-story`.
- Otherwise run the **story** stage.
- The story is not a checkpoint: it is never shown on the site, only the brief the artists work from.
  Do not stop to ask about it. Go straight on to the plans, where it heads the page.

### 2. Checkpoint 1: plans

Run the **plan** stage. Each artist writes `plan-<piece>.md` on its plan branch; nothing is built.

Read every plan (`git show <plan branch>:<path>`) and render one page for all of them:

- **Story** first: its title and the retold story in a few lines. The developer approves it together
  with the plans; notes on it go back to the storyteller, and the plans that depend on it are revised.
- **Replay**: the storyboard as a table per phase (parse, part 1, part 2, each return): the code lines
  it follows, what the developer sees step by step, the actors on stage and where they come from, the
  watched variables by their names in the code, and what changes on the developer's input. Check it
  against the replay brief's storyboard rules and point out any phase that breaks one: a working line
  with no step of its own, a transformation that jumps to its result instead of going item by item, a
  loop pass that moves nothing, a part with no finish beat, an actor that vanishes and comes back
  instead of moving, a derived value on the developer's input that would give away an answer.
- **Emblem, unwrap**: the idea in a sentence and the rough sketch.
- **Scene**: the mechanism in a sentence, the twist the hover reveals in another, the made up map, and
  the tries of each loop. Check that it draws nothing from the puzzle input.
- The artists' open **questions**, as choices.

Ask for feedback. For each piece with notes, run **plan, revise** with those notes and show the new
version. Repeat until the developer approves every plan.

Then commit the approved plans on the story branch, without checking anything out (the developer's
checkout stays as it is):

```sh
story=<base>-story
old=$(git rev-parse "$story")
export GIT_INDEX_FILE=$(mktemp -u)
git read-tree "$story"
for piece in <approved pieces>; do
  path=site/src/extras/<year>/<day>/plan-$piece.md
  blob=$(git rev-parse "<base>-$piece-plan:$path")
  git update-index --add --cacheinfo 100644,"$blob","$path"
done
commit=$(git commit-tree "$(git write-tree)" -p "$old" -m "extras(<year>-<DD>): approved plans")
git update-ref "refs/heads/$story" "$commit" "$old"
rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
```

Delete the plan branches once the commit is in (`git branch -D <base>-<piece>-plan`).

### 3. Build

Run the **build** stage with `plans` mapping each approved piece to its path. Critics review each piece
up to two rounds; a piece that still fails gets an analyst's postmortem. Nothing ships yet.

### 4. Checkpoint 2: review

Merge the story branch and the built piece branches into one throwaway commit, again without a checkout,
and serve it from the session scratchpad:

```sh
review=$(git rev-parse <base>-story)
for b in <piece branches>; do
  tree=$(git merge-tree --write-tree "$review" "$b") || { echo "conflict with $b"; break; }
  review=$(git commit-tree "$tree" -p "$review" -p "$b" -m review)
done
dir=<scratchpad>/extras-review-<DD>; trash "$dir" 2>/dev/null; mkdir -p "$dir"
git archive "$review" | tar -x -C "$dir"
port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("", 0)); print(s.getsockname()[1])')
cd "$dir/site" && bun install && bun run build && bunx vite preview --port "$port"
```

Run the preview in the background and never on port 4179 (the makers' and critics' default). On a merge
conflict, stop and show it to the developer.

Render a page with, per piece: the critic's verdict and notes, any postmortem's top recommendations, and
links:

- day page: `http://localhost:<port>/<year>/<day>`
- replay playing from the start: `http://localhost:<port>/<year>/<day>?input=example-1`, one link per
  input (`example-N`, `mine`)
- replay at a moment: `http://localhost:<port>/<year>/<day>?step=<N>&input=example-1`, with a few `N`
  for the phases in the storyboard
- scene: `http://localhost:<port>/kit/scene?year=<year>&day=<day>` (idle and hovered, at a desktop and a
  phone panel size), and the day's panel on the comic page `http://localhost:<port>/<year>`
- emblem: the seal on the day's panel on `http://localhost:<port>/<year>`

Ask for feedback per piece. Run **fix** with `feedback: { <piece>: notes }` for the pieces with notes,
rebuild the review commit, restart the preview, and show the result. At most two fix rounds per piece:
after the second, ask the developer to ship it with its known issues listed or to drop it. A note of a
few lines (a colour, a delay, a label) you fix yourself on the piece branch instead of running **fix**.
A piece the developer drops stays out of the ship. Ship each approved piece right away (step 5 with
`pieces: [<piece>]`); never hold it back for a piece still in review.

### 5. Ship

Only after the developer approves. Stop the preview and delete its scratch folder. Run **ship** with
`pieces` set to the approved pieces and `summary` holding, per piece, its idea, the critic's verdict and
the developer's approval. Hand the developer the PR link. The workflow pushes `<base>` and opens the PR;
it never merges.

## Redoing one piece later

`/extras <day> replay` runs the same flow for that piece only: reuse the story branch, plan, build,
review, then ship with `pieces: ["replay"]`.
