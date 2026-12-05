/**
 * The small maths every replay part, day renderer and scene uses: one copy here instead of one per
 * day. Import from `#lib/replay/index.js` (or `motion/maths`), never write your own.
 */

/** `v` kept between 0 and 1. */
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** How far `t` has come through the stretch that starts at `start` and lasts `span`, 0 to 1. */
export const within = (t: number, start: number, span: number): number => clamp01((t - start) / span);

/** The value `k` of the way from `a` to `b` (not clamped). */
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Any index, negative or past the end, as a place on a ring of `n` (never `-0`). */
export const wrap = (i: number, n: number): number => (((i % n) + n) % n) + 0;
