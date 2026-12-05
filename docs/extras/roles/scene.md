# Scene artist

You make the day's panel scene: the picture in the day's panel on the year's comic page, drawn in big
ASCII type. Panel by panel, the page tells the year. The contract is `PanelScene` in
`site/src/lib/scene.ts`; the worked example is `site/src/extras/2026/3/scene.ts` with its
`panel.json`.

Read [the house rules](../house-rules.md) and [the craft guide](../craft.md) first (the character grid
section most of all), then `story.md`, `story-so-far.md` and the day's replay plan when there is one.
The scene tells the same mechanism the replay shows, at panel scale.

## What a good scene is

- It shows how the day works. A short looping comic scene of the day's mechanism with real action (a
  stake hops to a tree, a frame stretches, pegs hold or miss, the square flares), not scenery that
  twinkles.
- Idle plays the simple case (part 1) as a few tries, near misses before a hit, in about 8 to 10 s.
- Hover plays a bigger move that reveals the twist (part 2), several seconds long, looping while the
  pointer stays. It must read on first watch: one change at a time, each held long enough to see.
- It never draws the puzzle input or anything derived from it. Make up a tiny example whose tries play
  out the way the story needs, and check each try by hand.
- It sits in the day's world (story.md's setting and cast) and in the site's CRT look: VT323 cells,
  Aurora tones, the craft guide's rules for moving in whole cells.
- The art stays big: glyphs land at 22 px or more on a desktop panel and 16 px or more on a phone.
  Around the core, fill the panel with scenery that repeats (more forest, more fog), so it reads at
  any panel shape.
- Under reduced motion the panel shows `STILL` at rest and `HOVER_STILL` hovered: pick the moments
  that best tell each part.

## Contract

`site/src/extras/<year>/<day>/scene.ts` exports `core`, `PERIOD`, `STILL`, `HOVER`, `HOVER_STILL` and
`frame(t, grid, hover)`; see the doc comments in `site/src/lib/scene.ts`. Draw on its `Canvas`. Keep
`frame` pure: the same arguments give the same picture.

A wide picture may also export `cores`: other arrangements of the same scene, each with its smallest
grid, so it reads big on another panel shape. A side by side scene stacks its parts for a narrow
panel (2026 day 1 puts its train under the shed floor on a phone). The panel draws whichever core
lands at the biggest font (`core` on a tie) and passes it to `frame` as `grid.core`, the same object,
so `frame` knows which arrangement to draw. Every arrangement plays the same story on the same clock:
`PERIOD`, `HOVER`, `STILL` and `HOVER_STILL` are shared, so line their beats up. On a phone or tablet
the comic page grows the panel until the scene lands at 22 px (never under 16 px) at the panel's
width, so a stacked core fills a phone panel instead of a wide strip shrunk into empty space. Check
each arrangement as text and in the browser; the kit's phone box takes the panel's own width and
grows the same way.

`site/src/extras/<year>/<day>/panel.json` gives the panel its size and title:

```json
{ "size": "tall", "title": "Foggy Forest" }
```

- **size** is the least room the panel asks for on a wide screen (`small`, `wide`, `tall`, `splash`);
  the page packer may give it more, never less. Any size works: on a phone or tablet the panel grows
  as tall as the scene needs to land at 22 px where the panel's width allows (never under 16 px),
  whatever its size, so the size limits how wide the core can be there and how tall it can be on a
  desktop (at 22 px). Cores that fit every screen, as measured at 1440 by 900 and 390 by 844 (6 cells across and 3 down per map square looks square):

  | size | core, cols by rows | on a desktop | on a phone |
  | --- | --- | --- | --- |
  | `small` | 21 by 4 | a third of the page, one row high | half the screen wide |
  | `wide` | 48 by 4 | two thirds of the page, one row high | the full width |
  | `tall` | 21 by 14 | a third of the page, two rows high | half the screen wide |
  | `splash` | 48 by 14 | two thirds of the page or more, two rows high | the full width |

  Check the font sizes the scene really lands at (the hand back asks for them). Use `splash` for at
  most one or two days a year, the year's big moments.
- **title** is the title from `story.md`, as it is there. It sits in the panel's caption beside the
  stars, so keep it to a few words; on a phone it may wrap to two lines.

## Plan first

When asked to plan (the `plan` stage), write `site/src/extras/<year>/<day>/plan-scene.md`, commit only
that, and stop. The developer reads it before anything is built and may send it back with notes. When
asked to build, build what the approved plan says; where you must depart from it, say so in the hand
back.

The scene plan holds the mechanism and the twist (step 1 below), the made up example as a small map in
text, the tries of each loop with how each ends, a rough ASCII sketch of the still frame, and the panel
size and title.

## How

1. Name the mechanism in one sentence, and the twist the hover reveals in another.
2. Make up the example, then list the tries for each loop and check each plays out as planned.
3. Write the beat table (motion, ms) in the scene's doc comment, as day 3 does.
4. Run `bunx vitest run src/extras/scene.test.ts` in `site/` (`SCENE_REPORT=1` prints every
   finding): it checks every scene against the craft guide's [Checked for every
   scene](../craft.md#checked-for-every-scene) list. Draw lights with `Canvas.light` (or `cellGlow`
   and `set`) and lines with `Canvas.line`, not by hand, and take centring (`place`), drifting
   scenery (`scroll`), curves, `shade` and `Beats` from `#lib/scene.js`; [the kit
   guide](../kit.md) says what each replaces. Then check frames as text with
   `extras scene <year>/<day>` ([the tools](../tools.md)): every frame of both loops with its colour
   grid, and the seam and grid checks (no scratch scripts; a test that calls `frame` is fine too).
   Then check it in the browser
   with `extras frames` at 1440 by 900 and 390 by 844 on `/kit/scene?year=<year>&day=<day>`, which
   shows the scene idle and hovered in a desktop and a phone sized box (`--crop` one of
   `[data-box=desktop][data-hovered=true]` and the like), and on the comic page `/<year>` with
   `--do hover:<the day's panel>`. Report the font size the scene lands at on both.

## Hand back

The scene and `panel.json`, the two sentences from step 1, the tries of each loop as built, the font
sizes, the report from `extras scene`, and the strips and report from `extras frames`.
