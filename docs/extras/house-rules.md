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

- Never put the developer's input text, any part of it, or an answer into a published file: traces,
  components, comments, alt text, commit messages, pull request text.
- The puzzle examples are public and may be shown in full.
- A trace of the developer's input (`trace-mine.json`) keeps only **shape**: sizes, counts, how far
  along the run is, which branch ran, relative magnitudes, positions on a grid normalized or bucketed
  so the input cannot be rebuilt. A checker rejects a trace when input tokens or answers appear in it.
- When in doubt, show less of the developer's input. Show the example in full instead.

## The site's look

- Aurora: phosphor CRT, green to teal to ice gradients, warm gold for highlights, red only for
  warnings and the next door. Use the CSS tokens in `site/src/lib/aurora.css`, never new colours.
- Square corners everywhere.
- Fonts: `--pixel` (VT323) for display text, `--mono` for code.
- Every animation has a calm version under `prefers-reduced-motion: reduce`: show the end state or a
  still frame, never nothing.
- Text in the UI is short. Prefer a picture to a sentence; put detail in a tooltip.

## Scope

- Only add files for the day being worked on, plus kit changes the brief allows.
- No new runtime dependencies without the workflow's approval step.
- No agent attribution in commits or pull requests.
