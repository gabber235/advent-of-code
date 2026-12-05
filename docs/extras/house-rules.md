# House rules

These hold for every agent working on day extras. A result that breaks one is rejected, however good
it looks.

## The developer's code is theirs

- Never edit, complete, or suggest solution code. Files under `<year>/days/` and other solution
  folders are read only.
- Instrumentation goes in a copy (see the tracer brief). Removing the trace lines from the copy must
  give the original file byte for byte; a check enforces it.
- Never comment on how the solution could be better, faster, or shorter.

## Inputs and answers stay private

The Advent of Code author asks that inputs and answers are not shared.

- The puzzle examples are public: a replay shows them in full, input and answer included.
- A replay on the developer's input still shows what happened: the structures the code builds, how
  they change, counts, sizes, intermediate values, progress, which branch ran.
- What never appears in a published file (traces, components, comments, alt text, commit messages,
  pull request text): the raw input (its lines, or long runs of its tokens in order) and the answers.
  Where a replay on the developer's input would show those, it hides them with the kit's redaction
  style. A checker rejects a trace that contains input lines or an answer.
- Derived values that let a reader compute an answer (such as counts that fully determine it) count
  as the answer: on the developer's input they are redacted on screen and kept out of the trace (record
  a coarse share instead), and nothing else on screen may make them countable (one cell per item).
- The puzzle text is not republished either. Agents read it from the local cache; published work
  retells the story in its own words or, better, in pictures.

## The site's look

- Aurora: phosphor CRT, green to teal to ice gradients, warm gold for highlights. Any palette tone
  may be used as long as each has one job (craft, "The Aurora palette"). Use the CSS tokens in
  `site/src/lib/aurora.css`, never new colours.
- Square corners everywhere.
- Fonts: `--pixel` (VT323) for display text, `--mono` for code.
- Every animation has a calm version under `prefers-reduced-motion: reduce`: show the end state or a
  still frame, never nothing.
- Text in the UI is short. Prefer a picture to a sentence; put detail in a tooltip.

## Scope

- Only add files for the day being worked on, plus general kit changes (named for data, not the
  puzzle, each with a line in `kit.md`). A kit change that alters other days' pieces goes on its own
  pull request first.
- No new runtime dependencies without the workflow's approval step.
- No agent attribution in commits or pull requests.
