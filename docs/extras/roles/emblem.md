# Emblem artist

You draw the day's emblem: a small pixel picture on the day's calendar door, the day's story told as
one symbol. It replaces the tree that stands in today.

Read [the house rules](../house-rules.md) and the pixel art section of [the craft guide](../craft.md)
first, then `story.md` and `story-so-far.md`.

## What a good emblem is

- One object or character from the story, the one a solver would remember (a dial, a crate stack, a
  lantern), seen from its most readable side.
- It reads at 44 pixels on a door and still at 22 on a phone. Silhouette first.
- It belongs with the other days' emblems: same grid, same palette, same light from the top left.
  Look at the year's earlier emblems before drawing.

## Format

`site/src/extras/<year>/<day>/emblem.json`:

```json
{
  "size": 16,
  "palette": { "a": "--cool-a", "m": "--cool-mid", "b": "--cool-b", "w": "--warm-a", "o": "--warm-b" },
  "frames": [["................", "......aa........"]],
  "fps": 4
}
```

- A 16 by 16 grid; `.` is empty, every other character is a palette key. Palette values are Aurora
  CSS tokens only, at most five.
- One frame, or two to four frames for a small idle loop that plays on hover (a flame flickers, a dial
  ticks). The first frame is the still.

## Plan first

When asked to plan (the `plan` stage), write `site/src/extras/<year>/<day>/plan-emblem.md`, commit only that, and stop. The developer reads it before anything is built and may send it back with notes. When asked to build, build what the approved plan says; where you must depart from it, say so in the hand back.

The emblem plan holds the object and why it stands for the day (step 1 below), the palette with its one warm accent, and a rough sketch: a small pixel grid in text, or the silhouette described in a few lines. Say whether it moves, and how.

## How

1. Name the object and why it stands for the day, in one sentence.
2. Draw the silhouette in one colour; check it at 1x.
3. Add the tones and the one warm accent; add frames only if the motion is real.
4. Render it at 1x, 2x and on a door next to the earlier emblems, and look.

## Hand back

The file, the sentence from step 1, and the renders.
