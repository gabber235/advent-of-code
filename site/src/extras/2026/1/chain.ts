/**
 * Where v1's pipeline stands inside its box. While the chain counts, three stations stand along the
 * top (`lineSequence()`, `map`, `groupingBy`) under the crane's rail, with the `eachCount()` floor
 * below; a lane between them is kept free for the crane's loads. While it orders, `entries` is a row
 * of cards near the top and the sorted list a row near the bottom, each with its name in a gutter at
 * the left so no card ever passes over a word. The train below reads `rows(...).sorted` to know where
 * the cards it takes come from.
 */
import { binGrid } from './bins';
import { floor } from './floor';
import { LABEL, type Point } from './world';

export const RAIL = 3;
export const GUTTER = 62;

export function stations(w: number, h: number) {
	const stH = Math.max(30, Math.min(56, h * 0.22));
	const stW = Math.max(40, Math.min(w / 3 - 14, 150));
	const top = RAIL + 8;
	const item = { w: Math.min(stW * 0.62, 58), h: Math.min(stH * 0.62, 28) };
	const lane = top + stH + 16 + Math.max(10, Math.min(20, h * 0.06));
	const floorTop = lane + 14;
	return {
		stH,
		stW,
		top,
		item,
		lane,
		/** The centre of station `k`'s load; in `groupingBy` it stands to the right, clear of the station's name below. */
		at: (k: number): Point => ({ x: ((k + 0.5) * w) / 3 + (k === 2 ? stW / 2 - item.w / 2 - 6 : 0), y: top + stH / 2 }),
		/** The station's own centre. */
		mid: (k: number) => ((k + 0.5) * w) / 3,
		labelY: top + stH + 3,
		/** The floor's name sits under its tags, where no crate ever passes. */
		floorLabel: h - 14,
		floorTop
	};
}

export function countFloor(w: number, h: number, cols: number, most: number) {
	const s = stations(w, h);
	const f = floor(cols, most, w, Math.max(30, h - s.floorTop - 15));
	return {
		...f,
		top: s.floorTop,
		slot: (k: number, j: number): Point => {
			const p = f.slot(k, j);
			return { x: p.x, y: p.y + s.floorTop };
		},
		tag: (k: number): Point => {
			const p = f.tag(k);
			return { x: p.x, y: p.y + s.floorTop };
		}
	};
}

/** The two rows of the ordering: `entries` and the sorted list, as cards (an example) or pixel fields (the developer's input). */
export function rows(w: number, h: number, n: number, mine: boolean) {
	const rowW = Math.max(40, w - GUTTER - 6);
	const cardW = Math.max(26, Math.min(rowW / Math.max(1, n) - 6, 66));
	const cardH = Math.max(16, Math.min(28, cardW * 0.62, h * 0.2));
	const entriesY = Math.max(cardH / 2 + 6, h * 0.24);
	const sortedY = Math.min(h - cardH / 2 - 6, h * 0.72);
	const slot = (y: number) => (k: number): Point => ({ x: GUTTER + (rowW - n * (cardW + 6) + 6) / 2 + k * (cardW + 6) + cardW / 2, y });
	const half = Math.max(12, (sortedY - entriesY) / 2 - 8);
	const bins = (y: number) => {
		const g = binGrid(n, rowW, half * 2, 8);
		return { g, x: GUTTER, y: y - half, w: rowW, h: half * 2, at: (k: number): Point => ({ x: GUTTER + g.at(k).x, y: y - half + g.at(k).y }) };
	};
	return {
		cardW,
		cardH,
		entriesY,
		sortedY,
		lane: (entriesY + sortedY) / 2,
		entries: mine ? bins(entriesY).at : slot(entriesY),
		sorted: mine ? bins(sortedY).at : slot(sortedY),
		bins,
		labelX: 8
	};
}

export { LABEL };
