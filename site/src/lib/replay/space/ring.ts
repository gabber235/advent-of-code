/**
 * A circular list or a dial. Angles are in degrees, clockwise, with index 0 at twelve o clock
 * (-90 degrees in screen coordinates, where y grows downward).
 */

/** Any index, negative or past the end, as a place on a ring of `n`. */
export function wrap(i: number, n: number): number {
	return (((i % n) + n) % n) + 0;
}

/** The angle of place `i` on a ring of `n`. */
export function angleOf(i: number, n: number): number {
	return (wrap(i, n) / n) * 360 - 90;
}

/** The point at `angle` on a circle of radius `r` round (`cx`, `cy`). */
export function pointAt(angle: number, r: number, cx = 0, cy = 0) {
	const rad = (angle * Math.PI) / 180;
	return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** The angle a pointer at `from` turns to so it points at `to` the short way round (no spin back). */
export function nearestTurn(from: number, to: number): number {
	const delta = ((((to - from) % 360) + 540) % 360) - 180;
	return from + delta;
}

/** The angle a pointer at `from` turns to so it points at `to`, turning only in `direction`. */
export function turnTo(from: number, to: number, direction: 1 | -1): number {
	const forward = (((to - from) % 360) + 360) % 360;
	if (direction === 1) return from + forward;
	return from - ((((from - to) % 360) + 360) % 360);
}

/**
 * The angle of an item `t` of the way from place `from` to place `to` on a ring of `n`, going the
 * short way round, so a move across the seam at index 0 does not spin the long way.
 */
export function angleBetween(from: number, to: number, n: number, t: number): number {
	const a = angleOf(from, n);
	const b = nearestTurn(a, angleOf(to, n));
	return a + (b - a) * t;
}

/**
 * The angles of an arc along the rim covering places `from` through `to` going clockwise (both
 * included, wrapping past index 0), from the edge of the first place to the edge of the last. A run
 * covering the whole ring stops just short of closing.
 */
export function rimArc(from: number, to: number, n: number): { start: number; end: number } {
	const start = angleOf(from, n) - 180 / n;
	const span = ((wrap(to - from, n) + 1) * 360) / n;
	return { start, end: start + Math.min(span, 359.5) };
}

/** An SVG path along a circle of radius `r` from angle `start` clockwise to `end` (degrees). */
export function arcPath(start: number, end: number, r: number): string {
	const a = pointAt(start, r);
	const b = pointAt(end, r);
	const large = end - start > 180 ? 1 : 0;
	return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}A${r} ${r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}
