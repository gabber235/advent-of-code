import { TITLE, type ActorView, type StageStep } from '#lib/replay/stage/index.js';

/** The lines a call of `position` returns on: a coordinate, a step from a spot, a midpoint. */
export const RETURNS: readonly number[] = [65, 69, 75];

/** The shortest move a returning tag flies in: under it the flight would cross the stage in a few frames, so the tag unclips and drops instead. */
const FLIGHT_MS = 200;

/** How many calls return in the move from `from` to `to` (one step, or a merged beat of several). */
export function returnsIn(steps: readonly StageStep[], from: number, to: number): number {
	let n = 0;
	for (let i = Math.max(0, from + 1); i <= to; i++) if (steps[i]?.part === 1 && RETURNS.includes(steps[i].line)) n++;
	return n;
}

/** Whether this move flies the returning call's tag from the chain down onto its pin (one return, and time to see it fly). */
export const flies = (view: ActorView) => view.prev.index < view.now.index && view.t < 1 && view.ms >= FLIGHT_MS && returnsIn(view.steps, view.prev.index, view.now.index) === 1;

/**
 * Where the chain's tags hang: on a cord across the tray's body, the first call on the left and the
 * deepest on the right, each tag as wide as the room allows (narrower once the chain is long). Shared
 * by the chain and by the field, which flies a returning call's tag from here down onto its pin.
 */
export interface ChainLayout {
	/** Each tag's centre x for a chain of `n`, in the tray's px. */
	x: (i: number) => number;
	/** The tags' centre y, and the cord's. */
	y: number;
	cord: number;
	w: number;
	h: number;
}

/** The longest chain the layout keeps room for before its tags narrow. */
const ROOM = 6;

export function chainLayout(size: { w: number; h: number }, n: number): ChainLayout {
	const pad = 12;
	const gap = 4;
	const w = Math.max(14, Math.min(72, (size.w - 2 * pad) / Math.max(ROOM, n) - gap));
	const h = Math.max(16, Math.min(24, (size.h - TITLE) * 0.5));
	const cord = TITLE + Math.max(6, (size.h - TITLE) * 0.22);
	return { x: (i) => pad + w / 2 + i * (w + gap), y: cord + 6 + h / 2, cord, w, h };
}
