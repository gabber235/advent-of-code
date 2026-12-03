## Marks (`mark/`)

Import from `#lib/replay/mark/index.js`. Marks go inside a space and take data positions; colours are an `Ink` (a tone such as `cool` or `warm`, an Aurora token, or a CSS colour). Cell marks paint on the space's canvas when it has one.

- `Fill.svelte`: cells coloured by state, or a dense `grid` through a palette.
- `Heat.svelte`: cells coloured by value along the dim, cool, warm ramp (`heatIndex`, `HEAT_RAMP`).
- `Sprite.svelte` and `sprite.ts`: a pixel sprite from a text bitmap (`parseSprite`; frames split by a blank line), standing in a cell, with `facing`, a two frame walk, `lift` and `squash`.
- `Agent.svelte` and `agent.ts`: a sprite or glowing block moving between positions, hopping on an arc (wind up, shadow, landing squash), snapping in steps, or falling under its weight (`fall`, squashing as it lands unless not `soft`), the short way round a wrapping grid, with a `trail` that fades (`fadeTrail`).
- `Path.svelte` and `path.ts`: a route drawn by a beam up to `progress`, with a bright head (`partialPath`).
- `Frontier.svelte` and `frontier.ts`: a search's advancing edge, struck bright and settling, and the visited cells dim behind it (`frontierAt`, `splitFrontier`).
- `Beam.svelte` and `beam.ts`: rays that travel, bounce and split, revealed by step (`traceBeams`, `stepBeams`, `mirrorOptics`), with a flash at each split.
- `Region.svelte` and `region.ts`: an area's outline (holes too) traced, then filled by a scanning beam, with a label given its `perimeter` (`outline`).
- `Cursor.svelte`: a terminal block cursor on the cell the code reads, blinking in steps.
- `Highlight.svelte`: brackets that lock on around cells like a reticle.
- `Ghost.svelte` and `ghost.ts`: the previous state fading like phosphor afterglow (`ghostLevel`).
- `Particles.svelte` and `particles.ts`: sparks and scraps thrown on arcs (`burst`) and snow that drifts and settles flat (`snowfall`), seeded.
- `SoftGlow.svelte`: soft light for SVG marks without the hard box a CSS `drop-shadow` leaves on an SVG shape (its filter stops at the shape's bounding box): a blur `filter` whose region is the whole picture, and a round `light` gradient that fades to nothing, both in the current colour. Beam, Span and Pulse glow with it.
- `clock.svelte.ts`: `Clock`, a frame clock for things that move between steps; `frozen` is the page's one frozen time and `installFreeze` puts the `window.frames` freeze hook on the page (see docs/extras/tools.md).
- `tone.ts`: `token` and `css` turn an `Ink` into a canvas colour or a CSS value.
