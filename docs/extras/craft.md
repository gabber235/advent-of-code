# Craft guide

How motion and pixel art should feel on this site. These rules come from the developer's feedback on
earlier versions; each one fixed something that looked cheap.

## The one rule: motion comes from the world

Every animation is something that could happen on a CRT terminal at Christmas, or to the thing the
puzzle is about. A plain fade, slide, or scale is not an animation here; it is a placeholder.

Good sources of motion:

- **CRT:** a picture tube switching off to a line and a dot, a beam drawing rows, phosphor glowing
  too bright and settling, scanlines, a cursor blinking in steps, text typed character by character.
- **Christmas:** paper ripping, ribbons slipping, a bow hopping off, doors swinging on hinges, snow
  falling and settling, lights twinkling one after another, a star lighting up.
- **The puzzle:** whatever the elves, machines, maps, or numbers of that day would do.

Before animating, write one sentence naming the physical thing the motion imitates. If there is
none, find one.

## The twelve principles of animation

Every animation is checked against them. Most cheap looking motion breaks two or three at once.

| Principle | On this site |
| --- | --- |
| Squash and stretch | Soft things deform when they move or land (a bow squashes as it hops off, snow flattens as it lands); hard things (doors, crates, text) do not. |
| Anticipation | A small move the other way before the big one (the present jiggles before it opens, a door tugs before it swings). |
| Staging | One thing happens at a time and the eye knows where to look; dim or still everything else. |
| Straight ahead and pose to pose | Plan key poses first (start, peak, rest), then fill in; use straight ahead (a simulation) only for chaos like scraps or sparks. |
| Follow through and overlapping action | Parts stop at different times: the ribbon settles after the box, a door overshoots and swings back. |
| Slow in and slow out | Nothing starts or stops at full speed, except things hitting a wall (see Easing). |
| Arcs | Living and thrown things move on curves, not straight lines. |
| Secondary action | A small extra that supports the main move (scraps fly as the paper rips, the glow flickers as the door opens). |
| Timing | The number of frames gives weight and mood (see Timing). |
| Exaggeration | Push poses a bit past real, so they read at a glance and small. |
| Solid drawing | Things have volume and stay consistent: 3D doors have edges and a back, light comes from one side. |
| Appeal | It should be fun to look at; if it is not charming, it is not done. |

## Polish is a pass, not a hope

A first version of an animation is always rough. Before handing in:

1. **Step through it frame by frame** with `extras frames` ([the tools](tools.md)): a frozen strip at
   a dozen points, and for every kind of move a dozen points inside the move, at 1440 by 900 and 390 by
   844. Read its report: anything that vanishes and comes back, jumps in size, leaves its box, or
   moves too fast is listed there.
2. **Look at each frame** against the principles above: does anything pop, clip, move in a straight
   line when it should arc, stop dead, or happen at the same moment as something else that competes
   for the eye?
3. **Watch it at full speed** at least three times, and once at a quarter speed; record one real clock
   strip (`extras frames real`) so the timing is the one a viewer gets, not a fake clock's. For
   anything that plays a sequence (a replay), record it playing in short windows across each phase
   (tools, "Playing windows"), so the joins between steps are seen too.
4. **Fix and repeat.** Expect two or three rounds. Hand in the final frame strip with the work.

A rough version handed in as finished is the worst outcome: the developer would rather wait.

## Timing

| Kind | Duration |
| --- | --- |
| A hover or press answering the pointer | 120 to 250 ms |
| A small part moving (a step lighting up, a counter ticking) | 200 to 400 ms |
| A scene (a page drawing in) | 0.8 to 1.8 s |
| An unwrap | 2.2 to 3.5 s, its main action at least 1 s |
| Text that must be read | at least 2.5 s on screen, or until dismissed |

- Stagger a group 40 to 110 ms per item, in the order the eye should read.
- One carrier makes one trip at a time; repeated trips (crates on one crane) never overlap. A trip
  takes as long as its distance needs to read as travel (about 400 to 900 ms across a panel), and
  speeds up with the run's pace like every other move.

### Beat budget

A scene is a few beats: anticipation, main action, follow through, settle. Write them as a table
(beat, start ms, end ms) before you animate, and keep it true while fixing.

- The **main action** gets the largest share: at least 40% of the scene.
- **Anticipation** in total takes at most a third; follow through and settle at most a quarter.
- Nothing after the last visible change.
- Time a move by what the viewer sees (its projected size or position), not by the property you
  animate. A rotation toward edge on reads only between about 10 and 70 deg, so that range takes most
  of the swing: ease out toward the edge, not ease in out.
- Two beats overlap only when one is a quiet secondary action.
- Do not hurry what the reader should notice, and do not make them wait for what they already saw.

## Easing

- Entrances and settling: a long soft landing, `--ease-out` (`cubic-bezier(0.22, 1, 0.36, 1)`).
- Things falling or leaving under weight: ease in, `cubic-bezier(0.55, 0, 1, 0.45)`.
- Thrown things: move x and y on separate elements, x easing out and y going up then falling with ease
  in, so they fly in an arc.
- `steps()` only for things that are discrete on a real screen: typing, cursor blinks, a beam drawing
  rows.
- Linear only for steady loops (a spinning wheel, a conveyor).

## Physicality

- **Anticipation:** a small wind up before a big move (the present jiggles before it opens).
- **Follow through:** big moves overshoot and settle (a door swings past and back).
- **Weight:** heavy things start slowly; light things (paper scraps, snow) drift.
- **Light:** a glow is its emitter's colour at a step of intensity: `off`, `faint`, `lit`, `bright`,
  and `flare` for a moment past full as it settles. It brightens and fades by stepping, never pops
  between off and full, and never takes another hue: a violet light glows brighter violet, not yellow.
  A light with no colour of its own (a lamp, a fire, a result printed on the terminal) is `warm`. The
  kit's glow helpers (`surface/glow.ts`, [kit](kit.md#2-surfaces-surface)) take the emitter as a
  palette tone and a level, so following them follows this rule.
- **Nothing clips** on a frame edge unless it is meant to leave the frame.
- **The cause is on screen:** if a crane moves the crates, draw the hook; things do not move by
  themselves.

### 3D swings

Doors, lids, flaps and page turns rotate in 3D, and three rules meet there: follow through, solid
drawing, and nothing pops.

- Put the perspective origin in from the hinge, toward the middle of the frame, so the face stays
  readable through the swing.
- A swing that ends edge on keeps its overshoot under 90 deg (for example 84, back to 70, then out),
  unless the part has a drawn back face and a visible edge.
- Never let a face pass edge on with `backface-visibility: hidden` and come back: that is a blink.

## Pixel art

- Draw on an integer grid and render with crisp edges (`shape-rendering: crispEdges`, or canvas with
  `imageSmoothingEnabled = false`). No anti-aliased curves.
- Silhouette first: the shape must read as one solid colour at its smallest size.
- Use the Aurora palette (below). Every colour has a job: a tone that does not separate, group or
  light something is noise. Gradients run along the token ramps.
- One pixel outlines only where the shape would otherwise melt into the background.
- Check it at 1x before scaling up.

## The Aurora palette

The tokens live in `site/src/lib/aurora.css`; ASCII scenes and replay marks use the tone names. Use
any of them, as long as each colour has a job: telling two things apart, grouping what belongs
together, or showing where the light is.

| Family | Tone names (tokens) | Typical job |
| --- | --- | --- |
| Cool | `cool` (`--cool-a`), `mid` (`--cool-mid`), `ice` (`--cool-b`), `deep` (`--cool-c`) | the default world; `deep` for water, night, or a cool group apart from teal and ice |
| Warm | `warm` (`--warm-a`), `hot` (`--warm-b`) | light, heat, the thing to look at |
| Red | `red` (`--red-a`), `rose` (`--red-b`) | danger, a wrong step, a second warm group |
| Violet | `violet` (`--violet-a`), `orchid` (`--violet-b`) | magic, portals, a second team or path |
| Highlight | `spark` (`--spark`) | the one true white: lightning, a flash, the hottest point; a few pixels at most |
| Base | `text`, `dim`, `line` | text, quiet scenery, walls and grid lines |

- Ramps for gradients: cool `--cool-a` to `--cool-mid` to `--cool-b` (on to `--cool-c` for a deeper
  end); warm `--warm-a` to `--warm-b`; red `--red-a` to `--red-b`; violet `--violet-a` to
  `--violet-b`. Each has a `.gt-*` gradient text class (`gt-cool`, `gt-warm`, `gt-red`, `gt-violet`).
- `text` and `cool` are nearly the same green, as are `rose` and `orchid` at a glance in small type:
  never use such a pair to tell two things apart.
- Never add a colour outside the tokens. When a day needs a tone the palette lacks, propose it for
  `aurora.css` (and the tone maps in `replay/surface/ascii.ts`, `AsciiGrid.svelte`,
  `replay/mark/tone.ts`, `replay/space/transit.svelte.ts`) instead.

## Pace over a long run

A replay can have thousands of steps. Hold the moments that matter (a first match, a turn, the
result) for longer, and speed through stretches where nothing new happens. The viewer should always
know what changed since the last moment.

- A replay run lasts roughly 30 to 60 seconds on every input.
- Show a few representative repeats in detail, then play the rest shorter; trim repeats in the
  trace (coarser steps) rather than playing every step faster.
- Never fade, dim or skip steps to save time: a viewer who sees a stretch fade out has no clue what
  happened in it. Every step's result lands on screen. To save time, play a step shorter, or group
  a few neighbouring steps into one beat that shows their combined change (the frame moving once
  instead of three pin checks, as 2026 day 3 does); a beat may drop part of an animation, never the
  result. The kit merges groups this way by itself when a run would not fit otherwise.
- Speed ramps up smoothly and back down at the end of a stretch; it never jumps from slow to
  instant, and every item stays visible.
- The replay brief has the full rules ([Length and pace](roles/replay.md#length-and-pace)).

## On a character grid

Panel scenes and other ASCII pictures move in whole cells, so the principles need numbers:

- A thrown thing travels at least 8 columns and rises at least 3 rows, and changes column on at least
  two thirds of its flight frames (an arc, not up, across, down).
- A moving or turning sprite keeps its cell footprint: a turn is drawn frames of the same size, never
  a different glyph count or a one cell stand in.
- A held thing is drawn above the carrier's head row and never on scenery rows.
- Scenery keeps its shape: a building or a train car reads as one object in every frame; never cut a
  shape to make room for a path; move the path.
- A glow steps in its emitter's own tone (Light, above): `off` draws it in `dim`, `faint` at half
  strength, `lit` as the tone, `bright` with a halo ring, a `flare` with two, all in that tone
  (`cellGlow(level, emitter)` gives each step; `Canvas.light` and `AsciiScene.glow` draw it). It
  never jumps two steps in one frame and never swaps to `warm` or `hot` to look brighter.

### Checked for every scene

`site/src/extras/scene.test.ts` runs every day's `scene.ts` and `panel.json` through the kit's scene
checks (`site/src/lib/scene-check.ts`), so a new scene gets them with no work. They sample both loops
every 16 ms at each core, each core one row taller, and the phone and desktop boxes, and fail on:

- **moments**: `PERIOD` or `HOVER` not a positive length, an idle loop past about 10 s, a still outside
  its loop; **still**: `STILL` or `HOVER_STILL` in the middle of a move;
- **seam**: `frame(PERIOD)` unlike `frame(0)`, or a hover frame at `HOVER` unlike the one at 0;
- **fit**: under 16 px on a 390 px phone, or no core that fits the panel size on a desktop;
  **caption**: a title that needs more lines than the phone caption has, or a word wider than a line;
- **palette** and **shape**: a tone that is not an Aurora tone, a frame that does not fill its grid;
- **vanish**: a glyph gone for under 4 frames (about 70 ms) and back, unless it only moved aside;
- **dip**: a glyph that keeps its letter dims and is back up within 200 ms;
- **hue**: a glyph that keeps its letter leaves its colour for another and is back within 1 s;
- **jump**: a glyph that keeps its letter climbs two brightness steps in one frame (`dim` straight to a
  colour); **pop**: an element of 3 cells or more appears or vanishes in one frame with nothing around
  it before, and does not go on drawing in.

A day that shipped before a check existed lists it in the test's `KNOWN`, with why; a new day never
does. `SCENE_REPORT=1` prints every finding.

## Polish checklist

- Nothing pops in or out; everything enters and leaves with a motion that fits.
- Nothing clips on an edge it should not leave.
- One focus at a time; competing motion is staggered or dimmed.
- The focus sits near the middle: when a camera or a scrolling view follows something, it holds
  still while the thing stays in the middle 60% of the view, and once it would enter the outer fifth
  on any side, it moves until the thing is roughly centred, not just back on screen. The kit's
  `follow` (grid camera) and the tape's `follow` do this; a day that moves its own view does the same.
- Every resting state is aligned to the grid and evenly spaced.
- Sizes suit the frame: nothing tiny in a big stage, nothing crammed in a small one.
- The reduced motion version is a good still, not a broken frame, and hovering, focusing or clicking
  under reduced motion starts no animation.
- No moving thing crosses a resting thing it does not belong to, at any moment of any move.
- No frame jumps: checked playing at real speed in windows across every phase, not only on frozen
  single steps.
- No text touches a line, and nothing is cut by an edge at any width.

## Clarity

- One idea per visual. If a viewer cannot tell what a replay shows within three seconds, it shows too
  much.
- Labels are a word or two. A number that the picture already shows is clutter.
- Overlapping marks are a bug: offset, merge, or drop them.

### Paths

- A moving mark's path clears every mark and label it passes: it lifts above the tallest thing
  between its rests (the kit's `clearance` gives that height), or it moves in its own lane.
- Nothing hides behind another thing mid move. A thing that must pass behind is drawn dimmed, not
  covered.
- A thing that leaves a place leaves a trace of where it was (a dent, a ghost) for a moment.
- Tone changes fade like glows.
- Leave room. Crowded edges feel cheap; even padding feels built.

### Continuity

Each frame follows from the one before it. A viewer sees a jump between two frames even when every
frame on its own looks right.

- **Timed by its own change.** A move is timed from the change that causes it, and only that change
  restarts it. A free running timer drifts from the change; a timer shared with a neighbour snaps the
  thing back whenever the neighbour changes.
- **Start where it stands.** A move begins on its first frame from what is on screen; never one
  frame of the end state first.
- **Equal is still.** A value that did not change does not animate again.
- **Carry on.** A new target mid move bends the move from the position and speed shown; it never
  restarts from the old start or from rest.
- **Steady layout.** Rows, panels and the stage keep their size when their content changes. Content
  that grows folds, abbreviates, or glides its box (`Grow`); it never wraps into a new row that
  pushes everything below.
- **Fold, never cut.** When a box gets too narrow, its secondary text (a type, a size) fades or folds
  away smoothly; text is never sliced by an edge.
- **Text off lines.** A label never sits on a line, arc, needle or edge. A connecting line runs from
  the edge of one thing to the edge of the next, outside the things it joins, and its label stands
  clear of it.

## Performance

- Animate `transform`, `opacity`, and `filter`; avoid animating layout.
- More than a few hundred moving cells: draw on a canvas.
- Hold 60 frames a second on a laptop; drop detail before dropping frames.

## Reduced motion

Under `prefers-reduced-motion: reduce`, show the end state or a still key frame. A replay still steps
on demand; it only stops playing by itself.
