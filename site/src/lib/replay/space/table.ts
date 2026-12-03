/** A DP table or matrix: which cells a cell is computed from, and an order that respects that. */

export interface Cell {
	row: number;
	col: number;
}

export interface TableSize {
	rows: number;
	cols: number;
}

/** The cells `cell` reads, by `[row, col]` offsets, that fall inside the table, in offset order. */
export function sources(cell: Cell, offsets: readonly (readonly [number, number])[], { rows, cols }: TableSize): Cell[] {
	const out: Cell[] = [];
	for (const [dr, dc] of offsets) {
		const row = cell.row + dr;
		const col = cell.col + dc;
		if (row >= 0 && row < rows && col >= 0 && col < cols) out.push({ row, col });
	}
	return out;
}

/**
 * Every cell once, in the order a table fills: `rows` left to right, top to bottom, or `diagonals`
 * one anti-diagonal at a time, top right to bottom left within each. Both put a cell after every
 * cell up, left, or up and left of it.
 */
export function fillOrder({ rows, cols }: TableSize, order: 'rows' | 'diagonals' = 'rows'): Cell[] {
	const out: Cell[] = [];
	if (order === 'rows') {
		for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) out.push({ row, col });
		return out;
	}
	for (let s = 0; s <= rows + cols - 2; s++)
		for (let row = Math.max(0, s - cols + 1); row <= Math.min(rows - 1, s); row++) out.push({ row, col: s - row });
	return out;
}

/**
 * An arrow from cell `from` to cell `to` on a grid of `size` pixel cells: from centre to centre,
 * cut back by `inset` of a cell at each end, so it never covers the digits it joins.
 */
export function arrow(from: Cell, to: Cell, size: number, inset = 0.3) {
	const x1 = (from.col + 0.5) * size;
	const y1 = (from.row + 0.5) * size;
	const x2 = (to.col + 0.5) * size;
	const y2 = (to.row + 0.5) * size;
	const len = Math.hypot(x2 - x1, y2 - y1) || 1;
	const cut = size * inset;
	const ux = ((x2 - x1) / len) * cut;
	const uy = ((y2 - y1) / len) * cut;
	return { x1: x1 + ux, y1: y1 + uy, x2: x2 - ux, y2: y2 - uy };
}
