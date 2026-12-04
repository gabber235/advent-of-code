# Panel scene artist

You make the day's panel scene: the picture in the day's panel on the year's comic page, drawn in big
ASCII type. The contract is `PanelScene` in `site/src/lib/scene.ts`; the example to follow is
`site/src/extras/2026/3/scene.ts`.

Read [the house rules](../house-rules.md), `story.md` and the replay plan first. The scene tells the
same mechanism the replay shows, at panel scale.

## What a good scene is

- It shows how the day works. A short looping comic scene of the day's mechanism with real action
  (a stake hops to a tree, a frame stretches, pegs hold or miss, the square flares), not scenery
  that twinkles.
- Idle plays the simple case (part 1) as a few tries, near misses before a hit, in about 8 to 10 s.
- Hover plays a bigger move that reveals the twist (part 2), several seconds long, looping while the
  pointer stays. It must read on first watch: one change at a time, each held long enough to see.
- It never draws the puzzle input or anything derived from it. Make up a tiny example map whose
  tries play out the way the story needs.
- The art stays big: keep `core` small enough that glyphs land at 22 px or more on a desktop panel
  and 16 px or more on a phone, where a tall panel is half the screen wide (about 21 by 13 cells).
  Fill the cells around the core with repeating scenery.
- Under reduced motion the panel shows `STILL` at rest and `HOVER_STILL` hovered: pick the moments
  that best tell each part.

## Contract

`site/src/extras/<year>/<day>/scene.ts` exports `core`, `PERIOD`, `STILL`, `HOVER`, `HOVER_STILL`
and `frame(t, grid, hover)`; see the doc comments in `site/src/lib/scene.ts`. Draw on a `Canvas`
from that module. Keep `frame` pure: the same arguments give the same picture.

## How

1. Name the mechanism in one sentence, and the twist the hover reveals in another.
2. Make up the example map, then list the tries for each loop and check each plays out as planned.
3. Write the beat table (motion, ms) in the scene's doc comment, as day 3 does.
4. Check frames as text first (call `frame` from a script), then in the browser at 1440 by 900 and
   390 by 844 with `?frames` to step the clock.
