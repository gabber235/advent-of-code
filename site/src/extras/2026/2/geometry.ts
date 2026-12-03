/** Where the day's chips and letters sit inside an actor's box. */

/** Height of the label line above an actor's body. */
export const LABEL = 24;

export interface Cells {
	cols: number;
	rows: number;
	size: number;
	x0: number;
	y0: number;
	at(i: number): { x: number; y: number };
}

/** The columns and rows that give `n` square cells in `w` by `h` the largest size (at most `max`). */
export function fit(n: number, w: number, h: number, max: number): { cols: number; rows: number } {
	let best = { cols: Math.max(1, n), rows: 1, size: 0 };
	// Widest first, so of shapes with the same cell size the one with the fewest rows wins.
	for (let cols = Math.max(1, n); cols >= 1; cols--) {
		const rows = Math.ceil(n / cols);
		const size = Math.min(w / cols, h / rows, max);
		if (size > best.size + 0.01) best = { cols, rows, size };
	}
	return { cols: best.cols, rows: best.rows };
}

/**
 * `n` cells laid in rows, centred in a body under the label. The grid shape comes from `shape` (the box
 * the actor is gliding to), the cell size from `w` by `h` (the box shown now), so a gliding actor
 * scales smoothly instead of reflowing mid move. `at(i)` is the cell's centre.
 */
export function cells(n: number, w: number, h: number, max: number, shape = { w, h }): Cells {
	const bodyH = Math.max(1, h - LABEL);
	const { cols, rows } = fit(n, shape.w, Math.max(1, shape.h - LABEL), max);
	const size = Math.max(4, Math.min(w / cols, bodyH / rows, max));
	const x0 = (w - cols * size) / 2;
	const y0 = LABEL + (bodyH - rows * size) / 2;
	return { cols, rows, size, x0, y0, at: (i) => ({ x: x0 + ((i % cols) + 0.5) * size, y: y0 + (Math.floor(i / cols) + 0.5) * size }) };
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** The local time of a part of a move that runs from `start` to `start + span` of the whole. */
export const within = (t: number, start: number, span: number) => clamp01((t - start) / span);
