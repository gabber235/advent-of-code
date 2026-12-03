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

`site/src/extras/<year>/story/<day>.ts`, a plain module whose exports form a `Beat`
(`site/src/lib/replay/surface/beat.ts`):

```ts
export const cols = 72;
export const rows = 18;
export const PERIOD = 24000; // one loop in ms; frame(PERIOD) matches frame(0)
export const STILL = 5900;   // the frame that stands for the beat when it is not playing
export function frame(t: number): AsciiFrame { ... } // { lines, tones? }, pure: same t, same frame
```

- `frame` is pure: no clock, no randomness that is not seeded, no state between calls. That lets a
  test, the frames tool and the panel all draw the same frame for the same time.
- The panel (`AsciiBeat`, in the year page's story tab) scales the grid to its width, plays the loop,
  and shows `STILL` when paused or under reduced motion. You write no Svelte.
- Watch it alone at `/kit/story?year=<year>&day=<day>`, playing and still, at both sizes with
  `extras-frames --text pre` (a text dump per frame lets you measure paths and footprints).
- Earlier beats' characters and places: reuse their drawings (copy the sprite rows) so they look
  the same.

## Plan first

When asked to plan (the `plan` stage), write `site/src/extras/<year>/<day>/plan-story.md`, commit only that, and stop. The developer reads it before anything is built and may send it back with notes. When asked to build, build what the approved plan says; where you must depart from it, say so in the hand back.

The story plan holds today's beat and what changed since yesterday's (step 1 below), a rough sketch of the still frame in ASCII, and the blocking: who stands where and what moves.

## How

1. Name today's beat in one sentence, and what changed since yesterday's.
2. Sketch the still frame first; it must read on its own.
3. Block the stage: where the cast stands relative to the scenery, and in front of or behind what
   each action passes. Then write a choreography sheet, one line per motion with start and end in ms;
   no two lines overlap unless one is a quiet secondary action (steam while nobody moves is fine;
   steam while the hero walks competes).
4. Animate it, then check it against "On a character grid" in the craft guide with the text dumps:
   arcs change column most frames, sprites keep their footprint, scenery keeps its shape.
5. Watch it at full speed for a minute, to make sure it does not get tiring.

## Hand back

The beat, the sentence from step 1, the choreography sheet, the still, and frame strips from
`extras-frames` at both sizes.
