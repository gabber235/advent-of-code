/**
 * Many small things as a field of pixels, on the developer's input: one cell per map entry or car,
 * row after row, in whole pixels so the edges stay crisp. `at(i)` is the centre of cell `i`.
 */
export interface BinGrid {
	cols: number;
	rows: number;
	/** Cell size and pitch in px. */
	cell: number;
	pitch: number;
	x0: number;
	y0: number;
	at(i: number): { x: number; y: number };
}

/** `n` cells in `w` by `h`, as large as fit (whole px, at most `max`), a one px gap between. */
export function binGrid(n: number, w: number, h: number, max = 12, tall = 1): BinGrid {
	let best = { cols: n, rows: 1, cell: 1 };
	for (let cell = max; cell >= 1; cell--) {
		const pitch = cell + 1;
		const cols = Math.max(1, Math.floor((w + 1) / pitch));
		const rows = Math.ceil(n / cols);
		if (rows * (cell * tall + 1) <= h + 1) {
			best = { cols, rows, cell };
			break;
		}
	}
	const { cols, rows, cell } = best;
	const pitch = cell + 1;
	const x0 = Math.floor((w - (Math.min(n, cols) * pitch - 1)) / 2);
	const y0 = Math.floor((h - (rows * (cell * tall + 1) - 1)) / 2);
	return { cols, rows, cell, pitch, x0, y0, at: (i) => ({ x: x0 + (i % cols) * pitch + cell / 2, y: y0 + Math.floor(i / cols) * (cell * tall + 1) + (cell * tall) / 2 }) };
}

/** A count's brightness step, 0 (empty) to 4, on the scale of the largest count. */
export const level = (count: number, most: number) => (count <= 0 ? 0 : 1 + Math.min(3, Math.floor(((count - 1) / Math.max(1, most)) * 4)));
