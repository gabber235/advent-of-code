/** The largest whole pixel cell that fits `cols` by `rows` cells into a box, and the drawn size. */
export function fitCells(boxWidth: number, boxHeight: number, cols: number, rows: number, { max = Infinity }: { max?: number } = {}) {
	const fit = Math.floor(Math.min(boxWidth / Math.max(1, cols), boxHeight / Math.max(1, rows)));
	const cell = Math.max(1, Math.min(max, fit));
	return { cell, width: cell * cols, height: cell * rows };
}

/**
 * The whole cells of a straight line from cell (x0, y0) to cell (x1, y1), both ends included, one cell
 * per step along the longer axis (Bresenham), the same cells from either end. Ends are rounded to whole
 * cells first. For wires, rays and links drawn in pixels on a canvas, where an SVG line per link would
 * be thousands of elements.
 */
export function pixelLine(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
	let ax = Math.round(x0);
	let ay = Math.round(y0);
	let bx = Math.round(x1);
	let by = Math.round(y1);
	// Always walk from the smaller end, so a line drawn either way covers the same cells.
	if (bx < ax || (bx === ax && by < ay)) [ax, ay, bx, by] = [bx, by, ax, ay];
	const dx = Math.abs(bx - ax);
	const dy = -Math.abs(by - ay);
	const sx = ax < bx ? 1 : -1;
	const sy = ay < by ? 1 : -1;
	const out: { x: number; y: number }[] = [];
	let err = dx + dy;
	for (;;) {
		out.push({ x: ax, y: ay });
		if (ax === bx && ay === by) return out;
		const e2 = 2 * err;
		if (e2 >= dy) {
			err += dy;
			ax += sx;
		}
		if (e2 <= dx) {
			err += dx;
			ay += sy;
		}
	}
}

/** Draws into a PixelCanvas, in cells. Colours are CSS colours or Aurora tokens such as `--cool-a`. */
export interface Painter {
	readonly cols: number;
	readonly rows: number;
	/** Clears every cell to transparent. */
	clear(): void;
	/** Fills one cell. */
	cell(x: number, y: number, color: string): void;
	/** Fills a block of cells. */
	rect(x: number, y: number, width: number, height: number, color: string): void;
	/** A straight line of whole cells between two cells, both ends included (`pixelLine`). */
	line(x0: number, y0: number, x1: number, y1: number, color: string): void;
	/** Fills every cell from a dense row-major grid of values and a palette (an undefined colour skips). */
	grid(values: ArrayLike<number>, palette: readonly (string | undefined)[]): void;
	/** Draws at a fraction of full opacity, for trails and ghosts. */
	alpha(value: number): void;
}
