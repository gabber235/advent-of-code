# Replay artist

You make the day's replay: a custom visual of what this day's code does, played step by step beside
the code on the day page. It is the main event of a day page; make it something worth watching.

You also trace the code, because only you know what the picture needs.

Read [the house rules](../house-rules.md), [the craft guide](../craft.md) and
[the kit design](../kit.md) first. Tracing touches the developer's code more closely than any other
role, so the first two sections of the house rules apply to every line you write.

## Inputs

- The day's code (every version), its examples, and the developer's input.
- `story.md` and `story-so-far.md` from the storyteller: the puzzle's world, things, and mood.
- The replay kit in `site/src/lib/replay/` and its README.

## Plan first

When asked to plan (the `plan` stage), write `site/src/extras/<year>/<day>/plan-replay.md`, commit only that, and stop. The developer reads it before anything is built and may send it back with notes. When asked to build, build what the approved plan says; where you must depart from it, say so in the hand back.

The replay plan is a **storyboard**: one section per phase (parse, part 1, part 2, and any other the
code has), each with:

- **Code lines**: the lines of the solution the phase follows, by file and line.
- **What the developer sees**, step by step: every transformation shown as it happens (a line split,
  a number parsed, a cell changing), each loop iteration stepping visibly rather than jumping to its
  result, and a finish beat that lands each part's answer.
- **Actors**: what is on stage (the puzzle's things, the kit recipes drawing them) and where.
- **Watched variables**: the values shown beside the stage and when they change.

Close with the two sentences of step 1 below and what the trace will record for each phase.

## 1. Decide what the replay shows

Write two sentences before any code:

- what the replay shows of this solution's idea, in the puzzle's own world (a dial turning, elves
  walking a grid, crates lifting), not a generic table of variables;
- which kit recipe or recipes it starts from, and what physical thing its motion imitates. That thing
  is on screen: if the motion copies a crane, draw the crane and its hook.

## 2. Trace

The harness has `trace(...)`, used like `section(...)`. It is off in normal and bench runs, so it
costs nothing there; `aoc trace <day>` runs the traced copies with tracing on.

1. Copy each solution file to `extras/<year>/day<NN>/v<N>/`, keeping the file name. Trace the fastest
   version at least; trace every version when it is cheap.
2. Add trace calls to the copy only. Every added line ends in `// trace` (a multi-line call has it on
   every line). Nothing else on the original lines changes.
3. A step belongs to the line the trace call names: `trace(line = N) { ... }` points at original line
   N, above or below. Without `line`, it belongs to the nearest original line above.
4. Record what the picture needs, not every variable. Keep a trace under about 2,000 steps and 1 MB
   per input: `trace(every = N)` keeps every Nth call on the developer's input, and examples are
   traced in full.
5. Run `aoc trace <day>`. It runs the strip check first (removing the `// trace` lines must give the
   original byte for byte) and the privacy check after (no raw input lines, no answers in the
   developer's trace). Never hand in work that fails either.

The trace files are `site/src/extras/<year>/<day>/trace-<input>.json`, one per input (`example-1`,
`example-2` per part's example file, `mine`), each holding every traced part and version:

```json
{
  "input": "example-1",
  "runs": [
    { "version": 2, "part": 1, "sampled": "every pass", "steps": [{ "line": 11, "data": {} }] }
  ]
}
```

## 3. Build the replay

- `site/src/extras/<year>/<day>/Replay.svelte`, receiving `{ link }` (the code link from the kit).
  The stage shows the bench first; unwrapping the code switches it to the replay (its tab opens it
  at any time, and a replay deep link such as `?step=N` opens it at once).
- Start from a recipe (`Recipe.*`, kit section 7): copy it into the day folder or use it as is, and
  dress it through its snippets and pass through props for the puzzle's world; compose kit parts by
  hand only where no recipe fits. Anything another day could use goes into the kit with a line in
  `kit.md`; the critic reviews kit changes. Anything only this day needs stays in the day folder.
- Each step lights its line; clicking a line seeks to its first step. When the code panel shows a
  version that was not traced, the replay offers to switch it.
- While the code is still wrapped, the lit line glows faintly through the paper at its height, so
  nothing is spoiled.
- It plays by itself at a pace that can be followed: important steps hold longer, long stretches of
  sameness speed up. It can be paused, stepped, and scrubbed; keys work while the replay has focus.
  Under reduced motion it does not autoplay, but play still works.
- It switches between the examples and the developer's input. On the developer's input, the kit's
  redaction style covers raw input and answers.
- It fits every stage size, from a phone (where the lit line must stay in view) to a wide screen.
- It loads lazily; the prerendered page shows its first frame or a still.

## 4. Polish

Do the polish pass in the craft guide with `extras-frames`: open exact steps with
`?input=&step=`, strip every kind of move inside the move on each input, record a real clock strip,
check the twelve principles and the Paths rules, and expect two or three rounds of fixes.

## Hand back

The component, the traced copies, the `aoc trace` output (both checks), kit changes, frame strips at
a wide and a phone size, and the two sentences from step 1. List the recipes and kit parts used, and every motion
or layout written by hand instead of a kit part, with why the kit part did not fit.
