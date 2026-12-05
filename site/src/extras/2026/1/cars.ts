/**
 * v3's long train: one flat car per line of the input, each with a `targets` plate over a
 * `targetCounts` plate, the deck, its wheels and its index under the deck. On an example the train
 * folds onto rows of at most ten cars, whole cars only, so every car shows at a readable size on any
 * stage: the crane's rail runs along the top, its loads travel in the lane under it, and each row has
 * a band for the `j` mark and what a test gave, above its plates. On the developer's input the two
 * arrays are two pixel fields, one cell per car, `targets` over `targetCounts`.
 *
 * At the left, straight over the engine's plate on the track below, a strip is kept empty from the
 * rail down: the return's crane lowers each code there into the plate, so a load never passes over a
 * car, a plate or a name. The row names stand right of the strip; where they would leave the cars too
 * little room (a phone) they stand once in a legend under the train instead.
 */
import { NARROW } from '#lib/replay/stage/index.js';
import { binGrid } from './bins';
import { type Point } from './world';

export const RAIL = 3;
/** The most cars on one row of the fold. */
const ROW = 10;
/** The engine stands at the left of the track this far in. */
export const ENGINE_X = 2;

/** The engine's width on a track `w` wide: its plate holds a six digit product. */
export const engineWidth = (w: number) => (w < NARROW ? 92 : Math.max(124, Math.min(150, w * 0.24)));
/** The width of a load the return's crane carries into the engine's plate. */
export const loadWidth = (w: number) => (w < NARROW ? 20 : 30);

/** The strip over the engine's plate (its centre, `Engine`'s plate centre) that the return lowers loads in. */
export function strip(w: number) {
	const x = ENGINE_X + 14 + (engineWidth(w) - 44) / 2;
	const half = loadWidth(w) / 2 + 4;
	return { x, left: x - half, right: x + half };
}

/** The row names' width at 11 px, `targetCounts` the longest. */
const NAMES = 84;

export function cars(w: number, h: number, n: number) {
	const lane0 = strip(w);
	// Names beside the rows when the cars keep at least 28 px a car that way, else a legend under them.
	const besideW = w - lane0.right - 6 - NAMES;
	const beside = besideW >= Math.min(n, ROW) * 28;
	const x0Left = beside ? lane0.right + 6 + NAMES : lane0.right + 3;
	const view = Math.max(40, w - x0Left - 4);
	const cols = Math.max(1, Math.min(n, ROW, Math.floor(view / 18)));
	const rows = Math.max(1, Math.ceil(n / cols));
	const pitch = Math.min(72, view / cols);
	const carW = pitch - Math.min(5, Math.max(3, pitch * 0.12));
	// Each row: the band of the j mark and the verdicts, two plates, the deck with its wheels and the
	// index under it. The rail and the crane's lane stand once, above the first row; the legend, when
	// there is one, under the last.
	const band = 16;
	const under = 22;
	const legend = beside ? 0 : 14;
	const top = RAIL + 8;
	const pH = Math.max(14, Math.min(40, carW * 1.2, (h - top - 10 - legend - rows * (band + under + 4)) / (0.9 + rows * 2)));
	const cH = pH * 0.9;
	const rowH = band + 2 * pH + 4 + under;
	const used = top + cH + 10 + rows * rowH + legend;
	const y0 = Math.max(0, (h - used) / 2);
	const rail = y0 + RAIL;
	const lane = y0 + top + cH / 2;
	const rowTop = (r: number) => y0 + top + cH + 10 + r * rowH;
	const x0 = x0Left + (view - cols * pitch) / 2;
	const rowOf = (c: number) => Math.floor(c / cols);
	const geo = (r: number) => {
		const t = rowTop(r);
		return { jY: t + band / 2, yT: t + band + pH / 2, yC: t + band + pH + 4 + pH / 2, deck: t + band + 2 * pH + 4 + 3 };
	};
	return {
		/** Where the row names stand (beside each row), or null with the legend at `legendY`. */
		names: beside ? { x: lane0.right + 6, room: NAMES } : null,
		legendY: rowTop(rows) + legend / 2,
		strip: lane0,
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
		hold: { x: x0 + pitch / 2, y: lane } as Point,
		/** Car `c`'s plate centre on its row. */
		at: (c: number, which: 'targets' | 'targetCounts' = 'targets'): Point => {
			const g = geo(rowOf(c));
			return { x: x0 + (c % cols) * pitch + pitch / 2, y: which === 'targets' ? g.yT : g.yC };
		}
	};
}

/**
 * The developer's input: `targets` and `targetCounts` as two pixel fields of the same grid, one
 * cell per car, each named above it, right of the return's strip. A cell of `targets` is lit when its
 * car holds a code; a cell of `targetCounts` is as bright as its count.
 */
export function field(w: number, h: number, n: number) {
	const top = RAIL + 22;
	const label = 16;
	const x = strip(w).right + 6;
	const fw = Math.max(20, w - x - 8);
	const each = Math.max(10, (h - top - 2 * label - 12) / 2);
	const fit = binGrid(n, fw, each, 8);
	const fieldH = fit.rows * (fit.cell + 1) - 1;
	// The same grid in a box of exactly its height, as `Bins` draws it there.
	const g = binGrid(n, fw, fieldH, 8);
	const y1 = top + label;
	const y2 = y1 + fieldH + 8 + label;
	return {
		g,
		x,
		y1,
		y2,
		h: fieldH,
		w: fw,
		label1: y1 - label + 2,
		label2: y2 - label + 2,
		at: (c: number, which: 'targets' | 'targetCounts' = 'targets'): Point => ({ x: x + g.at(c).x, y: (which === 'targets' ? y1 : y2) + g.at(c).y })
	};
}
