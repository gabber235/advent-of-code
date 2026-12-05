/**
 * A picture tube switching off, for an actor leaving the stage: it squashes down to a bright line
 * (0 to 45% of the leave), then to a dot (45 to 75%), and goes dark (70 to 100%).
 */
import { clamp01, within } from './maths';
import { easeIn, easeOut } from './motion';
import { flareFilter } from '../surface/glow';

export interface ShutOff {
	/** The scale across and down. */
	sx: number;
	sy: number;
	/** Brightness, 1 to 2.6 while it squashes down to its line. */
	bright: number;
	/** Opacity. */
	fade: number;
	/** `scale(sx, sy)`, for `style:transform`. */
	transform: string;
	/** `brightness(...)` while it glows, else null, for `style:filter`. */
	filter: string | null;
}

/** The switch off at `t` (0 to 1 of the leave; pass 0 while the actor is not leaving): at 0 it is the picture as it was. */
export function shutOff(t: number): ShutOff {
	const k = clamp01(t);
	const sy = 1 - 0.97 * easeIn(within(k, 0, 0.45));
	const sx = 1 - 0.97 * easeIn(within(k, 0.45, 0.3));
	const bright = 1 + 1.6 * within(k, 0, 0.45);
	const fade = 1 - easeOut(within(k, 0.7, 0.3));
	return { sx, sy, bright, fade, transform: `scale(${sx}, ${sy})`, filter: flareFilter(bright) };
}
