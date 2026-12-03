/**
 * v3's long train: one flat car per line of the input, each with its index, a `targets` plate over a
 * `targetCounts` plate, the deck and its wheels. Bands from the top: the crane's rail and the lane its
 * loads travel in, the row of the `j` mark, the indices, the two plates, the deck, the lamp of `i`
 * under it. On an example the cars keep a readable size and the train scrolls to keep the car the
 * code looks at in view; on the developer's input every car is a two pixel cell in a field.
 */
import { binGrid } from './bins';
import { clamp01, type Point } from './world';

export const RAIL = 3;

export function cars(w: number, h: number, n: number) {
	const gutter = w < 520 ? 50 : 92;
	const view = Math.max(40, w - gutter - 4);
	const pitch = Math.max(40, Math.min(56, view / Math.max(1, n)));
	const carW = pitch - 5;
	const pH = Math.max(15, Math.min(28, (h - 70) / 3.2, carW * 0.7));
	const cH = pH * 0.9;
	const used = RAIL + 6 + cH + 8 + 9 + 8 + 2 * pH + 4 + 3 + 16;
	const y0 = Math.max(0, (h - used) / 2);
	const lane = y0 + RAIL + 6 + cH / 2;
	const jY = lane + cH / 2 + 6;
	const indexY = jY + 7;
	const yT = indexY + 9 + pH / 2;
	const yC = yT + pH + 4;
	const deck = yC + pH / 2 + 3;
	const total = n * pitch;
	/** Whole cars in view, so no car stands cut by the strip's edge at rest. */
	const cols = Math.max(1, Math.min(n, Math.floor(view / pitch)));
	const x0 = gutter + (view - cols * pitch) / 2;
	return {
		gutter,
		view,
		pitch,
		carW,
		pH,
		cH,
		lane,
		jY,
		indexY,
		yT,
		yC,
		deck,
		total,
		/** The rail across the top, above the lane. */
		rail: y0 + RAIL,
		/** Where the crane holds `number` before it stencils it: over the left end of the train. */
		hold: { x: gutter + 6 + carW / 2, y: lane } as Point,
		/** Car `c`'s centre x on the strip, before scrolling. */
		x: (c: number) => c * pitch + pitch / 2,
		/** The strip's window: whole cars from `x0`. */
		x0,
		viewW: cols * pitch,
		/** How far the strip is scrolled, in whole cars, to keep car `c` in view near the middle. */
		scroll: (c: number) => Math.max(0, Math.min(n - cols, c - Math.floor(cols / 2))) * pitch,
		/** Car `c`'s centre in the box, at a scroll. */
		at: (c: number, scroll: number, row: 'targets' | 'targetCounts' = 'targets'): Point => ({ x: x0 + c * pitch + pitch / 2 - scroll, y: row === 'targets' ? yT : yC })
	};
}

/** The car the code looks at, which the strip follows: `j` while a count bubbles forward, else `i`. */
export function focusOf(line: number, vars: Readonly<Record<string, unknown>>): number {
	const j = typeof vars.j === 'number' ? vars.j : null;
	const i = typeof vars.i === 'number' ? vars.i : 0;
	const bubbling = (line >= 27 && line <= 32) || (line >= 63 && line <= 68) || line === 78 || line === 79;
	return bubbling && j !== null ? j : i;
}

/** The field of pixel cars on the developer's input, under the same bands. */
export function field(w: number, h: number, n: number) {
	const top = RAIL + 26;
	const g = binGrid(n, w - 16, Math.max(10, h - top - 10), 6, 2);
	return { g, x: 8, y: top, at: (c: number): Point => ({ x: 8 + g.at(c).x, y: top + g.at(c).y }) };
}

/** A path through the field from car `a` to car `b`, along the rows, for a mark that glides between them. */
export function rowPath(f: ReturnType<typeof field>, a: number, b: number): Point[] {
	const step = a <= b ? 1 : -1;
	const points: Point[] = [f.at(a)];
	const cols = f.g.cols;
	let c = a;
	while (Math.floor(c / cols) !== Math.floor(b / cols)) {
		const rowEnd = step > 0 ? (Math.floor(c / cols) + 1) * cols - 1 : Math.floor(c / cols) * cols;
		points.push(f.at(rowEnd));
		c = rowEnd + step;
		points.push(f.at(c));
	}
	points.push(f.at(b));
	return points;
}

export const ease01 = clamp01;
