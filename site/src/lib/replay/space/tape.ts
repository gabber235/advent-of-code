/** A 1D list of cells: which part of it is in view, and how cells move when it is rewritten. */

/** A half open run of cells, `from` included and `to` not: a sliding window. */
export interface Window {
	from: number;
	to: number;
}

export interface TapeView {
	/** Cells in view. */
	width: number;
	/** Cells on the tape. */
	length: number;
	/** Cells kept between the cursor and the edge of the view. */
	margin: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * The first cell in view after following `target` from `scroll`: it moves only as far as needed to
 * keep a cursor (or all of a window) `margin` cells from either edge, and never past either end. A
 * window wider than the view shows its start.
 */
export function follow(scroll: number, target: number | Window, { width, length, margin }: TapeView): number {
	const from = typeof target === 'number' ? target : target.from;
	const last = typeof target === 'number' ? target : target.to - 1;
	const size = last - from + 1;
	let next = scroll;
	if (size + 2 * margin > width) {
		const room = Math.max(0, Math.min(margin, width - size));
		next = from - room;
	} else {
		if (last + margin > next + width - 1) next = last + margin - width + 1;
		if (from - margin < next) next = from - margin;
	}
	return clamp(next, 0, Math.max(0, length - width));
}

export interface TapeMoves<K> {
	/** Cells whose key now sits elsewhere, in the order of where they land. */
	moved: { key: K; from: number; to: number }[];
	entered: { key: K; at: number }[];
	left: { key: K; at: number }[];
}

/**
 * How a tape changed, by key: which cells moved where, which are new, which are gone. Empty cells
 * (`null` or `undefined`) have no key. Keys are unique on each tape.
 */
export function moves<K>(before: readonly (K | null | undefined)[], after: readonly (K | null | undefined)[]): TapeMoves<K> {
	const was = new Map<K, number>();
	before.forEach((key, i) => key != null && was.set(key, i));
	const now = new Map<K, number>();
	after.forEach((key, i) => key != null && now.set(key, i));
	const result: TapeMoves<K> = { moved: [], entered: [], left: [] };
	for (const [key, to] of now) {
		const from = was.get(key);
		if (from === undefined) result.entered.push({ key, at: to });
		else if (from !== to) result.moved.push({ key, from, to });
	}
	for (const [key, at] of was) if (!now.has(key)) result.left.push({ key, at });
	result.moved.sort((a, b) => a.to - b.to);
	result.entered.sort((a, b) => a.at - b.at);
	result.left.sort((a, b) => a.at - b.at);
	return result;
}
