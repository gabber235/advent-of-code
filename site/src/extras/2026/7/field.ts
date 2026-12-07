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

/** A label to place: its text and the spot it names. */
export interface LabelItem {
	key: Key;
	name: string;
	p: XY;
}

/** What a label must stay clear of: lines (arrows, strings, strands, guides) and boxes (pins, the shovel, the X). */
export interface Obstacles {
	segs: readonly (readonly [XY, XY])[];
	boxes: readonly Box[];
}

/** Where a label stands from its spot: x and baseline y, as offsets in field units. */
export type Offset = readonly [number, number];

function overlaps(a: Box, b: Box): number {
	const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
	const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
	return w > 0 && h > 0 ? (w * h) / Math.max(1e-9, Math.min(a.w * a.h, b.w * b.h)) : 0;
}

/** Whether segment `a`-`b` passes through box `r` (Liang-Barsky clip). */
function crosses(a: XY, b: XY, r: Box): boolean {
	let t0 = 0;
	let t1 = 1;
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const edges: [number, number][] = [
		[-dx, a[0] - r.x],
		[dx, r.x + r.w - a[0]],
		[-dy, a[1] - r.y],
		[dy, r.y + r.h - a[1]]
	];
	for (const [p, q] of edges) {
		if (p === 0) {
			if (q < 0) return false;
		} else {
			const t = q / p;
			if (p < 0) t0 = Math.max(t0, t);
			else t1 = Math.min(t1, t);
			if (t0 > t1) return false;
		}
	}
	return true;
}

const labelWidth = (name: string, fs: number) => Math.max(1, [...name].length) * fs * 0.42 + fs * 0.2;

/**
 * The places a label may stand from its spot, best first: above, below, beside, on the diagonals, and
 * a line further up or down. `fs` is the type size and `gap` the room kept between the spot and the
 * label, in field units.
 */
export function labelTry(name: string, n: number, fs: number, gap: number): Offset {
	const h = fs * 0.8;
	const side = gap + labelWidth(name, fs) / 2;
	const up = -gap;
	const down = gap + h;
	const tries: Offset[] = [
		[0, up],
		[0, down],
		[side, h * 0.4],
		[-side, h * 0.4],
		[side, up],
		[-side, up],
		[side, down],
		[-side, down],
		[0, up - h],
		[0, down + h]
	];
	return tries[n] ?? tries[0];
}
const TRIES = 10;

/**
 * Which place each label takes (an index into `labelTry`) so it sits on no line and covers no mark or
 * other label: the first place with the least in the way. The places come from the whole run's marks,
 * so a label keeps its place from the step it lands on and never hops when a later line is drawn; a
 * renderer works them out on the layout the actor is headed for, so a glide to a new slot never makes
 * a label hop either, and draws each at its place on the layout shown.
 */
export function placeLabels(items: readonly LabelItem[], { segs, boxes }: Obstacles, fs: number, gap: number): Map<Key, number> {
	const out = new Map<Key, number>();
	const placed: Box[] = [];
	const h = fs * 0.8;
	for (const it of items) {
		const w = labelWidth(it.name, fs);
		const rect = (o: Offset): Box => ({ x: it.p[0] + o[0] - w / 2, y: it.p[1] + o[1] - h, w, h: h * 1.15 });
		let best = 0;
		let bestScore = Infinity;
		for (let n = 0; n < TRIES; n++) {
			const r = rect(labelTry(it.name, n, fs, gap));
			let score = n * 0.01;
			for (const [a, b] of segs) if (crosses(a, b, r)) score += 1;
			for (const b of boxes) score += 2 * overlaps(r, b);
			for (const b of placed) score += 4 * overlaps(r, b);
			if (score < bestScore) {
				bestScore = score;
				best = n;
			}
		}
		out.set(it.key, best);
		placed.push(rect(labelTry(it.name, best, fs, gap)));
	}
	return out;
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
