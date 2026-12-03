/**
 * v3's long train: one flat car per line of the input, each with a `targets` plate over a
 * `targetCounts` plate, the deck, its wheels and its index under the deck. On an example the train
 * folds onto rows of at most ten cars, whole cars only, so every car shows at a readable size on any
 * stage: the crane's rail runs along the top, its loads travel in the lane under it, and each row has
 * a band for the `j` mark and what a test gave, above its plates. On the developer's input the two
 * arrays are two pixel fields, one cell per car, `targets` over `targetCounts`.
 */
import { binGrid } from './bins';
import { type Point } from './world';

export const RAIL = 3;
/** The most cars on one row of the fold. */
const ROW = 10;

export function cars(w: number, h: number, n: number) {
	// Wide enough that a code the crane lowers into the engine below passes left of the first car.
	const gutter = w < 520 ? 62 : 92;
	const view = Math.max(40, w - gutter - 8);
	const cols = Math.max(1, Math.min(n, ROW, Math.floor(view / 20)));
	const rows = Math.max(1, Math.ceil(n / cols));
	const pitch = Math.min(72, view / cols);
	const carW = pitch - 5;
	// Each row: the band of the j mark and the verdicts, two plates, the deck with its wheels and the
	// index under it. The rail and the crane's lane stand once, above the first row.
	const band = 16;
	const under = 22;
	const top = RAIL + 8;
	const pH = Math.max(14, Math.min(40, carW * 1.2, (h - top - 10 - rows * (band + under + 4)) / (0.9 + rows * 2)));
	const cH = pH * 0.9;
	const rowH = band + 2 * pH + 4 + under;
	const used = top + cH + 10 + rows * rowH;
	const y0 = Math.max(0, (h - used) / 2);
	const rail = y0 + RAIL;
	const lane = y0 + top + cH / 2;
	const rowTop = (r: number) => y0 + top + cH + 10 + r * rowH;
	const x0 = gutter + (view - cols * pitch) / 2;
	const rowOf = (c: number) => Math.floor(c / cols);
	const geo = (r: number) => {
		const t = rowTop(r);
		return { jY: t + band / 2, yT: t + band + pH / 2, yC: t + band + pH + 4 + pH / 2, deck: t + band + 2 * pH + 4 + 3 };
	};
	return {
		gutter,
		cols,
		rows,
		pitch,
		carW,
		pH,
		cH,
		lane,
		rail,
		x0,
		viewW: cols * pitch,
		/** The band each row spans, for the strip that rolls the cars in. */
		top: rowTop(0),
		bottom: rowTop(rows),
		rowOf,
		row: geo,
		/** Where the crane holds `number` before it stencils it: over the left end of the first row. */
		hold: { x: x0 + carW / 2 + 2, y: lane } as Point,
		/** Car `c`'s plate centre on its row. */
		at: (c: number, which: 'targets' | 'targetCounts' = 'targets'): Point => {
			const g = geo(rowOf(c));
			return { x: x0 + (c % cols) * pitch + pitch / 2, y: which === 'targets' ? g.yT : g.yC };
		}
	};
}

/**
 * The developer's input: `targets` and `targetCounts` as two pixel fields of the same grid, one
 * cell per car, each named above it. A cell of `targets` is lit when its car holds a code; a cell of
 * `targetCounts` is as bright as its count.
 */
export function field(w: number, h: number, n: number) {
	const top = RAIL + 22;
	const label = 16;
	const each = Math.max(10, (h - top - 2 * label - 12) / 2);
	const fit = binGrid(n, w - 16, each, 8);
	const fieldH = fit.rows * (fit.cell + 1) - 1;
	// The same grid in a box of exactly its height, as `Bins` draws it there.
	const g = binGrid(n, w - 16, fieldH, 8);
	const y1 = top + label;
	const y2 = y1 + fieldH + 8 + label;
	return {
		g,
		x: 8,
		y1,
		y2,
		h: fieldH,
		w: w - 16,
		label1: y1 - label + 2,
		label2: y2 - label + 2,
		at: (c: number, which: 'targets' | 'targetCounts' = 'targets'): Point => ({ x: 8 + g.at(c).x, y: (which === 'targets' ? y1 : y2) + g.at(c).y })
	};
}
