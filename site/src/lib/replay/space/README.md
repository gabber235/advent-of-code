## Spaces (`space/`)

Import from `#lib/replay/space/index.js`. Every space gives its marks the position interface in `space.ts` (`place`, `corner`, `unit`, `toward`, `copies`, `reduced`, and `addPaint` when it has a canvas), so any mark works in any space.

- `Grid2D.svelte`: cells from `cols` and `rows` or sparse `bounds`; optional `wrap`; a `camera` (zoom and pan); paints on a PixelCanvas with SVG marks and an HTML `overlay` (place with `cellBox`) aligned on top; holds 150 by 150 at 60 fps.
- `grid.ts`: `toLocal`, `wrapPos`, `shortestDelta`, `wrapCopies` for wrapping boards, `boundsOf` and `grow` (whole chunks) for sparse and growing ones, `clampCamera`, `cameraTransform`, `follow` (a dolly that holds still while the target is in the middle 60% of the view, `FOCUS`, and once it leaves glides until the target is centred; it returns a `FollowCamera` that carries its `goal`, to pass back in on the next frame) and `zoomTo`.
- `Voxels.svelte`: unit cubes in an isometric view, back to front with hidden faces dropped, shaded from one colour with light from the upper left; `extent` keeps the view still while voxels fall.
- `iso.ts`: `isoProject` (2:1 tiles), `depthOrder`, `voxelFaces`, `isoBounds`.
- `Plane.svelte`: continuous coordinates fitted to `fit` with even padding (or a fixed `view`), an oscilloscope graticule, optional `flipY`.
- `plane.ts`: `fitView`, `segmentIntersection`, `lineIntersection`, `polygonArea`, `niceStep`.
- `Polygon.svelte`: an outline traced by a vector beam with a bright head, then filled row by row as the beam scans down.
- `Line.svelte`: a segment drawn from one end with a bright head; `dashed` for guides.
- `Dot.svelte`: a point struck like phosphor (flares big, settles), with an optional pixel font label.
- `Crossing.svelte`: where two things meet: a flare throws out a ring, a small cross stays.
