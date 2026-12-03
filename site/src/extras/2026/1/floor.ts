/**
 * The shed floor where a count map stands: one column per key in map order, a floor tag `key → count`
 * at the foot of each and that many crates stacked on it. The shape comes from the map once counted
 * (its number of keys and its largest count), so it never reflows while the map fills.
 */
import type { Point } from './world';

export interface Floor {
	cols: number;
	colW: number;
	/** The floor tags' row: its centre y and height. */
	tagY: number;
	tagH: number;
	/** Crate size and the gap between crates. */
	crate: number;
	/** The centre of the crate `j` (0 at the bottom) of column `k`. */
	slot(k: number, j: number): Point;
	/** The centre of column `k`'s tag. */
	tag(k: number): Point;
}

/** A floor of `cols` columns up to `most` crates high in a box `w` by `h` (local px, `top` px kept clear). */
export function floor(cols: number, most: number, w: number, h: number, top = 0): Floor {
	const n = Math.max(1, cols);
	const colW = w / n;
	const tagH = Math.max(14, Math.min(22, h * 0.16));
	const tagY = h - tagH / 2 - 2;
	const room = Math.max(8, tagY - tagH / 2 - top - 4);
	const crate = Math.max(6, Math.min(colW * 0.62, room / Math.max(1, most) - 2, 24));
	return {
		cols: n,
		colW,
		tagY,
		tagH,
		crate,
		slot: (k, j) => ({ x: (k + 0.5) * colW, y: tagY - tagH / 2 - 2 - (j + 0.5) * (crate + 2) }),
		tag: (k) => ({ x: (k + 0.5) * colW, y: tagY })
	};
}
