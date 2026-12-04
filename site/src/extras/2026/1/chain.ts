/**
 * Where v1's pipeline stands inside its box. While the chain counts, three stations stand along the
 * top (`lineSequence()`, `map`, `groupingBy`) under the crane's rail, with the `eachCount()` floor
 * below; a lane between them is kept free for the crane's loads. While it orders (see `rows`), the
 * floor's tag row becomes `entries` in place and the sorted list fills a row near the top, named in a
 * gutter at the left. The train below reads the same `rows` to know where the cards it takes come from.
 */
import { binGrid } from './bins';
import { floor } from './floor';
import { firstCar } from './train';
import { entriesOf, LABEL, numbers, type Point } from './world';

export const RAIL = 3;
export const GUTTER = 62;

export function stations(w: number, h: number) {
	const stH = Math.max(30, Math.min(56, h * 0.22));
	const stW = Math.max(40, Math.min(w / 3 - 14, 150));
	const top = RAIL + 8;
	const item = { w: Math.min(stW * 0.62, 58), h: Math.min(stH * 0.62, 28) };
	const labelY = top + stH + 3;
	// The crane's claw rides 9 px over its load's top: the lane keeps it clear of the station names.
	const lane = Math.max(top + stH + 16 + Math.max(10, Math.min(20, h * 0.06)), labelY + 14 + 3 + 9 + item.h / 2);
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
		labelY,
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

/**
 * The two rows of the ordering. On an example, `entries` is the floor's own tag row (each tag flips
 * into its entry card where it stands, line 11) and the sorted list fills a row near the top, named in
 * the gutter. Between them runs the lane the crane carries cards in: a card leaves its row straight out
 * of its own slot, travels in the lane and goes straight into its new slot. The sorted row's slots
 * stand `pitch` apart from the train's first car, so its first three slots stand right over the three
 * flat cars: `take(3)` lowers each card straight down onto its car, and no cable ever reaches past a
 * card it does not carry. On the developer's input both rows are pixel fields, `entries` on top and
 * the sorted list below, each named in the gutter.
 */
export function rows(w: number, h: number, n: number, most: number, mine: boolean) {
	const rowW = Math.max(40, w - GUTTER - 6);
	if (!mine) {
		const fl = countFloor(w, h, n, most);
		const car = firstCar(w);
		const pitch = (w - car.x - 3) / Math.max(1, n);
		// A phone leaves about 26 px a slot behind the engine: the cards keep a 3 px gap there.
		const cardW = Math.min(pitch - Math.max(3, pitch * 0.12), 66);
		const cardH = Math.max(16, Math.min(28, cardW * 0.62, h * 0.12));
		const sortedY = Math.max(RAIL + 18 + cardH / 2, h * 0.2);
		const entriesY = fl.tag(0).y;
		return {
			pitch,
			cardW,
			cardH,
			/** An entry card is its floor tag, flipped: the tag's size. */
			entryW: Math.min(fl.colW - 6, 64),
			entryH: fl.tagH,
			entriesY,
			sortedY,
			lane: (sortedY + cardH / 2 + entriesY - fl.tagH / 2) / 2,
			/** The lane under the chain's rows, at its foot: the entries row once it is gone. */
			under: entriesY,
			park: parkOf(w),
			entries: (k: number): Point => fl.tag(k),
			/** Slot `k`, centred over where car `k` would stand. */
			sorted: (k: number): Point => ({ x: car.x + k * pitch + (pitch - car.gap) / 2, y: sortedY }),
			bins: null,
			labelX: 8
		};
	}
	const cardH = 16;
	const entriesY = Math.max(cardH * 1.5 + 12, h * 0.28);
	const sortedY = Math.min(h - cardH * 1.5 - 12, h * 0.66);
	const half = Math.max(12, (sortedY - entriesY) / 2 - 8);
	const bins = (y: number) => {
		const g = binGrid(n, rowW, half * 2, 8);
		return { g, x: GUTTER, y: y - half, w: rowW, h: half * 2, at: (k: number): Point => ({ x: GUTTER + g.at(k).x, y: y - half + g.at(k).y }) };
	};
	return {
		pitch: null,
		cardW: 40,
		cardH,
		entryW: 40,
		entryH: cardH,
		entriesY,
		sortedY,
		lane: (entriesY + sortedY) / 2,
		/** The lane under the sorted field, at the chain's foot, for the cards the train takes. */
		under: Math.max(sortedY + half + 10, h - 10),
		park: parkOf(w),
		entries: bins(entriesY).at,
		sorted: bins(sortedY).at,
		bins,
		labelX: 8
	};
}

/** The shape of the counted map (`eachCount()` once done): its columns, its tallest count, its keys in map order. */
export function counted(final: unknown, mine: boolean) {
	const pairs = entriesOf(final);
	const cols = mine ? numbers(final).length : pairs.length;
	const most = Math.max(1, ...(mine ? numbers(final) : pairs.map(([, c]) => c)));
	return { pairs, cols, most, keys: pairs.map(([k]) => k) };
}

/** The ordering crane parks at the top right, by the rail's end, clear of both rows. */
export const parkOf = (w: number): Point => ({ x: w - 22, y: RAIL + 10 });

/**
 * The route of a card carried from `from` to `to` (centres) through the lane at `lane`: straight out of
 * its slot, along the lane, straight into its new slot.
 */
export const throughLane = (from: Point, to: Point, lane: number): Point[] => [from, { x: from.x, y: lane }, { x: to.x, y: lane }, to];

/** Where the hook hangs over a load centred on `p`, `h` high: its claw just over the load's top. */
export const hookOver = (p: Point, h: number): Point => ({ x: p.x, y: p.y - h / 2 - 3 });

export { LABEL };
