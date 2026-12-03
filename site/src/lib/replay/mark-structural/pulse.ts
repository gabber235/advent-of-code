/** A signal travelling along an edge: where its head is, and the fading trail behind it. */

export interface Pt {
	x: number;
	y: number;
}

/** The point `t` of the way along a path of straight segments, by length; clamped to the ends. */
export function along(path: readonly Pt[], t: number): Pt {
	if (path.length === 0) return { x: 0, y: 0 };
	if (t <= 0 || path.length === 1) return { ...path[0] };
	const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
	const total = lengths.reduce((a, b) => a + b, 0);
	let left = Math.min(1, t) * total;
	for (let i = 0; i < lengths.length; i++) {
		if (left <= lengths[i] || i === lengths.length - 1) {
			const f = lengths[i] === 0 ? 1 : Math.min(1, left / lengths[i]);
			const a = path[i];
			const b = path[i + 1];
			return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
		}
		left -= lengths[i];
	}
	return { ...path[path.length - 1] };
}

/**
 * Dots from the head at `t` back along the path over `length` (a fraction of the path), each dimmer
 * than the one before, like the afterglow a moving spark leaves on phosphor. Dots that would fall
 * before the start of the path are left out.
 */
export function pulseTrail(path: readonly Pt[], t: number, { length = 0.2, dots = 6 }: { length?: number; dots?: number } = {}) {
	const out: (Pt & { alpha: number })[] = [];
	for (let i = 0; i < dots; i++) {
		const at = t - (length * i) / Math.max(1, dots - 1);
		if (at < 0) break;
		out.push({ ...along(path, at), alpha: 1 - i / dots });
	}
	return out;
}

/** How bright a pulse is at `t`: it fades in over the first `edge` of its way and out over the last. */
export function pulseFade(t: number, edge = 0.1): number {
	if (t <= 0 || t >= 1) return 0;
	return Math.min(1, t / edge, (1 - t) / edge);
}
