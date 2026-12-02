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
