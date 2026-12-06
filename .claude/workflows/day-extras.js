export const meta = {
  name: 'day-extras',
  description: 'Make a solved day its story, replay, emblem, unwrap and comic panel scene, in stages the extras skill runs with the developer reviewing between them',
  whenToUse:
    'Run by the extras skill (.claude/skills/extras/), one stage per call. Args: { year, day, stage?, pieces?, story?, plans?, feedback?, summary? }. stage is story, plan, build, fix or ship; without it the whole run goes unattended as before. See docs/extras/README.md.',
  phases: [
    { title: 'Story', detail: 'storyteller retells the puzzle for the artists' },
    { title: 'Plan', detail: 'each artist writes its plan for the developer to approve' },
    { title: 'Make', detail: 'replay, emblem, unwrap and scene artists, each in its own worktree' },
    { title: 'Review', detail: 'a critic per piece, at most two rounds of fixes' },
    { title: 'Analyse', detail: 'an analyst dissects every piece that still fails, with recommendations' },
    { title: 'Ship', detail: 'merge the pieces, run the checks, open the pull request' },
  ],
}

// The briefs live in docs/extras/. Every agent reads the house rules and the craft guide plus its
// own role brief; this script only says which piece, which day, and where the work goes.
//
// Stages (args.stage), each a separate call so the developer can review between them. Every stage
// starts from branches, never from an earlier call's memory:
//   story  the storyteller writes story.md on extras/<year>-<dd>-story.
//   plan   each artist writes plan-<piece>.md on extras/<year>-<dd>-<piece>-plan and hands back its
//          path. With feedback ({ <piece>: notes }) the named artists revise their plan instead.
//   build  each artist builds from its approved plan (plans: { <piece>: path } on the story branch)
//          on extras/<year>-<dd>-<piece>, then critic rounds and an analyst for failures. No ship.
//   fix    feedback ({ <piece>: notes }): each named artist fixes its piece branch, then one critic round.
//   ship   merges the story branch and the piece branches into extras/<year>-<dd> and opens the PR.
// Without a stage the whole run goes unattended: story (or the story arg), make, review, analyse, ship.

const { year, day, stage = 'all', pieces: only, story: storyArg, plans, feedback, summary } = args ?? {}
if (!year || !day) throw new Error('day-extras needs args { year, day }')
const STAGES = ['all', 'story', 'plan', 'build', 'fix', 'ship']
if (!STAGES.includes(stage)) throw new Error(`stage must be one of ${STAGES.join(', ')}, not ${stage}`)
const DD = String(day).padStart(2, '0')
const base = `extras/${year}-${DD}`
const storyBranch = storyArg ?? `${base}-story`
const dayDir = `site/src/extras/${year}/${day}`
const ROUNDS = 2

const common = `Day: ${year} day ${day}. Read docs/extras/README.md (above all "Working fast"), docs/extras/house-rules.md, docs/extras/craft.md and docs/extras/tools.md first; they hold the rules every agent follows. Your shell does not load the devenv by itself: run every repo tool through it from your worktree root, as \`devenv shell -- <command>\` (for example \`devenv shell -- extras help\`, \`devenv shell -- site-test\`). Run \`devenv shell -- true\` first: entering the shell sets your worktree up (links results/ and .cache/, installs packages); never copy those by hand. Watch and record with \`extras\` only (\`extras help\` lists every command: frames, scene, pace, image, serve); never write your own capture, dump or pace script. Watch a replay playing in short windows (tools.md, "Playing windows"), never whole runs of every input in one call: such a capture outlasts your time, and a fix nobody saw on screen is not done. Edit with the edit tool, never Python or sed patches; wait on background jobs with the harness wait tool, never sleep loops. Keep scratch in your worktree or a folder named for your task; never glob or clean a shared temp folder. Before you hand back, stop every background job you started and run \`extras stop\`. No agent attribution in commits.`

// A piece's branch is never left checked out, so every round's fresh worktree can pick it up: each agent
// works on a detached HEAD from the commit it is given and, when done, points the branch at its commit.
// branch -f, since no branch is ever checked out; the worktree isolation guard refused update-ref.
const onBranch = (branch, from) =>
  `Run \`git checkout --detach ${from}\` in your worktree and work there. When done, commit, run \`git branch -f ${branch} HEAD\` (if the harness or git refuses, leave the branch alone and say so in problems; the commit SHA is enough, the orchestrator moves the branch), and hand back that branch and the commit's full SHA.`

const ALL = [
  { key: 'replay', brief: 'docs/extras/roles/replay.md', also: 'docs/extras/kit.md, site/src/lib/replay/README.md and the worked example in site/src/extras/2026/2/ (staging.ts, Replay.svelte, extras/2026/day02/v1/Day02.kt)' },
  { key: 'emblem', brief: 'docs/extras/roles/emblem.md', also: 'the emblems of earlier days in site/src/extras/' + year + '/' },
  { key: 'unwrap', brief: 'docs/extras/roles/unwrap.md', also: 'the default unwrap in site/src/lib/components/Code.svelte' },
  { key: 'scene', brief: 'docs/extras/roles/scene.md', also: 'site/src/lib/scene.ts, the worked example in site/src/extras/2026/3/scene.ts and panel.json, and the scenes of earlier days in site/src/extras/' + year + '/' },
]
// Which pieces a stage works on: the pieces arg, else the keys of feedback or plans, else all four.
const named = only ?? (feedback && Object.keys(feedback)) ?? (stage === 'build' && plans && Object.keys(plans)) ?? null
const PIECES = named ? ALL.filter((p) => named.includes(p.key)) : ALL
if (!PIECES.length) throw new Error(`no pieces match ${JSON.stringify(named)}`)
const pieceBranch = (piece) => `${base}-${piece.key}`
const planBranch = (piece) => `${base}-${piece.key}-plan`
const planPath = (piece) => plans?.[piece.key] ?? `${dayDir}/plan-${piece.key}.md`

const HANDBACK = {
  type: 'object',
  properties: {
    branch: { type: 'string', description: 'the branch the work is committed on' },
    commit: { type: 'string' },
    idea: { type: 'string', description: 'the one or two sentences the brief asks for' },
    evidence: { type: 'array', items: { type: 'string' }, description: 'paths to frame strips, screenshots, check output' },
    problems: { type: 'string', description: 'every known break that is not fixed, plainly; empty when none' },
    later: { type: 'array', items: { type: 'string' }, description: 'ideas and problems outside this piece or this round, one line each; scope stays frozen' },
    blocked: { type: 'string', description: 'set when you stopped early because something outside your piece (a tool, the kit, the setup, a rule conflict) must be fixed first: what broke, what you tried, and what you need; empty otherwise' },
  },
  required: ['branch', 'commit', 'idea', 'evidence', 'problems'],
}

const PLAN = {
  type: 'object',
  properties: {
    branch: { type: 'string', description: 'the plan branch' },
    commit: { type: 'string' },
    path: { type: 'string', description: `the plan file, ${dayDir}/plan-<piece>.md` },
    idea: { type: 'string', description: 'the plan in one or two sentences' },
    questions: { type: 'string', description: 'choices the developer should make; empty when none' },
  },
  required: ['branch', 'commit', 'path', 'idea', 'questions'],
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

// In a staged run the plans are approved and committed on the story branch; in an unattended run there are none.
const followPlan = (piece) =>
  stage === 'all' ? '' : ` Build what the approved plan at ${planPath(piece)} describes; the developer approved it. Where you must depart from it, say so in problems.`

async function writeStory() {
  phase('Story')
  return agent(
    `${common}
You are the storyteller. Follow docs/extras/roles/storyteller.md. If .cache/puzzles/${year}/${day}.html is missing, fetch https://adventofcode.com/${year}/day/${day} with the developer's session (AOC_SESSION from SecretSpec, as the harness's Download.kt does) into it. Commit story.md and story-so-far.md on a new branch ${storyBranch} from the current branch.`,
    { label: 'storyteller', phase: 'Story', schema: HANDBACK, isolation: 'worktree' },
  )
}

async function writePlans() {
  phase('Plan')
  return parallel(
    PIECES.map((piece) => () => {
      const notes = feedback?.[piece.key]
      const task = notes
        ? `The developer read your plan on ${planBranch(piece)} and asks for changes. ${onBranch(planBranch(piece), planBranch(piece))} Revise ${dayDir}/plan-${piece.key}.md to answer every note, and say in idea what changed:\n${notes}`
        : `Start from ${storyBranch} (it holds today's story.md). ${onBranch(planBranch(piece), storyBranch)}`
      return agent(
        `${common}
You are the ${piece.key} artist, planning only. Follow the "Plan first" section of ${piece.brief}, and read the rest of it and ${piece.also} so the plan is buildable. Write ${dayDir}/plan-${piece.key}.md and nothing else; build nothing yet. The developer reads it before anything is built, so make it concrete and short. If the plan needs a kit part or tool that does not exist, say so under questions, so the developer can decide before the build starts.
${task}`,
        { label: `plan:${piece.key}`, phase: 'Plan', schema: PLAN, isolation: 'worktree' },
      ).then((plan) => plan && { piece: piece.key, ...plan })
    }),
  )
}

// One piece through critic rounds: returns { piece, made, verdict, trail }.
async function review(piece, made, rounds, earlier = null) {
  let current = made
  const trail = [{ made }]
  for (let round = 1; round <= rounds; round++) {
    const before = round > 1 ? trail.at(-2)?.verdict : earlier
    const verdict = await agent(
      `${common}
You are the critic for the ${piece.key}, round ${round} of ${rounds}. Follow docs/extras/roles/critic.md and judge it against ${piece.brief}${stage === 'all' ? '' : ` and the approved plan at ${planPath(piece)}`}. Run \`git checkout --detach ${current.commit}\` in your worktree and review it as a stranger; commit nothing. The maker says: ${current.idea}. Open problems it reported: ${current.problems || 'none'}.${before ? `\nFirst check each note of the round before, fixed or not:\n${JSON.stringify(before)}` : ''}`,
      { label: `review:${piece.key}:${round}`, phase: 'Review', schema: VERDICT, isolation: 'worktree' },
    )
    if (!verdict) return { piece: piece.key, made: current, verdict: null, trail }
    trail[trail.length - 1].verdict = verdict
    if (verdict.pass || round === rounds) return { piece: piece.key, made: current, verdict, trail }
    const fixed = await fix(piece, current, verdict.notes, verdict.also ?? [], `fix:${piece.key}:${round}`)
    if (!fixed) return { piece: piece.key, made: current, verdict, trail }
    if (fixed.blocked) return { piece: piece.key, made: fixed, verdict, trail: [...trail, { made: fixed }] }
    current = fixed
    trail.push({ made: fixed })
  }
}

function fix(piece, current, notes, also, label, from = 'critic') {
  return agent(
    `${common}
You are the ${piece.key} artist again. Follow ${piece.brief}.${followPlan(piece)} ${onBranch(current.branch, current.commit)}
Fix these ${from === 'developer' ? 'notes from the developer, who reviewed the built piece' : 'must fix notes'}, most important first${also.length ? ', then the also seen list' : ''}. Answer each note${also.length ? ' and each also seen line' : ''} with the check that proves the fix against its rule, as docs/extras/README.md asks. Before you hand back, rerun the checks of every earlier note so a fix does not break one that was already fixed. Touch nothing the notes do not ask for:
${notes.map((n, i) => `${i + 1}. ${n}`).join('\n')}${also.length ? `\nAlso seen:\n${also.map((n) => `- ${n}`).join('\n')}` : ''}`,
    { label, phase: 'Make', schema: HANDBACK, isolation: 'worktree' },
  )
}

async function analyse(piece, reviewed) {
  if (!reviewed?.made || reviewed.verdict?.pass) return reviewed
  // It still fails: find out why, so the briefs, kit, tools or workflow get better.
  const postmortem = await agent(
    `${common}
You are the analyst for the ${piece.key}, which failed review. Follow docs/extras/roles/analyst.md. ${onBranch(reviewed.made.branch, reviewed.made.commit)} Its history holds the first version and every fix. The rounds, in order, with what the maker said and what the critic found:
${JSON.stringify(reviewed.trail)}`,
    { label: `analyse:${piece.key}`, phase: 'Analyse', schema: POSTMORTEM, isolation: 'worktree' },
  )
  return { ...reviewed, postmortem }
}

async function build(story) {
  const results = await pipeline(
    PIECES,
    (piece) =>
      agent(
        `${common}
You are the ${piece.key} artist. Follow ${piece.brief}. Also read ${piece.also}.${followPlan(piece)}
Start from ${story} (it holds today's story.md${stage === 'all' ? '' : ' and the approved plans'}). ${onBranch(pieceBranch(piece), story)} Work only on the files your brief names.`,
        { label: `make:${piece.key}`, phase: 'Make', schema: HANDBACK, isolation: 'worktree' },
      ),
    // A blocked maker goes straight back to the developer: reviewing half built work wastes a round.
    (made, piece) =>
      !made ? { piece: piece.key, made: null, verdict: null, trail: [] }
      : made.blocked ? { piece: piece.key, made, verdict: null, trail: [{ made }] }
      : review(piece, made, ROUNDS),
    (reviewed, piece) => analyse(piece, reviewed),
  )
  const done = results.filter(Boolean)
  for (const r of done) log(`${r.piece}: ${r.verdict?.pass ? 'passed review' : r.made ? 'failed review, analysed' : 'not made'}`)
  return done
}

// What a staged call hands back about a piece, so the skill can show it and call the next stage.
const report = (r) => ({
  piece: r.piece,
  branch: r.made?.branch ?? null,
  commit: r.made?.commit ?? null,
  idea: r.made?.idea ?? null,
  problems: r.made?.problems ?? '',
  later: r.trail?.flatMap((t) => t.made?.later ?? []) ?? [],
  blocked: r.made?.blocked ?? '',
  pass: r.verdict?.pass ?? false,
  notes: r.verdict?.notes ?? [],
  also: r.verdict?.also ?? [],
  evidence: [...(r.made?.evidence ?? []), ...(r.verdict?.evidence ?? [])],
  postmortem: r.postmortem?.path ?? null,
  top: r.postmortem?.top ?? [],
})

async function ship(story, landing, postmortems, body) {
  phase('Ship')
  // Pieces ship one by one as the developer approves them, so each ship needs its own branch.
  const shipBranch = PIECES.length === ALL.length ? base : `${base}-${PIECES.map((p) => p.key).join('-')}-ship`
  return agent(
    `${common}
You ship the day's extras. Fetch origin and create branch ${shipBranch} from origin's default branch (the story may already be there from an earlier ship; merging it again is then a no op), then merge: ${story}${landing.map((b) => `, ${b}`).join('')}. ${
      postmortems.length
        ? `Pieces that failed review do not land; from their branches take only the postmortem files: ${postmortems.join('; ')}.`
        : ''
    } The approved plan-*.md files land with the story as the record of what the developer approved. Resolve conflicts only in shared kit files (README lines, barrels), keeping every side. From site/ run \`devenv shell -- site-test\` and \`devenv shell -- site-build\`; from ${year}/ run \`devenv shell -- aoc test\` when the year has that harness. Stop and report on a failing check; never weaken a check.
Push ${shipBranch} and open a pull request against origin's default branch titled "Extras for ${year} day ${day}${PIECES.length === ALL.length ? '' : `: ${PIECES.map((p) => p.key).join(', ')}`}". Its body: one short section per piece with its idea, the review it got, and links to the evidence; say plainly which pieces did not land, that they keep the site's default for now, and link their postmortems with the top recommendations. If the push fails, stop and report; never switch remotes or protocols. No agent attribution.
What to say about each piece: ${JSON.stringify(body)}`,
    {
      label: 'ship',
      // Its own worktree: it creates and checks out the ship branch, which the shared main checkout must never do.
      isolation: 'worktree',
      phase: 'Ship',
      schema: {
        type: 'object',
        properties: { pr: { type: 'string' }, branch: { type: 'string' }, checks: { type: 'string' } },
        required: ['pr', 'branch', 'checks'],
      },
    },
  )
}

const requireFeedback = () => {
  if (!feedback || !Object.keys(feedback).length) throw new Error(`stage ${stage} needs feedback { <piece>: notes }`)
}

if (stage === 'story') {
  const story = await writeStory()
  if (!story) throw new Error('the storyteller did not finish')
  return { story }
}

if (stage === 'plan') {
  return { plans: (await writePlans()).filter(Boolean) }
}

if (stage === 'build') {
  return { pieces: (await build(storyBranch)).map(report) }
}

if (stage === 'fix') {
  requireFeedback()
  const results = await parallel(
    PIECES.map((piece) => async () => {
      const current = { branch: pieceBranch(piece), commit: pieceBranch(piece) }
      const notes = [].concat(feedback[piece.key])
      const fixed = await fix(piece, current, notes, [], `fix:${piece.key}:developer`, 'developer')
      if (!fixed) return { piece: piece.key, made: null, verdict: null, trail: [] }
      if (fixed.blocked) return { piece: piece.key, made: fixed, verdict: null, trail: [{ made: fixed }] }
      return review(piece, fixed, 1, { from: 'developer', notes })
    }),
  )
  return { pieces: results.filter(Boolean).map(report) }
}

if (stage === 'ship') {
  // The developer approved these pieces; land each one's branch as it stands.
  const landing = PIECES.map(pieceBranch)
  return { shipped: await ship(storyBranch, landing, [], summary ?? PIECES.map((p) => ({ piece: p.key, branch: pieceBranch(p) }))) }
}

// stage 'all': the unattended run. Only passing pieces land; a failing one keeps the site's default
// until it is redone. Its postmortem lands either way, so the lesson is not lost.
const story = storyArg
  ? { branch: storyArg, commit: storyArg, idea: `reused from ${storyArg}`, evidence: [], problems: '' }
  : await writeStory()
if (!story) throw new Error('the storyteller did not finish; nothing else can start without the story')
log(`story: ${story.idea}`)
const done = await build(story.branch)
const landing = done.filter((r) => r.verdict?.pass).map((r) => r.made.branch)
const postmortems = done.filter((r) => r.postmortem).map((r) => `${r.postmortem.path} from ${r.made.branch}`)
const shipped = await ship(story.branch, landing, postmortems, done.map(report))

return {
  story: story.idea,
  pieces: done.map((r) => ({ piece: r.piece, pass: r.verdict?.pass ?? false, postmortem: r.postmortem?.path ?? null, top: r.postmortem?.top ?? [] })),
  shipped,
}
