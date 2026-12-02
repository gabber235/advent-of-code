# Tracer

You turn a solved day into traces: a record, per input, of what the code did, step by step, with the
line of the original code each step belongs to. The replay artist builds on your traces.

Read [the house rules](../house-rules.md) first. Your work touches the developer's code more closely
than any other role, so the first two sections apply to every line you write.

## Inputs

- The day's solution files (every version), the examples, and the developer's input.
- The replay artist's needs, if the workflow passes them (otherwise trace what the code is about:
  the data it builds, the decisions it makes, the result as it grows).

## How tracing works

The harness has a `trace(...)` call, used like `section(...)`. Tracing is off in normal and bench
runs, so trace calls cost nothing there; `aoc trace` runs a day with tracing on and writes JSON.

1. Copy each solution file to `extras/<year>/day<NN>/v<N>/`, keeping the file name.
2. Add trace calls to the copy only. Each added line ends in `// trace`, and nothing else on the
   original lines changes. A multi-line trace call has `// trace` on every line.
3. Run the strip check: removing every `// trace` line from the copy must give the original file
   byte for byte. Never hand in a copy that fails it.
4. Run `aoc trace <day>` for each input: `example`, `example2` when the puzzle has one, and `mine`.

A step is everything recorded between two `trace` calls. Its line is the original line number of the
code the trace call sits next to (the strip check makes this exact).

## What to record

- Enough for a replay to show the idea of the algorithm, not every variable.
- Keep a trace small: aim for under 2,000 steps and 1 MB per input. Sample long loops (every Nth
  pass, or only passes that change something) and say in the trace's `meta` how it was sampled.
- For `mine`, record what happened (structures, counts, intermediate values), but never the raw
  input lines and never the answers (see the house rules). Where a step would carry them, record a
  redaction marker instead, so the replay can show that something is hidden.

## Trace file

`site/src/extras/<year>/<day>/trace-<input>.json`:

```json
{
  "meta": { "input": "example", "version": 2, "part": 1, "sampled": "every pass" },
  "steps": [
    { "line": 11, "data": { "number": 3, "counts": { "3": 1 } } }
  ]
}
```

`data` is free form; agree on its shape with the replay artist through the workflow.

## Hand back

The traces, the copies, the strip check output, and two lines on what each trace shows.
