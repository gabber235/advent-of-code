/**
 * The stage's slots: named places an actor stands in. The stage gives room only to the slots in use,
 * so when an actor leaves the rest reflow into its space (and glide there, see `ActorBox`).
 *
 * - `source`: a band across the top, for what the code reads (the input text).
 * - `main`: the centre, for what the code works on now.
 * - `side`: a column at the right on a wide stage, a band at the bottom on a narrow one, for what is
 *   kept but not in focus.
 */

export const SLOTS = ['source', 'main', 'side'] as const;
export type Slot = (typeof SLOTS)[number];

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export const PAD = 14;
export const GAP = 14;
/** Below this width the side slot moves under the main one. */
export const NARROW = 560;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function isSlot(name: string): name is Slot {
	return (SLOTS as readonly string[]).includes(name);
}

/** The rect of every slot for the slots in use, in a stage `w` by `h` px. A slot not in use gets no room. */
export function slotRects(used: Iterable<string>, w: number, h: number): Record<Slot, Rect> {
	const on = new Set(used);
	let top = PAD;
	const inner = { w: Math.max(0, w - 2 * PAD), h: Math.max(0, h - 2 * PAD) };
	const source: Rect = { x: PAD, y: PAD, w: inner.w, h: 0 };
	if (on.has('source')) {
		source.h = clamp(inner.h * 0.28, 48, 132);
		top += source.h + GAP;
	}
	const rest: Rect = { x: PAD, y: top, w: inner.w, h: Math.max(0, h - PAD - top) };
	let main: Rect = rest;
	let side: Rect = { x: rest.x + rest.w, y: rest.y, w: 0, h: rest.h };
	if (on.has('side')) {
		if (w >= NARROW) {
			const sw = clamp(rest.w * 0.3, 140, 280);
			main = { ...rest, w: rest.w - sw - GAP };
			side = { x: rest.x + rest.w - sw, y: rest.y, w: sw, h: rest.h };
		} else {
			const sh = clamp(rest.h * 0.3, 64, 160);
			main = { ...rest, h: rest.h - sh - GAP };
			side = { x: rest.x, y: rest.y + rest.h - sh, w: rest.w, h: sh };
		}
	}
	return { source, main, side };
}
