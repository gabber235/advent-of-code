/**
 * Helpers for the kit's demos only (not exported from the barrel): a looping time, and the picture tube
 * switching off at the end of a loop and back on at its start, so a demo restarts without a cut.
 */
import { easeIn, easeOut } from '../motion/motion';

/** Which pass of the loop this is, and the time into it. */
export function loop(now: number, period: number) {
	return { cycle: Math.floor(now / period), t: now % period };
}

/**
 * A style for the demo's stage: over the last `off` ms of the loop the picture squashes to a bright
 * line and the line shrinks to a dot (a CRT switching off); over the first `on` ms it opens back up.
 */
export function crt(t: number, period: number, { off = 520, on = 360 } = {}): string {
	if (t < on) {
		const k = easeOut(t / on);
		return `transform:scale(${0.2 + 0.8 * Math.min(1, k * 1.6)}, ${Math.max(0.02, k)});filter:brightness(${1 + 1.5 * (1 - k)})`;
	}
	const start = period - off;
	if (t < start) return '';
	const f = (t - start) / off;
	if (f < 0.55) {
		const k = easeIn(f / 0.55);
		return `transform:scaleY(${Math.max(0.015, 1 - k)});filter:brightness(${1 + 2 * k})`;
	}
	const k = easeIn((f - 0.55) / 0.45);
	return `transform:scale(${Math.max(0.004, 1 - k)}, 0.015);filter:brightness(3);opacity:${1 - k * k}`;
}
