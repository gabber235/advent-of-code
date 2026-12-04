/**
 * The shed floor where a count map stands: one column per key in map order, a floor tag `key → count`
 * at the foot of each and that many crates stacked on it. The shape comes from the map once counted
 * (its number of keys and its largest count), so it never reflows while the map fills.
 *
 * Crates are as large as the floor allows. When a column is too low for its tallest stack at a
 * readable size (a phone), each layer holds two or three crates side by side, squarer, so the key
 * stencilled on each stays readable instead of shrinking with the stack.
 */
import type { Point } from './world';

export interface Floor {
	cols: number;
	colW: number;
	/** The floor tags' row: its centre y and height. */
	tagY: number;
	tagH: number;
	/** A crate's height and width. */
	crate: number;
	crateW: number;
	/** Crates side by side on one layer. */
	per: number;
	/** The centre of the crate `j` (0 at the bottom) of column `k`. */
	slot(k: number, j: number): Point;
	/** The centre of column `k`'s tag. */
	tag(k: number): Point;
}

const GAP = 2;
/** The glyph size VT323 needs to read a key of `chars` digits on a crate `w` by `h` (as `Box` fits it). */
const glyph = (w: number, h: number, chars: number) => Math.min((h - 4) / 1.3, (w - 6) / (chars * 0.52));

/**
 * A floor of `cols` columns up to `most` crates high in a box `w` by `h` (local px, `top` px kept
 * clear), for keys up to `chars` digits long.
 */
export function floor(cols: number, most: number, w: number, h: number, top = 0, chars = 2, least = h): Floor {
	const n = Math.max(1, cols);
	const colW = w / n;
	const tagH = Math.max(16, Math.min(26, h * 0.12));
	const tagY = h - tagH / 2 - 2;
	const room = Math.max(8, tagY - tagH / 2 - top - 4);
	const tall = Math.max(1, most);
	// How many crates a layer holds is chosen once for the smallest floor this map will stand on
	// (`least` high), so the stacks never jump from one arrangement to the other as the floor glides.
	const roomAt = (fh: number) => {
		const th = Math.max(16, Math.min(26, fh * 0.12));
		return Math.max(8, fh - th - 2 - top - 4);
	};
	const pick = (r: number) => {
		let best = { per: 1, read: -Infinity };
		for (let per = 1; per <= 3; per++) {
			const wMax = (colW - 5 - (per - 1) * GAP) / per;
			const crate = Math.max(6, Math.min(r / Math.ceil(tall / per) - GAP, 40, wMax));
			const read = glyph(Math.max(crate, Math.min(wMax, crate * 1.6)), crate, chars);
			if (read > best.read + (per > 1 ? 0.5 : 0)) best = { per, read };
		}
		return best.per;
	};
	const chosen = pick(roomAt(Math.min(h, least)));
	let best = { per: 1, crate: 8, crateW: 12.8, read: -Infinity };
	for (let per = chosen; per <= chosen; per++) {
		const layers = Math.ceil(tall / per);
		const wMax = (colW - 5 - (per - 1) * GAP) / per;
		const hMax = Math.min(room / layers - GAP, 40);
		// A crate is 1.6 times as wide as high when there is room, never narrower than it is high.
		const crate = Math.max(6, Math.min(hMax, wMax));
		const crateW = Math.max(crate, Math.min(wMax, crate * 1.6));
		best = { per, crate, crateW, read: glyph(crateW, crate, chars) };
	}
	const { per, crate, crateW } = best;
	return {
		cols: n,
		colW,
		tagY,
		tagH,
		crate,
		crateW,
		per,
		slot: (k, j) => {
			const layer = Math.floor(j / per);
			const side = j % per;
			const across = per * crateW + (per - 1) * GAP;
			return { x: (k + 0.5) * colW - across / 2 + crateW / 2 + side * (crateW + GAP), y: tagY - tagH / 2 - 2 - (layer + 0.5) * (crate + GAP) };
		},
		tag: (k) => ({ x: (k + 0.5) * colW, y: tagY })
	};
}
