/**
 * Motion shared by every replay part, from the craft guide. Pure functions of time `t` (0 to 1), so a
 * replay can drive them from the player's progress or a frame clock. Each takes `reduced` and then
 * gives the resting state: the end of a move, no delay, a steady glow.
 */

/** Easing as CSS, the same curves as aurora.css (`--ease-out`) and the craft guide. */
export const EASE = {
	/** Entrances and settling: a long soft landing. */
	out: 'cubic-bezier(0.22, 1, 0.36, 1)',
	/** Falling or leaving under weight. */
	in: 'cubic-bezier(0.55, 0, 1, 0.45)',
	/** Steady loops only. */
	linear: 'linear'
} as const;

/** Durations in ms, from the craft guide's timing table. */
export const DURATION = {
	/** A hover or press answering the pointer. */
	press: 180,
	/** A small part moving: a step lighting up, a counter ticking. */
	small: 300,
	/** A scene: a page drawing in. */
	scene: 1200,
	/** An unwrap, seen once per day, so every beat must read on first watch. */
	unwrap: 2800,
	/** Text that must be read stays at least this long. */
	read: 2500
} as const;

export type Ease = (t: number) => number;

/** A CSS cubic-bezier curve as a function, solved by Newton steps with a bisection fallback. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
	const cx = 3 * x1;
	const bx = 3 * (x2 - x1) - cx;
	const ax = 1 - cx - bx;
	const cy = 3 * y1;
	const by = 3 * (y2 - y1) - cy;
	const ay = 1 - cy - by;
	const x = (s: number) => ((ax * s + bx) * s + cx) * s;
	const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
	const y = (s: number) => ((ay * s + by) * s + cy) * s;
	return (t) => {
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		let s = t;
		for (let i = 0; i < 8; i++) {
			const err = x(s) - t;
			if (Math.abs(err) < 1e-6) return y(s);
			const d = dx(s);
			if (Math.abs(d) < 1e-6) break;
			s -= err / d;
		}
		let lo = 0;
		let hi = 1;
		s = t;
		for (let i = 0; i < 40; i++) {
			if (x(s) < t) lo = s;
			else hi = s;
			s = (lo + hi) / 2;
		}
		return y(s);
	};
}

export const easeOut: Ease = cubicBezier(0.22, 1, 0.36, 1);
export const easeIn: Ease = cubicBezier(0.55, 0, 1, 0.45);
/** Leaves at rest and arrives at rest with no kick in between (half a cosine): a carried load, a bead lifted and set down. */
export const easeInOut: Ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
export const linear: Ease = (t) => Math.max(0, Math.min(1, t));
/** Discrete jumps, for things a real screen draws in steps: typing, a cursor, a beam drawing rows. */
export const steps =
	(n: number): Ease =>
	(t) =>
		Math.min(1, Math.floor(Math.max(0, t) * n) / n);

/** A value between `from` and `to` at time `t`. */
export function tween(from: number, to: number, t: number, ease: Ease = easeOut, reduced = false): number {
	if (reduced || t >= 1) return to;
	if (t <= 0) return from;
	return from + (to - from) * ease(t);
}

export interface Point {
	x: number;
	y: number;
}

/**
 * A thrown thing in flight: x eases out while y rises `height` pixels above the straight line and
 * falls back, slowing at the top and speeding into the landing, so it flies on a curve. Screen y
 * grows downward.
 */
export function arc(from: Point, to: Point, t: number, height: number, reduced = false): Point {
	if (reduced || t >= 1) return { ...to };
	if (t <= 0) return { ...from };
	return {
		x: from.x + (to.x - from.x) * easeOut(t),
		y: from.y + (to.y - from.y) * t - height * 4 * t * (1 - t)
	};
}

/**
 * The delay of item `i` in a group, in ms: `each` apart (kept within the craft guide's 40 to 110 ms),
 * capped at `max` so a long group does not keep the last item waiting.
 */
export function stagger(i: number, each = 70, { max = Infinity, reduced = false }: { max?: number; reduced?: boolean } = {}): number {
	if (reduced) return 0;
	return Math.min(max, i * Math.max(40, Math.min(110, each)));
}

/** How bright a glow is at time `t`: it fades in quickly, too bright, and settles; steady when reduced. */
export function glowLevel(t: number, reduced = false): number {
	if (reduced || t >= 1) return 1;
	if (t <= 0) return 0;
	return t < 0.3 ? 1.4 * easeOut(t / 0.3) : 1.4 - 0.4 * easeOut((t - 0.3) / 0.7);
}

/** A CSS filter that glows in the emitter's colour at `strength` (0 for none, 1 for full). */
export function glow(color: string, strength = 1): string {
	if (strength <= 0) return 'none';
	const r = (n: number) => +(n * strength).toFixed(2);
	return `drop-shadow(0 0 ${r(3)}px ${color}) drop-shadow(0 0 ${r(10)}px ${color})`;
}
