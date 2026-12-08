import { logAxis } from '#lib/replay/index.js';
import { easeInOut, lerp } from '#lib/replay/index.js';
import type { StageStep } from '#lib/replay/stage/index.js';
import { reachOf } from './model';

/**
 * Where things stand on the ribbon, in the ribbon actor's px. The seed's cells sit at the head at a
 * fixed size; the tape after them runs on the kit's log axis out to a little past the furthest position
 * the part asks about. Shared by the ribbon (which draws it) and the tray (whose letters lift out of
 * the seed cells), so both agree on every cell.
 */
export interface RibbonGeometry {
	/** The left edge of the seed's first cell, and a seed cell's size. */
	x0: number;
	cell: number;
	/** Where the seed ends and the tape starts, and where the tape ends. */
	seedEnd: number;
	right: number;
	/** The tape's top and its height. */
	top: number;
	tapeH: number;
	/** The room under the tape for the pointer's number and the scale's labels. */
	below: number;
	/** The furthest position the scale reaches. */
	max: number;
	/** The right edge of position `p`'s cell (0 is the seed's left edge). */
	edge: (p: number) => number;
	/** The centre of position `p`'s cell. */
	mid: (p: number) => number;
}

/** Room under the tape: the pointer's caret and its number, then the scale's decade labels. */
export const BELOW = 44;
/** Room the title takes at the top. */
export const HEAD = 22;
/** The scale runs this far past the furthest position, so the last pointer stands clear of the tape's end. */
export const SLACK = 1.6;

export function ribbonGeometry(size: { w: number; h: number }, seed: number, max: number): RibbonGeometry {
	const pad = 10;
	const usable = Math.max(60, size.w - 2 * pad);
	const cell = Math.max(10, Math.min(30, (usable * 0.26) / Math.max(1, seed)));
	const x0 = pad;
	const seedEnd = x0 + cell * seed;
	const right = size.w - pad;
	// A short stage (a phone's) keeps the tape thin and the pointer's number and the scale's labels
	// close under it, so the caret and the arcs above it stay under the title.
	const tapeH = size.h < 100 ? 12 : Math.max(14, Math.min(24, cell * 0.9));
	const below = size.h < 100 ? 28 : size.h < 170 ? 32 : BELOW;
	const top = Math.max(HEAD + 6, size.h - below - tapeH);
	const axis = logAxis([seed, Math.max(seed + 2, max)], [seedEnd, right]);
	const edge = (p: number) => (p <= seed ? x0 + cell * Math.max(0, p) : axis.at(p));
	const mid = (p: number) => (p <= seed ? x0 + cell * (p - 0.5) : (axis.at(p - 1) + axis.at(p)) / 2);
	return { x0, cell, seedEnd, right, top, tapeH, below, max, edge, mid };
}

/**
 * The scale's reach at a step: a little past part 1's furthest position until part 2's `shift` (line
 * 37), which unspools it to part 2's; on the shift step it glides between the two in log space over
 * the step's move `t`.
 */
export function reachAt(steps: readonly StageStep[], index: number, t: number): number {
	const step = steps[index];
	const one = reachOf(steps, 1) * SLACK;
	const two = reachOf(steps, 2) * SLACK;
	if (!step) return one;
	const shifted = steps.slice(0, index + 1).some((s) => s.part === 2 && s.line === 37 && 'shift' in s.data);
	if (!shifted || !two) return one;
	if (step.line === 37 && 'shift' in step.data && t < 1) {
		const k = easeInOut(t);
		return 10 ** lerp(Math.log10(one), Math.log10(two), k);
	}
	return two;
}
