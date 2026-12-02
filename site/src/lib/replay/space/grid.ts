/**
 * Grid2D's pure parts: how data cells map to local cells (from the bounds corner, wrapping or not), how
 * bounds grow, and the camera (zoom, pan, follow). All in cell units; the component turns cells into
 * pixels.
 */
import { easeOut } from '../motion/motion';

export interface Cell {
	x: number;
	y: number;
}

/** Inclusive bounds in data cells. */
export interface Bounds {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

/** A sparse grid's key for a cell. */
export const key = (x: number, y: number) => `${x},${y}`;

export function unkey(k: string): Cell {
	const i = k.indexOf(',');
	return { x: Number(k.slice(0, i)), y: Number(k.slice(i + 1)) };
}

/** The bounds of some cells, `pad` cells wider on each side; a single cell at the origin for none. */
export function boundsOf(cells: Iterable<Cell>, pad = 0): Bounds {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const c of cells) {
		if (c.x < minX) minX = c.x;
		if (c.y < minY) minY = c.y;
		if (c.x > maxX) maxX = c.x;
		if (c.y > maxY) maxY = c.y;
	}
	if (minX === Infinity) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
	return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export const sizeOf = (b: Bounds) => ({ w: b.maxX - b.minX + 1, h: b.maxY - b.minY + 1 });

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** A position folded into a `w` by `h` board that wraps at its edges. */
export function wrapPos(p: Cell, w: number, h: number): Cell {
	return { x: mod(p.x, w), y: mod(p.y, h) };
}

/** A data position as a local position from the bounds corner, folded into the bounds when wrapping. */
export function toLocal(p: Cell, b: Bounds, wrap = false): Cell {
	const local = { x: p.x - b.minX, y: p.y - b.minY };
	if (!wrap) return local;
	const { w, h } = sizeOf(b);
	return wrapPos(local, w, h);
}

/** The move from `a` to `b` on a wrapping board, the short way round on each axis. */
export function shortestDelta(a: Cell, b: Cell, w: number, h: number): Cell {
	const short = (d: number, n: number) => {
		const m = mod(d, n);
		return m > n / 2 ? m - n : m;
	};
	return { x: short(b.x - a.x, w), y: short(b.y - a.y, h) };
}

/**
 * Where to draw something one cell big at local position `p` on a wrapping board: itself, plus a copy
 * on the far side for each edge it hangs over, so a thing walking off the right comes in on the left.
 */
export function wrapCopies(p: Cell, w: number, h: number): Cell[] {
	const xs = [p.x];
	const ys = [p.y];
	if (p.x > w - 1) xs.push(p.x - w);
	else if (p.x < 0) xs.push(p.x + w);
	if (p.y > h - 1) ys.push(p.y - h);
	else if (p.y < 0) ys.push(p.y + h);
	const out: Cell[] = [];
	for (const y of ys) for (const x of xs) out.push({ x, y });
	return out;
}

/**
 * Bounds that also hold `p`, grown in whole chunks of `chunk` cells (aligned to multiples of it), so a
 * growing board refits now and then instead of every tick. The same object when `p` is already inside.
 */
export function grow(b: Bounds | undefined, p: Cell, chunk = 8): Bounds {
	if (b && p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY) return b;
	const lo = (v: number) => Math.floor(v / chunk) * chunk;
	const hi = (v: number) => Math.floor(v / chunk) * chunk + chunk - 1;
	if (!b) return { minX: lo(p.x), minY: lo(p.y), maxX: hi(p.x), maxY: hi(p.y) };
	return {
		minX: Math.min(b.minX, lo(p.x)),
		minY: Math.min(b.minY, lo(p.y)),
		maxX: Math.max(b.maxX, hi(p.x)),
		maxY: Math.max(b.maxY, hi(p.y))
	};
}

/** What the view looks at: a centre in local cells and a zoom (1 shows the whole board). */
export interface Camera {
	x: number;
	y: number;
	zoom: number;
}

/** A camera moved so its view stays on a `w` by `h` board, never zoomed out past the whole board. */
export function clampCamera(cam: Camera, w: number, h: number): Camera {
	const zoom = Math.max(1, cam.zoom);
	const hw = w / zoom / 2;
	const hh = h / zoom / 2;
	return {
		x: Math.min(w - hw, Math.max(hw, cam.x)),
		y: Math.min(h - hh, Math.max(hh, cam.y)),
		zoom
	};
}

/** The scale and the top left corner (in cells) of the view, for a transform on the drawn board. */
export function cameraTransform(cam: Camera, w: number, h: number) {
	const c = clampCamera(cam, w, h);
	return { scale: c.zoom, x: c.x - w / c.zoom / 2, y: c.y - h / c.zoom / 2 };
}

export interface FollowOptions {
	/** Time since the last frame, ms. */
	dt: number;
	/** The part of the half view, around the centre, where the target can move without the camera following. */
	dead?: number;
	/** How long the camera takes to close most of the gap, ms: a dolly that starts and stops softly. */
	lag?: number;
	reduced?: boolean;
}

/**
 * The camera one frame later, following `target` like a dolly: still while the target stays in the dead
 * zone around the centre, then easing toward the place that puts the target back on the zone's edge.
 */
export function follow(cam: Camera, target: Cell, w: number, h: number, { dt, dead = 0.25, lag = 260, reduced = false }: FollowOptions): Camera {
	const c = clampCamera(cam, w, h);
	const dzx = (w / c.zoom / 2) * dead;
	const dzy = (h / c.zoom / 2) * dead;
	const want = (pos: number, t: number, dz: number) => (t - pos > dz ? t - dz : pos - t > dz ? t + dz : pos);
	const goal = clampCamera({ x: want(c.x, target.x, dzx), y: want(c.y, target.y, dzy), zoom: c.zoom }, w, h);
	if (goal.x === c.x && goal.y === c.y) return c;
	if (reduced) return goal;
	const k = 1 - Math.exp(-dt / lag);
	return { x: c.x + (goal.x - c.x) * k, y: c.y + (goal.y - c.y) * k, zoom: c.zoom };
}

/** A zoom that eases in and out of a close up over `t` (0 to 1), for a camera that leans in on a moment. */
export function zoomTo(from: number, to: number, t: number, reduced = false): number {
	if (reduced || t >= 1) return to;
	return from + (to - from) * easeOut(Math.max(0, t));
}
