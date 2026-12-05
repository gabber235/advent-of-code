/**
 * A value handed from one actor to another by a carrier (a crane's hook, a hand), the move 2026 days 1
 * and 4 each wrote by hand across actors (docs/extras/postmortems/2026-01-replay.md and
 * 2026-04-replay.md). The item rests on the giver, the carrier picks it up, lifts it clear of every
 * resting box between the two (`clearance`), travels, and sets it on the taker, which owns it from then
 * on. One answer at every moment says who draws the item (`holder`), so it is never drawn twice or
 * missing for a frame. Positions are in one space both actors share (a stage's pixels, or cells), y
 * growing downward unless `yUp`.
 */
import { clearance, hoist, tripWindow, type Box } from './hoist';
import type { Point } from './motion';

export interface Handoff {
	/** Where the item rests on the giver, its anchor (low corner, as `hoist`). */
	from: Point;
	/** Where it comes to rest on the taker. */
	to: Point;
	/** The item's size, so its whole footprint clears. */
	size?: { w: number; h: number };
	/** Resting boxes the carried item must pass above (labels, other actors' parts). */
	obstacles?: readonly Box[];
	/** Extra room above the tallest obstacle. */
	margin?: number;
	yUp?: boolean;
}

/** Who draws the item: the giver before the pickup, the carrier in flight, the taker once it lands. */
export type Holder = 'from' | 'carrier' | 'to';

export interface CarryPose {
	/** The item's anchor now. */
	at: Point;
	holder: Holder;
	/** How far through its own trip it is, 0 to 1. */
	t: number;
}

/** The height a handoff travels at: above every obstacle between its ends, and never below the higher rest. */
export function carryClear(h: Handoff): number {
	const { w = 1, h: height = 1 } = h.size ?? {};
	return clearance(h.obstacles ?? [], h.from.x, h.to.x, { width: w, height, margin: h.margin ?? 0, yUp: h.yUp });
}

/**
 * The item `t` (0 to 1) through its handoff: on the giver at 0, carried in between (hoisted over the
 * obstacles), on the taker at 1. Under reduced motion it is on the taker at once.
 */
export function carryAt(h: Handoff, t: number, { reduced = false }: { reduced?: boolean } = {}): CarryPose {
	if (reduced || t >= 1) return { at: { ...h.to }, holder: 'to', t: 1 };
	if (t <= 0) return { at: { ...h.from }, holder: 'from', t: 0 };
	return { at: hoist(h.from, h.to, t, { clear: carryClear(h), yUp: h.yUp }), holder: 'carrier', t };
}

/**
 * Several handoffs made by one carrier, one trip at a time (craft.md: one carrier makes one trip at a
 * time), across a move `t` from 0 to 1; `gap` is the share of each trip's slot the carrier rests.
 */
export function carryAll(handoffs: readonly Handoff[], t: number, { gap = 0.15, reduced = false }: { gap?: number; reduced?: boolean } = {}): CarryPose[] {
	return handoffs.map((h, i) => {
		const [a, b] = tripWindow(i, handoffs.length, gap);
		return carryAt(h, t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a), { reduced });
	});
}

/** The item's box at `t`, for `sweepOverlaps`: the check that a carry crosses no resting box. */
export function carryBox(h: Handoff, t: number): Box {
	const { w = 1, h: height = 1 } = h.size ?? {};
	const { at } = carryAt(h, t);
	return { x: at.x, y: at.y, w, h: height, group: 'carried' };
}
