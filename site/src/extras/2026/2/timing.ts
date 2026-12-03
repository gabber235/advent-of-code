import { within } from './geometry';

/**
 * The beats of the day's chapter changes, as fractions of the move into a chapter's first step (which
 * holds about 2.6 s at 1x). Items in a group are staggered in reading order, at most 0.04 apart
 * (about 100 ms), and each flight takes 0.16 (about 400 ms).
 */
export const FLIGHT = 0.16;
/** When an actor taking over a slot another one leaves starts its entrance: after the leaver is gone (0.4). */
export const ENTER = 0.42;
const gap = (n: number, spread: number) => Math.min(spread / Math.max(1, n - 1), 0.04);

/** Parse: chip `i` of `n` lifting out of the input text, after the text has typed in. */
export const lift = (t: number, i: number, n: number) => within(t, 0.32 + i * gap(n, 0.4), FLIGHT);

/** Count: chip `i` of `n` falling from the program into its pile. */
export const drop = (t: number, i: number, n: number) => within(t, 0.3 + i * gap(n, 0.45), FLIGHT);
