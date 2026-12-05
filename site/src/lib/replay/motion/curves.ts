/**
 * The easing curves every scene and replay used to write for itself, each under one name. Every curve
 * takes `t` from 0 to 1, clamps it, and gives 0 at 0 and 1 at 1.
 *
 * The CSS curves (`easeOut`, `easeIn`: the craft guide's beziers, for parts drawn in the DOM) and the
 * half cosine `easeInOut` live in `motion.ts`; the polynomial curves here are the ones scenes drawn on a
 * character grid reach for, named by shape so the two families never share a name. The small maths
 * (`clamp01`, `within`, `lerp`, `wrap`) is the replay kit's, in `maths.ts`.
 */

// The curves clamp their input with this until the replay kit's shared `clamp01` (motion/maths.ts)
// reaches main; then this goes and they import that one.
const unit = (t: number) => Math.min(1, Math.max(0, t));

/** Speeds up from rest: `t` squared. */
export const quadIn = (t: number) => unit(t) ** 2;

/** Speeds up from rest, harder than `quadIn`: `t` cubed. */
export const cubicIn = (t: number) => unit(t) ** 3;

/** Slows into rest: the mirror of `cubicIn`. */
export const cubicOut = (t: number) => 1 - (1 - unit(t)) ** 3;

/** Leaves and arrives at rest, two quadratic halves meeting at the middle. */
export const quadInOut = (t: number) => {
	const u = unit(t);
	return u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
};

/** Leaves and arrives at rest, two cubic halves: a longer hold at each end than `quadInOut`. */
export const cubicInOut = (t: number) => {
	const u = unit(t);
	return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
};

/** Leaves and arrives at rest, one smooth cubic (smoothstep): a frame swinging, a light coming up. */
export const smoothstep = (t: number) => {
	const u = unit(t);
	return u * u * (3 - 2 * u);
};

/**
 * The share of a move done `u` ms into it (0 to 1), when it lasts `ms` and speeds up and slows down
 * over `ramp` ms at each end, at an even top speed between: a crane, a train, anything with a motor
 * that never goes faster than its top speed. The curves above stretch to any length; this one keeps
 * its ramps the same length however long the move.
 */
export function cruise(u: number, ms: number, ramp: number) {
	if (u <= 0) return 0;
	if (u >= ms) return 1;
	const a = Math.min(ramp, ms / 2);
	const top = 1 / (ms - a);
	if (u < a) return (top / a) * u * u * 0.5;
	if (u > ms - a) return 1 - (top / a) * (ms - u) ** 2 * 0.5;
	return top * (a / 2 + (u - a));
}
