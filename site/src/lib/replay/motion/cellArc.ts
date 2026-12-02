/**
 * A thrown thing's flight on a character grid, where everything moves in whole cells. Rows grow
 * downward. The path is a parabola from `from` to `to` through a peak row, drawn as a chain of cells
 * that step at most one cell per axis, so it reads as a curve at any frame rate, never as up, across,
 * down.
 */
import type { Point } from './motion';

/** Whether a cell is taken by something a flying thing must not cross. */
export type CellMask = (x: number, y: number) => boolean;

export interface CellArcOptions {
	/** The highest row to aim for; raised (made smaller) until the path is clear. Defaults to 3 rows above the higher end, the craft guide's least rise. */
	peak?: number;
	/** Cells to fly over; the start and end cells are not checked. */
	mask?: CellMask;
	/** The flying thing's footprint in cells, from its top left. */
	width?: number;
	height?: number;
	/** The highest row the peak may reach. */
	top?: number;
}

export interface CellArc {
	/** Every cell of the flight, start and end included; one per frame. */
	cells: readonly Point[];
	/** The peak row the path settled on. */
	peak: number;
	/** The cell `t` (0 to 1) of the way through the flight: frames are evenly spaced along the path. */
	at(t: number, reduced?: boolean): Point;
}

/** The craft guide's least share of flight frames that change column. */
export const ARC_COLUMN_SHARE = 2 / 3;

/**
 * The flight from `from` to `to`, its peak raised until no cell of the path (over the flyer's whole
 * footprint) hits `mask`. Throws when no peak down to `top` clears, or when the ends are so close for
 * the rise that fewer than two thirds of the frames would change column: move the ends apart.
 */
export function cellArc(from: Point, to: Point, { peak, mask, width = 1, height = 1, top = 0 }: CellArcOptions = {}): CellArc {
	if (from.x === to.x) throw new RangeError('cellArc needs the ends in different columns');
	let p = Math.min(peak ?? Math.min(from.y, to.y) - 3, from.y, to.y);
	for (; p >= top; p--) {
		const cells = trace(from, to, p);
		if (mask && blocked(cells, mask, width, height)) continue;
		const across = Math.abs(to.x - from.x) / (cells.length - 1);
		if (across < ARC_COLUMN_SHARE - 1e-9)
			throw new RangeError(`cellArc at peak ${p} changes column on ${Math.round(across * 100)}% of frames; move the ends apart or lower the peak`);
		return {
			cells,
			peak: p,
			at(t, reduced = false) {
				if (reduced || t >= 1) return { ...to };
				if (t <= 0) return { ...from };
				return { ...cells[Math.round(t * (cells.length - 1))] };
			}
		};
	}
	throw new RangeError(`cellArc finds no clear path between rows ${top} and ${Math.min(from.y, to.y)}`);
}

/** The parabola through both ends with its top at row `peak`, walked one column at a time. */
function trace(from: Point, to: Point, peak: number): Point[] {
	const dx = to.x - from.x;
	const sx = Math.sign(dx);
	const h0 = Math.sqrt(from.y - peak);
	const h1 = Math.sqrt(to.y - peak);
	// The vertex splits the run in the ratio of the square roots of each side's rise.
	const xv = h0 + h1 === 0 ? from.x + dx / 2 : from.x + (dx * h0) / (h0 + h1);
	const span = h0 >= h1 ? xv - from.x : to.x - xv;
	const a = span === 0 ? 0 : Math.max(h0, h1) ** 2 / span ** 2;
	const target = (x: number) => (x === to.x ? to.y : Math.round(peak + a * (x - xv) ** 2));
	const cells: Point[] = [{ ...from }];
	let y = from.y;
	for (let i = 1; i <= Math.abs(dx); i++) {
		const x = from.x + sx * i;
		const ty = target(x);
		// Steeper than one row per column: climb or drop in the column first.
		while (Math.abs(ty - y) > 1) {
			y += Math.sign(ty - y);
			cells.push({ x: x - sx, y });
		}
		y += Math.sign(ty - y);
		cells.push({ x, y });
	}
	return cells;
}

function blocked(cells: readonly Point[], mask: CellMask, width: number, height: number): boolean {
	for (let i = 1; i < cells.length - 1; i++)
		for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) if (mask(cells[i].x + dx, cells[i].y + dy)) return true;
	return false;
}
