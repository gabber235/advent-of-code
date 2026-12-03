/** Agent's and trail's pure parts: moving between positions, facing, the walk cycle, a fading trail. */
import { easeIn, easeOut, type Point } from '../motion/motion';

export type Facing = 'left' | 'right' | 'up' | 'down';

/** A position on the way, and how far it is lifted off the ground (in cells, up). */
export interface Moving extends Point {
	lift: number;
}

export interface MoveOptions {
	/**
	 * `arc` hops on a curve like a walker or a thrown thing; `step` snaps over and settles, like a piece on
	 * a board; `fall` drops under its weight (easing in) and arrives at `FALL_LANDS`, leaving the rest of
	 * the move for the landing.
	 */
	mode?: 'arc' | 'step' | 'fall';
	/** The hop's height in cells, for `arc`. */
	hop?: number;
	reduced?: boolean;
}

/** How far into a `fall` move the thing lands; the rest is its landing squash. */
export const FALL_LANDS = 0.8;

/** Where a thing moving from `from` to `to` is at `t` (0 to 1). */
export function moveBetween(from: Point, to: Point, t: number, { mode = 'arc', hop = 0.3, reduced = false }: MoveOptions = {}): Moving {
	if (reduced || t >= 1) return { x: to.x, y: to.y, lift: 0 };
	if (t <= 0) return { x: from.x, y: from.y, lift: 0 };
	const e = mode === 'fall' ? easeIn(Math.min(1, t / FALL_LANDS)) : easeOut(t);
	return {
		x: from.x + (to.x - from.x) * e,
		y: from.y + (to.y - from.y) * e,
		lift: mode === 'arc' ? hop * 4 * t * (1 - t) : 0
	};
}

/** The way a thing moving from `from` to `to` faces; `previous` when it does not move. */
export function facingOf(from: Point, to: Point, previous: Facing = 'right'): Facing {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	if (dx === 0 && dy === 0) return previous;
	if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
	return dy < 0 ? 'up' : 'down';
}

/** The walk cycle's frame at `t` through a move: the stride (frame 1) first, then back to standing. */
export function walkFrame(t: number, moving: boolean): 0 | 1 {
	return moving && t > 0 && t < 0.5 ? 1 : 0;
}

/**
 * The last points of a trail with how bright each is: the newest 1, fading to nothing `length` points
 * back. `progress` (0 to 1) is how far the head is into its next move, so the trail fades smoothly
 * instead of stepping. Oldest first, so the newest draws on top.
 */
export function fadeTrail<P extends Point>(points: readonly P[], length: number, progress = 0): (P & { alpha: number })[] {
	const out: (P & { alpha: number })[] = [];
	if (length <= 0) return out;
	for (let i = Math.max(0, points.length - length - 1); i < points.length; i++) {
		const age = points.length - 1 - i;
		const alpha = 1 - (age + progress) / length;
		if (alpha > 1e-9) out.push({ ...points[i], alpha: Math.min(1, alpha) });
	}
	return out;
}

/** A falling soft thing's height scale at `t` through its move: round while it falls, flattened as it lands, back to round. */
export function landSquash(t: number): number {
	if (t <= FALL_LANDS || t >= 1) return 1;
	return 1 - 0.24 * Math.sin((Math.PI * (t - FALL_LANDS)) / (1 - FALL_LANDS));
}
