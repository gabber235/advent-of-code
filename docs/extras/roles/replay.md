# Replay artist

You make the day's replay: a custom visual of what this day's code does, played step by step beside
the code on the day page. It is the main event of a day page; make it something worth watching.

You also trace the code, because only you know what the picture needs.

Read [the house rules](../house-rules.md), [the craft guide](../craft.md) and
[the kit design](../kit.md) first. Tracing touches the developer's code more closely than any other
role, so the first two sections of the house rules apply to every line you write. The
[day 2 postmortem](../postmortems/2026-02-replay.md) shows the mistakes these rules come from.

## What a replay is

A replay shows **the developer's code running**, not the puzzle's algorithm in general. A viewer
follows it with the code beside it and sees, at every step:

- **where the code is**: the lit line walks the code statement by statement, the way a debugger
  steps, and the chapter line names the phase (parse, part 1, part 2, each return);
- **what the code holds**: the important variables by their names in the code (`distance`,
  `current`, `program`), shown in the watch row and changing when the code changes them;
- **what the code does to it**: the data structures on stage, built and changed item by item as the
  lines run.

The stage layer (kit section 8) is built for exactly this, and every replay uses it: a staging script
names the phases, the actors that enter, move and leave, and the variables to watch, and the trace
records the code's values under their names. A recipe or kit part draws each actor.

## Plan first

When asked to plan (the `plan` stage), write `site/src/extras/<year>/<day>/plan-replay.md`, commit only that, and stop. The developer reads it before anything is built and may send it back with notes. When asked to build, build what the approved plan says; where you must depart from it, say so in the hand back.

The replay plan is a **storyboard** that reads like the staging script in prose. One section per
phase, in code order. A phase is a stretch of code with one job: parsing, each part's main loop, each
part's return. Each section has:

- **Code lines**: every line of the solution the phase runs, by file and line. Each line that does
  work gets its own step; a loop body of three statements is three steps per pass, each lighting its
  own line.
- **What the developer sees**, step by step:
  - every transformation item by item as it happens: a `map` shows each element turning into its
    result, a `split` shows the pieces coming apart, a count shows each item landing in its pile;
  - every loop pass moving something visibly (a needle turning, a cell filling, a counter rolling);
    a pass that changes nothing on stage is a pass the storyboard has not drawn yet;
  - a **finish beat** on each return line: the result arrives, holds, and is clearly the end of the
    part.
- **Actors**: what is on stage, which slot it sits in, which actor it is born from (the list is born
  from the input text it was parsed from), and when it leaves. Things that live across phases stay on
  stage and move; they do not vanish and reappear.
- **Watched variables**: the names exactly as in the code, and the line where each changes.
- **On the developer's input**: what changes there. Which details are sampled (`every`), which values
  are redacted, and which derived values would let a reader compute an answer (house rules) and are
  shown as shares or hidden.

Close with the two sentences of step 1 below.

## 1. Decide what the replay shows

Write two sentences before any code:

- what the replay shows of this solution's idea, in the puzzle's own world (a dial turning, elves
  walking a grid, crates lifting), not a generic table of variables;
- which kit recipe or recipes draw the actors, and what physical thing their motion imitates. That
  thing is on screen: if the motion copies a crane, draw the crane and its hook.

## 2. Trace

The harness has `trace(...)`, used like `section(...)`. It is off in normal and bench runs, so it
costs nothing there; `aoc trace <day>` runs the traced copies with tracing on.

1. Copy each solution file to `extras/<year>/day<NN>/v<N>/`, keeping the file name. Trace the fastest
   version at least; trace every version when it is cheap.
2. Add trace calls to the copy only. Every added line ends in `// trace` (a multi-line call has it on
   every line). Nothing else on the original lines changes.
3. A step belongs to the line the trace call names: `trace(line = N) { ... }` points at original line
   N, above or below. Without `line`, it belongs to the nearest original line above.
4. One trace call per storyboard step: each statement the replay steps through gets its own call
   naming its own line, so the lit line walks the code. Record values under **their names in the
   code**, so the watch row reads like the code:

   ```kotlin
   trace(line = 27, every = 20) { mapOf("current.distance(color)" to current.distance(color), "distance" to distance) } // trace
   ```

5. Record what the picture needs, not every variable. Keep a trace under about 2,000 steps and 1 MB
   per input: `trace(every = N)` keeps every Nth call on the developer's input, and examples are
   traced in full. Item by item detail (each character mapped) is for the examples; on the
   developer's input record progress instead (how far the parse got).
6. On the developer's input, record a derived value that would give away an answer as a coarse share
   (percent of the input), never the exact count, and the answer itself as nothing.
7. Run `aoc trace <day>`. It runs the strip check first (removing the `// trace` lines must give the
   original byte for byte) and the privacy check after (no raw input lines, no answers in the
   developer's trace). Never hand in work that fails either.

The trace files are `site/src/extras/<year>/<day>/trace-<input>.json`, one per input (`example-N` for
every example file, `mine`), each holding every traced part and version:

```json
{
  "input": "example-1",
  "runs": [
    { "version": 2, "part": 1, "sampled": "every pass", "steps": [{ "line": 11, "data": {} }] }
  ]
}
```

## 3. Build the replay

- `site/src/extras/<year>/<day>/staging.ts`: the staging script, one `phase` per storyboard section,
  with its part, its lines, its cues (`enter`, `move`, `leave`) and its `watch`. 2026 day 2 is the
  worked example.
- `site/src/extras/<year>/<day>/Replay.svelte`, receiving `{ link }` (the code link from the kit): a
  `StageReplay` with one renderer snippet per actor kind and nothing else. Each renderer draws its
  actor from `view` (its data and its beat `view.t`) with a recipe or kit parts inside.
- The stage times phase changes itself (leavers, then movers, then entrances). A renderer never adds
  its own timers or delays for a phase change; it follows `view.t`.
- Anything another day could use goes into the kit with a line in `kit.md`; the critic reviews kit
  changes. Anything only this day needs stays in the day folder.
- The stage shows the bench first; unwrapping the code switches it to the replay (its tab opens it
  at any time, and a replay deep link such as `?step=N` opens it at once).
- Each step lights its line; clicking a line seeks to its first step. When the code panel shows a
  version that was not traced, the replay offers to switch it.
- While the code is still wrapped, the lit line glows faintly through the paper at its height, so
  nothing is spoiled.
- It plays by itself at a pace that can be followed: important steps hold longer, long stretches of
  sameness speed up, and the pace follows familiarity. The first two or three times a line of code
  runs it plays slowly enough to see what it does; each repeat after that is a little faster, so the
  tenth round of a loop never bores; a line that runs for the first time (a new branch, the next
  part) slows the run down again. The stage layer does this by itself (`kind` in `schedule`, keyed
  by line); a staging script never adds its own pace file or timers. A loop's rounds are marked
  with `round` in the day's `pace` (exported from `staging.ts`), so a few play in full and the rest
  skim in speed ramps the kit fits to the budget; `show` overrides which rounds play in full, and
  `kind` a different key (such as a line and an event kind). When ramps at 50 ms a step still do not
  fit, the kit merges groups of neighbouring steps into beats (`group`, each round by default), each
  beat playing its steps' combined change as one move; nothing is ever faded, dimmed or skipped.
  `site/src/extras/pace.test.ts` fails any input that runs past 60 s, shows a step under 50 ms, has a
  beat under 100 ms or jumps to fast. It can be paused, stepped, and scrubbed; keys work while the replay has focus.
  Under reduced motion it does not autoplay, but play still works.
- It switches between every example and the developer's input. On the developer's input, the kit's
  redaction style covers raw input and answers, and no bar or row of cells lets a reader count a
  hidden value.
- It fits every stage size, from a phone (where the lit line must stay in view) to a wide screen.
- A view that follows something (a camera over a grid, a scrolling tape or listing) keeps it near
  the middle: still while it stays in the middle 60%, then centred again once it leaves (the kit's
  `follow` helpers do this).
- It loads lazily; the prerendered page shows its first frame or a still.

### Length and pace

Three replays in a row failed here: one played at a single speed and dropped its last load
instantly, one example ran six minutes, one squeezed over a thousand steps into 17 ms each so
everything blurred. The rules:

- **Length:** each run plays in roughly 30 to 60 seconds, on every input, examples and the
  developer's input alike. Measure it with `extras pace`.
- **Show the method, not every repeat:** play a few representative rounds in detail (the ones that
  show the method best, not necessarily the first), then play the rest shorter.
- **Never fade or skip:** never plan a fade, a dimmed fast forward or a skip over steps. Every step's
  result lands on screen. Where a run is too long, group a few neighbouring steps into one beat that
  shows their combined change (`group` in the day's `pace`, or one coarser step in the trace), and
  let the beat drop part of an animation (the frame jumping once instead of each pin check), never
  the result. The kit merges groups by itself, at most `JOIN` (3) rounds a beat, when a run would
  not fit otherwise; a run that still does not fit fails the check and the day changes its plan.
- **Fewer steps, not faster steps:** when the first rounds are already too slow, record repeats at a
  coarser level in the trace (one step per round instead of one per item). Squeezing every step
  into a few milliseconds is not a fix.
- **Ramp the speed:** a long repetitive stretch starts slow, speeds up smoothly through the middle
  and slows down again for its last items. Never jump from slow to instant; every item stays
  visible. The kit's stage ramps by default and fits them to the budget once a day marks its
  rounds (`round`, `show`, `group`); the rule holds whatever mechanism the kit offers.
- **Colour:** give each colour one job, and use colour to separate things that would otherwise blur
  (identical numbers each in their own colour). The palette and its rules are in
  [the craft guide](../craft.md#the-aurora-palette).

## 4. Smooth from frame to frame

The developer's notes on day 2 were almost all about frames that jump or text that lands on lines.
The craft guide's **Continuity** rules cover them; in a replay they mean:

- Every move is timed from the step that changes it (`view.t` for a phase change, a `Transit` keyed
  on the thing's own value inside a phase), and only its own change restarts it: the needle does not
  snap back because the arc beside it started drawing.
- A step's move starts on the step's first frame, from what was on screen; it never shows the end
  first.
- A value that did not change does not move: a counter does not roll again, a needle does not swing.
- A new value arriving mid move carries on from where the thing stands.
- The layout does not move with the data: the watch row, the chapter line and the stage keep their
  size on every step and every input. A long value folds or abbreviates; it never wraps into a new
  row.
- Text never sits on a line: labels stand outside arcs and rings, and a connecting line runs from the
  edge of one box to the edge of the next, not through or between them.

## 5. Polish

Do the polish pass in the craft guide with `extras frames`, then the replay's own check:

- **Playing windows**, not single steps: one short window at real speed per chapter of each input,
  at both viewports, the developer's input first (tools, "Playing windows"). Deep links open paused,
  so the capture clicks play. Single step captures hid every jump on day 2. In a fix round, one
  window per note and per phase the change touched; never whole runs of every input in one call.
- Read the report for each window. Errors are fixed; each warning gets a verdict (fixed, intended
  and why, or the lint is wrong).
- Check the storyboard against the windows: every traced line lights, every transformation shows
  item by item, every pass moves something, each part ends on its finish beat.
- Leave time to look: a fix nobody saw on screen is not done. If time runs short, hand back with the
  windows you did watch and name the notes still unseen.
- Expect two or three rounds of fixes.

## Hand back

The staging script, the component, the traced copies, the `aoc trace` output (both checks), kit
changes, the window reports and sheets at a wide and a phone size, and the two
sentences from step 1. List the recipes and kit parts used, and every motion or layout written by
hand instead of a kit part, with why the kit part did not fit.
