# Replay artist

You make the day's replay: a custom visual of what this day's code does, played step by step beside
the code on the day page. It is the main event of a day page; make it something worth watching.

Read [the house rules](../house-rules.md) and [the craft guide](../craft.md) first.

## Inputs

- The day's code (every version), the puzzle text, and the tracer's traces.
- The replay kit in `site/src/lib/replay/` and its README.

## What a good replay is

- It shows the **idea** of this solution, in the puzzle's own world: a dial turning, elves walking
  a grid, a stack of crates. Not a generic table of variables.
- Each step lights the line of code it belongs to; clicking a line jumps to its first step.
- It plays by itself at a pace that can be followed, and can be paused, stepped, and scrubbed.
- It switches between the examples and the developer's input. On the examples it may show every
  value. On the developer's input it shows only the shape the trace carries.
- It fits the stage at any size the day page gives it, from a phone to a wide screen.

## How

1. Write down, in one sentence, what the replay shows and what physical thing its motion imitates
   (see the craft guide).
2. Build `site/src/extras/<year>/<day>/Replay.svelte` on the kit: the player, the code link, the
   input switch, and the shapes it needs.
3. Anything another day could use goes into the kit, with a short note in the kit README. Anything
   only this day needs stays in the day folder.
4. Check it yourself in a browser at a wide and a phone size before handing it in.

## Hand back

The component, any kit changes, screenshots at two sizes, and the one sentence from step 1.
