/** Plane's pure parts: fitting a view to continuous points, and where segments and lines meet. */
import type { Point } from '../motion/motion';

export interface View {
	x: number;
	y: number;
	w: number;
	h: number;
}

/**
 * A view around `points`: padded by `pad` of the longer side on every edge, and, given `aspect` (width
 * over height), widened on the short side around the centre to match it. A single point gets a unit box.
 */
export function fitView(points: Iterable<Point>, { pad = 0.06, aspect }: { pad?: number; aspect?: number } = {}): View {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const p of points) {
		if (p.x < minX) minX = p.x;
		if (p.y < minY) minY = p.y;
		if (p.x > maxX) maxX = p.x;
		if (p.y > maxY) maxY = p.y;
	}
	if (minX === Infinity) return { x: 0, y: 0, w: 1, h: 1 };
	let w = maxX - minX;
	let h = maxY - minY;
	let cx = (minX + maxX) / 2;
	let cy = (minY + maxY) / 2;
	if (w === 0 && h === 0) w = h = 1;
	const margin = pad * Math.max(w, h);
	w += 2 * margin;
	h += 2 * margin;
	if (aspect) {
		if (w / h < aspect) w = h * aspect;
		else h = w / aspect;
	}
	return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export interface Hit extends Point {
	/** How far along the first segment or line, from its start (0 to 1 for a segment). */
	t: number;
	/** How far along the second. */
	u: number;
}

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;

/** Where `p + t d` meets `q + u e`; null for parallel lines. */
export function lineIntersection(p: Point, d: Point, q: Point, e: Point): Hit | null {
	const den = cross(d.x, d.y, e.x, e.y);
	if (Math.abs(den) < 1e-12) return null;
	const qx = q.x - p.x;
	const qy = q.y - p.y;
	const t = cross(qx, qy, e.x, e.y) / den;
	const u = cross(qx, qy, d.x, d.y) / den;
	return { x: p.x + t * d.x, y: p.y + t * d.y, t, u };
}

/** Where segment `a b` crosses segment `c d`, touching ends included; null when they miss or run parallel. */
export function segmentIntersection(a: Point, b: Point, c: Point, d: Point): Hit | null {
	const hit = lineIntersection(a, { x: b.x - a.x, y: b.y - a.y }, c, { x: d.x - c.x, y: d.y - c.y });
	const eps = 1e-9;
	if (!hit || hit.t < -eps || hit.t > 1 + eps || hit.u < -eps || hit.u > 1 + eps) return null;
	return hit;
}

/** A round spacing (1, 2 or 5 times a power of ten) giving about `target` graticule lines over `span`. */
export function niceStep(span: number, target = 8): number {
	if (!(span > 0)) return 1;
	const raw = span / target;
	const mag = 10 ** Math.floor(Math.log10(raw));
	const norm = raw / mag;
	const m = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
	return +(m * mag).toPrecision(12);
}

/** A polygon's area by the shoelace formula, whichever way it winds. */
export function polygonArea(points: readonly Point[]): number {
	let sum = 0;
	for (let i = 0; i < points.length; i++) {
		const a = points[i];
		const b = points[(i + 1) % points.length];
		sum += a.x * b.y - b.x * a.y;
	}
	return Math.abs(sum) / 2;
}
