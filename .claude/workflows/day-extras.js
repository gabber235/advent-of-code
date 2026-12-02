export const meta = {
  name: 'day-extras',
  description: 'Make a solved day its story, replay, emblem, unwrap and year story beat, reviewed, on a branch with a PR',
  whenToUse: 'After both parts of an Advent of Code day pass. Args: { year, day, pieces?, story? }; pieces redoes only some (replay, emblem, unwrap, story), story reuses an existing story branch.',
  phases: [
    { title: 'Story', detail: 'storyteller retells the puzzle for the artists' },
    { title: 'Make', detail: 'replay, emblem, unwrap and story artists, each in its own worktree' },
    { title: 'Review', detail: 'a critic per piece, at most two rounds of fixes' },
    { title: 'Analyse', detail: 'an analyst dissects every piece that still fails, with recommendations' },
    { title: 'Ship', detail: 'merge the pieces, run the checks, open the pull request' },
  ],
}

// The briefs live in docs/extras/. Every agent reads the house rules and the craft guide plus its
// own role brief; this script only says which piece, which day, and where the work goes.

const { year, day, pieces: only, story: storyBranch } = args ?? {}
if (!year || !day) throw new Error('day-extras needs args { year, day }')
const DD = String(day).padStart(2, '0')
const base = `extras/${year}-${DD}`
const ROUNDS = 2

const common = `Day: ${year} day ${day}. Read docs/extras/README.md, docs/extras/house-rules.md, docs/extras/craft.md and docs/extras/tools.md first; they hold the rules every agent follows. Watch and record with \`extras-frames\` only; never write your own capture script. No agent attribution in commits.`

// A piece's branch is never left checked out, so every round's fresh worktree can pick it up: each agent
// works on a detached HEAD from the commit it is given and, when done, points the branch at its commit.
const onBranch = (branch, from) =>
  `Run \`git checkout --detach ${from}\` in your worktree and work there. When done, commit, run \`git branch -f ${branch} HEAD\`, and hand back that branch and the commit's full SHA.`

const ALL = [
  { key: 'replay', brief: 'docs/extras/roles/replay.md', also: 'docs/extras/kit.md and site/src/lib/replay/README.md' },
  { key: 'emblem', brief: 'docs/extras/roles/emblem.md', also: 'the emblems of earlier days in site/src/extras/' + year + '/' },
  { key: 'unwrap', brief: 'docs/extras/roles/unwrap.md', also: 'the default unwrap in site/src/lib/components/Code.svelte' },
  { key: 'story', brief: 'docs/extras/roles/story.md', also: 'the earlier beats in site/src/extras/' + year + '/story/ and site/src/lib/replay/surface/beat.ts' },
]
const PIECES = only ? ALL.filter((p) => only.includes(p.key)) : ALL
if (!PIECES.length) throw new Error(`no pieces match ${JSON.stringify(only)}`)

const HANDBACK = {
  type: 'object',
  properties: {
    branch: { type: 'string', description: 'the branch the work is committed on' },
    commit: { type: 'string' },
    idea: { type: 'string', description: 'the one or two sentences the brief asks for' },
    evidence: { type: 'array', items: { type: 'string' }, description: 'paths to frame strips, screenshots, check output' },
    problems: { type: 'string', description: 'anything unfinished or uncertain; empty when none' },
  },
  required: ['branch', 'commit', 'idea', 'evidence', 'problems'],
}

const POSTMORTEM = {
  type: 'object',
  properties: {
    path: { type: 'string', description: 'the postmortem file, committed on the piece branch' },
    commit: { type: 'string' },
    top: { type: 'array', items: { type: 'string' }, maxItems: 3, description: 'the top recommendations, one line each' },
  },
  required: ['path', 'commit', 'top'],
}

const VERDICT = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    notes: { type: 'array', items: { type: 'string' }, maxItems: 5, description: 'must fix, most important first; each names the frame or step, what is wrong, and which rule' },
    also: { type: 'array', items: { type: 'string' }, description: 'every other problem seen, one line each' },
    evidence: { type: 'array', items: { type: 'string' } },
  },
  required: ['pass', 'notes', 'evidence'],
}

phase('Story')
const story = storyBranch
  ? { branch: storyBranch, commit: storyBranch, idea: `reused from ${storyBranch}`, evidence: [], problems: '' }
  : await agent(
      `${common}
You are the storyteller. Follow docs/extras/roles/storyteller.md. If .cache/puzzles/${year}/${day}.html is missing, fetch https://adventofcode.com/${year}/day/${day} with the developer's session (AOC_SESSION from SecretSpec, as the harness's Download.kt does) into it. Commit story.md and story-so-far.md on a new branch ${base}-story from the current branch.`,
      { label: 'storyteller', phase: 'Story', schema: HANDBACK, isolation: 'worktree' },
    )
if (!story) throw new Error('the storyteller did not finish; nothing else can start without the story')
log(`story: ${story.idea}`)

const results = await pipeline(
  PIECES,
  (piece) =>
    agent(
      `${common}
You are the ${piece.key} artist. Follow ${piece.brief}. Also read ${piece.also}.
Start from ${story.branch} (it holds today's story.md). ${onBranch(`${base}-${piece.key}`, story.branch)} Work only on the files your brief names.`,
      { label: `make:${piece.key}`, phase: 'Make', schema: HANDBACK, isolation: 'worktree' },
    ),
  async (made, piece) => {
    if (!made) return { piece: piece.key, made: null, verdict: null, trail: [] }
    let current = made
    const trail = [{ made }]
    for (let round = 1; round <= ROUNDS; round++) {
      const verdict = await agent(
        `${common}
You are the critic for the ${piece.key}, round ${round} of ${ROUNDS}. Follow docs/extras/roles/critic.md and judge it against ${piece.brief}. Run \`git checkout --detach ${current.commit}\` in your worktree and review it as a stranger; commit nothing. The maker says: ${current.idea}. Open problems it reported: ${current.problems || 'none'}.${round > 1 ? `\nFirst check each note of the round before, fixed or not:\n${JSON.stringify(trail.at(-2)?.verdict ?? null)}` : ''}`,
        { label: `review:${piece.key}:${round}`, phase: 'Review', schema: VERDICT, isolation: 'worktree' },
      )
      if (!verdict) return { piece: piece.key, made: current, verdict: null, trail }
      trail[trail.length - 1].verdict = verdict
      if (verdict.pass || round === ROUNDS) return { piece: piece.key, made: current, verdict, trail }
      const fixed = await agent(
        `${common}
You are the ${piece.key} artist again. Follow ${piece.brief}. ${onBranch(current.branch, current.commit)}
Fix these must fix notes, most important first, then the also seen list. Answer each note with the check that proves the fix against its rule, as docs/extras/README.md asks:
${verdict.notes.map((n, i) => `${i + 1}. ${n}`).join('\n')}
Also seen:
${(verdict.also ?? []).map((n) => `- ${n}`).join('\n') || '- none'}`,
        { label: `fix:${piece.key}:${round}`, phase: 'Make', schema: HANDBACK, isolation: 'worktree' },
      )
      if (!fixed) return { piece: piece.key, made: current, verdict, trail }
      current = fixed
      trail.push({ made: fixed })
    }
  },
  async (reviewed, piece) => {
    if (!reviewed?.made || reviewed.verdict?.pass) return reviewed
    // It still fails: find out why, so the briefs, kit, tools or workflow get better.
    const postmortem = await agent(
      `${common}
You are the analyst for the ${piece.key}, which failed review. Follow docs/extras/roles/analyst.md. ${onBranch(reviewed.made.branch, reviewed.made.commit)} Its history holds the first version and every fix. The rounds, in order, with what the maker said and what the critic found:
${JSON.stringify(reviewed.trail)}`,
      { label: `analyse:${piece.key}`, phase: 'Analyse', schema: POSTMORTEM, isolation: 'worktree' },
    )
    return { ...reviewed, postmortem }
  },
)

const done = results.filter(Boolean)
for (const r of done) log(`${r.piece}: ${r.verdict?.pass ? 'passed review' : r.made ? 'failed review, analysed' : 'not made'}`)
// Only passing pieces land; a failing one keeps the site's default until it is redone. Its postmortem
// lands either way, so the lesson is not lost.
const landing = done.filter((r) => r.verdict?.pass)
const postmortems = done.filter((r) => r.postmortem)

phase('Ship')
const shipped = await agent(
  `${common}
You ship the day's extras. Create branch ${base} from the current branch, then merge: ${story.branch}${landing
    .map((r) => `, ${r.made.branch}`)
    .join('')}. Pieces that failed review do not land; from their branches take only the postmortem files: ${postmortems
    .map((r) => `${r.postmortem.path} from ${r.made.branch}`)
    .join('; ') || 'none'}. Resolve conflicts only in shared kit files (README lines, barrels), keeping every side. From site/ run \`devenv shell -- site-test\` and \`devenv shell -- site-build\`; from ${year}/ run \`devenv shell -- aoc test\` when the year has that harness. Stop and report on a failing check; never weaken a check.
Push ${base} and open a pull request against the current branch titled "Extras for ${year} day ${day}". Its body: one short section per piece with its idea, the critic's verdict and notes, and links to the evidence; say plainly which pieces did not pass review, that they keep the site's default for now, and link their postmortems with the top recommendations. If the push fails, stop and report; never switch remotes or protocols. No agent attribution.
Verdicts: ${JSON.stringify(done.map((r) => ({ piece: r.piece, idea: r.made?.idea ?? null, pass: r.verdict?.pass ?? false, notes: r.verdict?.notes ?? [], also: r.verdict?.also ?? [], postmortem: r.postmortem ?? null, evidence: [...(r.made?.evidence ?? []), ...(r.verdict?.evidence ?? [])] })))}`,
  {
    label: 'ship',
    phase: 'Ship',
    schema: {
      type: 'object',
      properties: { pr: { type: 'string' }, branch: { type: 'string' }, checks: { type: 'string' } },
      required: ['pr', 'branch', 'checks'],
    },
  },
)

return {
  story: story.idea,
  pieces: done.map((r) => ({ piece: r.piece, pass: r.verdict?.pass ?? false, postmortem: r.postmortem?.path ?? null, top: r.postmortem?.top ?? [] })),
  shipped,
}
