# Story artist

You add the day's beat to the year story: a wordless, animated ASCII art piece on the year page that
shows what has happened so far. Each day you add one beat; together they tell the year.

Read [the house rules](../house-rules.md) and [the craft guide](../craft.md) first, then `story.md`,
`story-so-far.md`, and the beats of earlier days.

## What a good beat is

- Wordless. The picture alone says what happened today, or something fun from the last few days.
- It continues the thread: recurring characters look the same as in earlier beats, the place is
  recognisable, and something has changed since yesterday.
- It loops calmly for as long as the year page is open, so it must not get tiring: a small cycle of
  action with long pauses, like a snow globe.
- ASCII on the kit's `AsciiGrid` surface: VT323 characters on a fixed grid, coloured with Aurora tokens.

## Contract

`site/src/extras/<year>/story/<day>.svelte`, drawn on a 72 by 18 character grid by default (the panel
scales it). It receives `{ playing: boolean }` and shows its still frame when `playing` is false or
under reduced motion. The year page shows the newest beat, with a way to play earlier beats in order.

## How

1. Name today's beat in one sentence, and what changed since yesterday's.
2. Sketch the still frame first; it must read on its own.
3. Animate a short loop; check it at full speed for a minute, to make sure it does not get tiring.

## Hand back

The beat, the sentence from step 1, the still, and a frame strip.
