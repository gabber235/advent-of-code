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

1. **Step through it frame by frame.** Pause the animations and set their time (for example with
   `document.getAnimations()` and `currentTime`) at a dozen points; save the frames as a strip.
2. **Look at each frame** against the principles above: does anything pop, clip, move in a straight
   line when it should arc, stop dead, or happen at the same moment as something else that competes
   for the eye?
3. **Watch it at full speed** at least three times, and once at a quarter speed.
4. **Fix and repeat.** Expect two or three rounds. Hand in the final frame strip with the work.

A rough version handed in as finished is the worst outcome: the developer would rather wait.

## Timing

| Kind | Duration |
| --- | --- |
| A hover or press answering the pointer | 120 to 250 ms |
| A small part moving (a step lighting up, a counter ticking) | 200 to 400 ms |
| A scene (an unwrap, a page drawing in) | 0.8 to 1.8 s |
| Text that must be read | at least 2.5 s on screen, or until dismissed |

- Stagger a group 40 to 110 ms per item, in the order the eye should read.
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
- **Light:** glows fade in and out, never pop. A glow takes the colour of what emits it.
- **Nothing clips** on a frame edge unless it is meant to leave the frame.

## Pixel art

- Draw on an integer grid and render with crisp edges (`shape-rendering: crispEdges`, or canvas with
  `imageSmoothingEnabled = false`). No anti-aliased curves.
- Silhouette first: the shape must read as one solid colour at its smallest size.
- Use the Aurora palette: two or three tones plus one warm accent. Gradients run along the token
  ramps (cool: `--cool-a` to `--cool-mid` to `--cool-b`; warm: `--warm-a` to `--warm-b`).
- One pixel outlines only where the shape would otherwise melt into the background.
- Check it at 1x before scaling up.

## Pace over a long run

A replay can have thousands of steps. Hold the moments that matter (a first match, a turn, the
result) for longer, and speed through stretches where nothing new happens. The viewer should always
know what changed since the last moment.

## Polish checklist

- Nothing pops in or out; everything enters and leaves with a motion that fits.
- Nothing clips on an edge it should not leave.
- One focus at a time; competing motion is staggered or dimmed.
- Every resting state is aligned to the grid and evenly spaced.
- Sizes suit the frame: nothing tiny in a big stage, nothing crammed in a small one.
- The reduced motion version is a good still, not a broken frame.

## Clarity

- One idea per visual. If a viewer cannot tell what a replay shows within three seconds, it shows too
  much.
- Labels are a word or two. A number that the picture already shows is clutter.
- Overlapping marks are a bug: offset, merge, or drop them.
- Leave room. Crowded edges feel cheap; even padding feels built.

## Performance

- Animate `transform`, `opacity`, and `filter`; avoid animating layout.
- More than a few hundred moving cells: draw on a canvas.
- Hold 60 frames a second on a laptop; drop detail before dropping frames.

## Reduced motion

Under `prefers-reduced-motion: reduce`, show the end state or a still key frame. A replay still steps
on demand; it only stops playing by itself.
