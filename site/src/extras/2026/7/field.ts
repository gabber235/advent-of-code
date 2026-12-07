import type { StageStep } from '#lib/replay/stage/index.js';
import type { Key, XY } from './model';

/**
 * The ash field's geometry: the box of every spot a part places (the view is fixed per part, so no
 * camera moves while the pins land), part 2's web beside it, and where each knot of the web hangs.
 * In the note's own coordinates on an example, in cells of the 100 by 100 grid on the developer's input.
 */

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

const xy = (v: unknown): XY | null => (Array.isArray(v) && v.length >= 2 ? [Number(v[0]), Number(v[1])] : null);

function boxOf(points: readonly XY[]): Box | null {
	if (!points.length) return null;
	let x0 = Infinity;
	let y0 = Infinity;
	let x1 = -Infinity;
	let y1 = -Infinity;
	for (const [x, y] of points) {
		x0 = Math.min(x0, x);
		y0 = Math.min(y0, y);
		x1 = Math.max(x1, x);
		y1 = Math.max(y1, y);
	}
	// A box at least a third as tall as it is wide (and the other way), so a row of spots still has room.
	const w = x1 - x0;
	const h = y1 - y0;
	const s = Math.max(w, h, 1);
	const minW = Math.max(w, s / 3);
	const minH = Math.max(h, s / 3);
	return { x: x0 - (minW - w) / 2, y: y0 - (minH - h) / 2, w: minW, h: minH };
}

/** Every place part 1 puts a pin or ties a string, in the run. */
function part1Points(steps: readonly StageStep[]): XY[] {
	const out: XY[] = [];
	for (const s of steps) {
		if (s.part !== 1) continue;
		for (const k of ['at', 'from', 'aAt', 'bAt']) {
			const p = xy(s.data?.[k]);
			if (p) out.push(p);
		}
	}
	return out;
}

/** Every place part 2's solver fixes, and the X. */
function part2Points(steps: readonly StageStep[]): XY[] {
	const out: XY[] = [];
	let px: number | null = null;
	for (const s of steps) {
		if (s.part !== 2) continue;
		if (s.line === 121) for (const f of (s.data?.fixed as unknown[][]) ?? []) out.push([Number(f[1]), Number(f[2])]);
		if (s.line === 122) px = Number(s.data?.at);
		if (s.line === 123 && px !== null) out.push([px, Number(s.data?.at)]);
	}
	return out;
}

/** The field's box for a part: what it places, and in part 2 also part 1's pins when the run has them (they stay as ghosts). */
export function fieldBox(steps: readonly StageStep[], part: number): Box {
	const pts = part === 1 ? part1Points(steps) : [...part2Points(steps), ...part1Points(steps)];
	return boxOf(pts) ?? { x: 0, y: 0, w: 100, h: 100 };
}

/** Part 2's web: a disc beside the field's box, to the right on a wide stage and below on a tall one. */
export interface Web {
	cx: number;
	cy: number;
	r: number;
}

export function webOf(box: Box, aspect: number): Web {
	const s = Math.max(box.w, box.h);
	const r = 0.4 * s;
	return aspect >= 1 ? { cx: box.x + box.w + 0.18 * s + r, cy: box.y + box.h / 2, r } : { cx: box.x + box.w / 2, cy: box.y + box.h + 0.18 * s + r, r };
}

/** A view around `box` with `pad` of its size on every side, widened or heightened to `aspect` (width over height). */
export function viewAround(box: Box, aspect: number, pad = 0.12): Box {
	const s = Math.max(box.w, box.h);
	let w = box.w + 2 * pad * s;
	let h = box.h + 2 * pad * s;
	if (w / h < aspect) w = h * aspect;
	else h = w / aspect;
	return { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - h / 2, w, h };
}

export const union = (a: Box, b: Box): Box => {
	const x = Math.min(a.x, b.x);
	const y = Math.min(a.y, b.y);
	return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

export const mixBox = (a: Box, b: Box, k: number): Box => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Where knot `j` (in the order the knots dropped in) hangs in the web of `n` knots: on a sunflower
 * spiral, the first in the middle, so the web fills evenly outward and a seek always shows the same
 * tangle. The strands between knots that arrived far apart cross the whole disc: a slack tangle.
 */
export function knotAt(web: Web, j: number, n: number): XY {
	const rr = web.r * Math.sqrt((j + 0.5) / Math.max(1, n));
	const a = j * GOLDEN;
	return [web.cx + rr * Math.cos(a), web.cy + rr * Math.sin(a)];
}

/** The knots of the whole run in the order they dropped in, so each keeps its place in the web from its first step. */
export function knotOrder(steps: readonly StageStep[]): Map<Key, number> {
	const order = new Map<Key, number>();
	for (const s of steps) {
		if (s.part !== 2) continue;
		const fresh = s.data?.new;
		if (Array.isArray(fresh)) for (const k of fresh as Key[]) if (!order.has(k)) order.set(k, order.size);
	}
	return order;
}
