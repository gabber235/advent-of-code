/** The largest whole pixel cell that fits `cols` by `rows` cells into a box, and the drawn size. */
export function fitCells(boxWidth: number, boxHeight: number, cols: number, rows: number, { max = Infinity }: { max?: number } = {}) {
	const fit = Math.floor(Math.min(boxWidth / Math.max(1, cols), boxHeight / Math.max(1, rows)));
	const cell = Math.max(1, Math.min(max, fit));
	return { cell, width: cell * cols, height: cell * rows };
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
	/** Fills every cell from a dense row-major grid of values and a palette (an undefined colour skips). */
	grid(values: ArrayLike<number>, palette: readonly (string | undefined)[]): void;
	/** Draws at a fraction of full opacity, for trails and ghosts. */
	alpha(value: number): void;
}
