/** Where the day's chips and letters sit inside an actor's box. */
import type { ActorView } from '#lib/replay/stage/index.js';

/** Height of the label line above an actor's body. */
export const LABEL = 24;

export interface Cells {
	cols: number;
	rows: number;
	size: number;
	x0: number;
	y0: number;
	/** The x of the grid's right edge. */
	right: number;
	at(i: number): { x: number; y: number };
}

/**
 * The columns and rows that give `n` square cells in `w` by `h` the largest size (at most `max`). Of
 * shapes with the same size the one with the fewest rows wins, so a short list stays on one row; the
 * rows are filled evenly (12 as 6 + 6, never 8 + 4), so a long list wraps into a tidy block.
 */
export function fit(n: number, w: number, h: number, max: number): { cols: number; rows: number } {
	let best = { cols: Math.max(1, n), rows: 1, size: 0 };
	for (let rows = 1; rows <= Math.max(1, n); rows++) {
		const cols = Math.ceil(n / rows);
		if (rows > 1 && Math.ceil(n / (rows - 1)) === cols) continue;
		const size = Math.min(w / cols, h / rows, max);
		if (size > best.size + 0.01) best = { cols, rows, size };
	}
	return { cols: best.cols, rows: best.rows };
}

/**
 * `n` cells laid in rows, centred in a body under the label row (and above `bottom` px kept free). The grid shape comes from `shape` (the box
 * the actor is gliding to), the cell size from `w` by `h` (the box shown now), so a gliding actor
 * scales smoothly instead of reflowing mid move. `at(i)` is the cell's centre; a short last row is centred.
 */
export function cells(n: number, w: number, h: number, max: number, shape = { w, h }, bottom = 0): Cells {
	const bodyH = Math.max(1, h - LABEL - bottom);
	const { cols, rows } = fit(n, shape.w, Math.max(1, shape.h - LABEL - bottom), max);
	const size = Math.max(4, Math.min(w / cols, bodyH / rows, max));
	const x0 = (w - cols * size) / 2;
	const y0 = LABEL + (bodyH - rows * size) / 2;
	const last = n - (rows - 1) * cols;
	const at = (i: number) => {
		const row = Math.floor(i / cols);
		const shift = row === rows - 1 ? ((cols - last) * size) / 2 : 0;
		return { x: x0 + shift + ((i % cols) + 0.5) * size, y: y0 + (row + 0.5) * size };
	};
	return { cols, rows, size, x0, y0, right: x0 + cols * size, at };
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** The local time of a part of a move that runs from `start` to `start + span` of the whole. */
export const within = (t: number, start: number, span: number) => clamp01((t - start) / span);

/**
 * `n` cells in an actor's box at this moment. While the box glides to a new slot, each cell travels
 * from its place in the old layout to its place in the new one (a row of five becoming 3 + 2) along
 * with the box, so nothing reflows in one frame.
 */
export function cellsIn(n: number, view: Pick<ActorView, 'rect' | 'glide'>, max: number, bottom = 0): Pick<Cells, 'size' | 'at' | 'right'> {
	const to = cells(n, view.rect.w, view.rect.h, max, undefined, bottom);
	if (!view.glide) return to;
	const { from: box, k } = view.glide;
	const from = cells(n, box.w, box.h, max, undefined, bottom);
	return {
		size: from.size + (to.size - from.size) * k,
		right: from.right + (to.right - from.right) * k,
		at: (i) => {
			const a = from.at(i);
			const b = to.at(i);
			return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
		}
	};
}

type Point = { x: number; y: number };

/** The point `f` (0 to 1) of the way along a path of straight legs, by length. */
export function along(points: readonly Point[], f: number): Point {
	const legs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
	const total = legs.reduce((a, b) => a + b, 0);
	if (total === 0) return points[0];
	let left = clamp01(f) * total;
	for (let i = 0; i < legs.length; i++) {
		if (left <= legs[i] || i === legs.length - 1) {
			const k = legs[i] === 0 ? 1 : Math.min(1, left / legs[i]);
			return { x: points[i].x + (points[i + 1].x - points[i].x) * k, y: points[i].y + (points[i + 1].y - points[i].y) * k };
		}
		left -= legs[i];
	}
	return points.at(-1)!;
}

/**
 * The way a letter flies from the input into an actor below it without crossing any text: straight
 * down into the actor's free top lane (`lane`, above everything it holds), along the lane, then down
 * into its place from the side where nothing stands yet (`side`: the x of an empty column).
 */
export function lanePath(from: Point, to: Point, lane: number, side = to.x): Point[] {
	return [from, { x: from.x, y: lane }, { x: side, y: lane }, { x: side, y: to.y }, to];
}
