/**
 * Easing the structural parts share on top of the core's `motion.ts`: moves that swing past their
 * mark (a needle, a pointer, a tape pulled through a reader) and moves that wind up first.
 */
import { easeOut, type Ease } from '../motion/motion';

/** Swings past the end by a few percent and settles back: follow through for hard, sprung things. */
export const overshoot: Ease = (t) => {
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	const s = 1.4;
	const u = t - 1;
	return 1 + (s + 1) * u * u * u + s * u * u;
};

/** A small tug the other way, the move, a swing past and a settle: anticipation and follow through. */
export const anticipate: Ease = (t) => {
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	if (t < 0.18) return -0.06 * Math.sin((Math.PI * t) / 0.18);
	return overshoot((t - 0.18) / 0.82);
};

/** Gathers speed, travels steadily, and eases into its stop: a signal running down a wire. */
export const travel: Ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Where `t` is within the slice `from` to `to` of a timeline, as 0 to 1. */
export function phase(t: number, from: number, to: number): number {
	if (t <= from) return 0;
	if (t >= to) return 1;
	return (t - from) / (to - from);
}

/** A bump that rises and falls back over 0 to 1: lifting a thing off its place while it travels. */
export function lift(t: number): number {
	return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t);
}

export { easeOut };
