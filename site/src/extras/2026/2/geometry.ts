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
 * `n` cells laid in rows, centred in a body under the label. The grid shape comes from `shape` (the box
 * the actor is gliding to), the cell size from `w` by `h` (the box shown now), so a gliding actor
 * scales smoothly instead of reflowing mid move. `at(i)` is the cell's centre; a short last row is centred.
 */
export function cells(n: number, w: number, h: number, max: number, shape = { w, h }): Cells {
	const bodyH = Math.max(1, h - LABEL);
	const { cols, rows } = fit(n, shape.w, Math.max(1, shape.h - LABEL), max);
	const size = Math.max(4, Math.min(w / cols, bodyH / rows, max));
	const x0 = (w - cols * size) / 2;
	const y0 = LABEL + (bodyH - rows * size) / 2;
	const last = n - (rows - 1) * cols;
	const at = (i: number) => {
		const row = Math.floor(i / cols);
		const shift = row === rows - 1 ? ((cols - last) * size) / 2 : 0;
		return { x: x0 + shift + ((i % cols) + 0.5) * size, y: y0 + (row + 0.5) * size };
	};
	return { cols, rows, size, x0, y0, at };
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** The local time of a part of a move that runs from `start` to `start + span` of the whole. */
export const within = (t: number, start: number, span: number) => clamp01((t - start) / span);
