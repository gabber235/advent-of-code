/**
 * 2026, day 3, Foggy Forest: the comic panel. Four trees stand lit in a square in a misty forest; fog
 * drifts through, and the lit trees twinkle one after another. On hover the guide's tap turns the
 * square on its centre: the corners flash and cool, and the trees halfway along its edges light up
 * clockwise into a diamond, which holds while the pointer stays.
 *
 * Core: 17 by 11 cells, the eight trees of the square and the diamond. Around it, more forest and fog.
 *
 * | motion                                              | ms        |
 * | fog drifts right, one cell per 500 ms (16 a loop)   | 0 to 8000 |
 * | a lit corner twinkles, clockwise, one per 2000 ms   | 0 to 8000 |
 * | hover: the corners flash                            | 0 to 150  |
 * | hover: corners cool, the diamond lights, clockwise  | 150 to 450|
 * | hover: the diamond holds                            | 450 on    |
 */
import { Canvas } from '#lib/scene.js';
import type { Tone } from '#lib/replay/surface/ascii.js';

export const core = { cols: 17, rows: 11 };
export const PERIOD = 8000;
export const STILL = 1000;

const TREE = [' ^ ', '/^\\', ' | '];
/** Tops left of the trees in the core: the square's corners, clockwise from top left, then its edges' midpoints. */
const CORNERS = [
	[2, 0],
	[12, 0],
	[12, 8],
	[2, 8]
] as const;
const MIDPOINTS = [
	[7, 0],
	[12, 4],
	[7, 8],
	[2, 4]
] as const;
const FOG = '-- -   ---  - . ';

function tree(canvas: Canvas, x: number, y: number, body: Tone, top: Tone = body, star = false) {
	canvas.sprite(x, y, TREE, (ch) => (ch === '|' ? 'dim' : body));
	canvas.set(x + 1, y, star ? '*' : '^', top);
}

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const ox = Math.floor((grid.cols - core.cols) / 2);
	const oy = Math.floor((grid.rows - core.rows) / 2);
	const inCore = (x: number, y: number, w: number, h: number) => x + w > ox - 1 && x < ox + core.cols + 1 && y + h > oy - 1 && y < oy + core.rows + 1;

	// Fog: full bands between the core's tree rows, and every fourth row beyond, drifting right.
	const shift = Math.floor(t / 500);
	for (let y = 0; y < grid.rows; y++) {
		if ((y - oy - 3 + 400) % 4 !== 0) continue;
		for (let x = 0; x < grid.cols; x++) {
			const ch = FOG[(((x - shift + y * 5) % FOG.length) + FOG.length) % FOG.length];
			if (ch !== ' ') canvas.set(x, y, ch, ch === '.' ? 'dim' : 'line');
		}
	}

	// The forest around the core: dim trees on a staggered lattice wherever they clear the core.
	for (let k = 0, y = oy % 4; y + 3 <= grid.rows; k++, y += 4)
		for (let x = (k % 2) * 3 - 1; x < grid.cols; x += 6) if (!inCore(x, y, 3, 3)) canvas.sprite(x, y, TREE, 'line');

	// The square, or on hover the diamond.
	const h = hover ?? -1;
	const twinkle = Math.floor(t / 2000) % 4;
	const twinkling = t % 2000 < 300;
	CORNERS.forEach(([x, y], i) => {
		const tone: Tone = h < 0 ? 'warm' : h < 150 ? 'hot' : 'mid';
		tree(canvas, ox + x, oy + y, tone, tone, h < 0 && twinkling && twinkle === i);
	});
	MIDPOINTS.forEach(([x, y], i) => {
		const lit = h >= 150 + i * 75;
		tree(canvas, ox + x, oy + y, lit ? 'warm' : 'mid', lit && h < 450 ? 'hot' : lit ? 'warm' : 'mid');
	});

	return canvas.frame();
}
