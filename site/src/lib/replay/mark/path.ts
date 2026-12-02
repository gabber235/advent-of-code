/** Path's pure part: a route as an SVG path, and the route cut at a fraction of its length as it is drawn. */
import type { Point } from '../motion/motion';

const num = (n: number) => +n.toFixed(3);

export function pathD(points: readonly Point[]): string {
	return points.map((p, i) => `${i ? 'L' : 'M'}${num(p.x)} ${num(p.y)}`).join('');
}

export function pathLength(points: readonly Point[]): number {
	let sum = 0;
	for (let i = 1; i < points.length; i++) sum += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
	return sum;
}

/** The route from its start to `progress` (0 to 1) of its length; the last point may sit inside a segment. */
export function partialPath(points: readonly Point[], progress: number): Point[] {
	if (!points.length) return [];
	if (progress >= 1) return [...points];
	let left = Math.max(0, progress) * pathLength(points);
	const out: Point[] = [points[0]];
	for (let i = 1; i < points.length && left > 1e-12; i++) {
		const a = points[i - 1];
		const b = points[i];
		const len = Math.hypot(b.x - a.x, b.y - a.y);
		if (len <= left) {
			out.push(b);
			left -= len;
		} else {
			const f = left / len;
			out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
			left = 0;
		}
	}
	return out;
}
