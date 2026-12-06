/**
 * How far a slanted frame cuts into an unwrap's box. A comic panel on the year page clips its content
 * to a quadrilateral with an ancestor's `clip-path: polygon(...)`; an unwrap drawn `compact` keeps its
 * props (a latch, a keypad, a hand) inside that shape while its backdrop still fills the whole box.
 */

/** Pixels cut off each side of a box: top, right, bottom, left. */
export type Insets = { t: number; r: number; b: number; l: number };

export const NO_INSETS: Insets = Object.freeze({ t: 0, r: 0, b: 0, l: 0 });

type Box = { left: number; top: number; width: number; height: number; right: number; bottom: number };

/** A length from a computed `clip-path` (`12px`, `40%`, `calc(100% - 12px)`) along a side of `size` px. */
function length(token: string, size: number) {
	let total = 0;
	for (const [, sign, n, unit] of token.matchAll(/([+-]?)\s*([\d.]+)(px|%)/g))
		total += (sign === '-' ? -1 : 1) * (unit === '%' ? (Number(n) / 100) * size : Number(n));
	return total;
}

/**
 * The insets a four point `polygon(...)` clip on `outer` cuts into `inner` (both in page pixels),
 * rounded out by a pixel, or `null` when the path is not a four point polygon.
 */
export function polygonInsets(path: string, outer: Box, inner: Box): Insets | null {
	if (!path.startsWith('polygon(')) return null;
	const points = path
		.slice(8, -1)
		.split(',')
		.map((pt) => pt.trim().match(/calc\([^)]*\)|[-\d.]+(?:px|%)?/g) ?? []);
	if (points.length !== 4 || points.some((p) => p.length !== 2)) return null;
	const [tl, tr, br, bl] = points.map(([x, y]) => ({ x: outer.left + length(x, outer.width), y: outer.top + length(y, outer.height) }));
	const out = (n: number) => Math.max(0, Math.ceil(n) + 1);
	return {
		t: out(Math.max(tl.y, tr.y) - inner.top),
		r: out(inner.right - Math.min(tr.x, br.x)),
		b: out(inner.bottom - Math.min(br.y, bl.y)),
		l: out(Math.max(tl.x, bl.x) - inner.left)
	};
}

/** The insets the nearest ancestor with a polygon `clip-path` cuts into `el`; none without one. */
export function clipInsets(el: HTMLElement): Insets {
	for (let a = el.parentElement; a; a = a.parentElement) {
		const path = getComputedStyle(a).clipPath;
		if (!path.startsWith('polygon(')) continue;
		return polygonInsets(path, a.getBoundingClientRect(), el.getBoundingClientRect()) ?? NO_INSETS;
	}
	return NO_INSETS;
}
