/**
 * The stage's slots: named places an actor stands in. The stage gives room only to the slots in use,
 * so when an actor leaves the rest reflow into its space (and glide there over the step, see `Stage`).
 *
 * A slot takes a band off one edge of the room the slots before it left, or fills what is left. The
 * defaults, which a staging script may replace with its own (`staging({ slots })`):
 *
 * - `source`: a band across the top, for what the code reads (the input text).
 * - `side`: a column at the right on a wide stage, a band at the bottom on a narrow one, for what is
 *   kept but not in focus.
 * - `main`: the rest, for what the code works on now.
 */

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export type Edge = 'top' | 'bottom' | 'left' | 'right';

/** How much of the room a band takes: `share` of it, kept within `min` and `max` px. */
export interface Band {
	edge: Edge;
	share: number;
	min: number;
	max: number;
}

export interface SlotDef {
	name: string;
	/** The band it takes, or null for the one slot that fills the rest. */
	band: Band | null;
	/** The band it takes on a stage narrower than `NARROW`, when that differs. */
	narrow?: Band;
}

/** A slot that takes a band off an edge: `slot('log', band('left', 0.25, 120, 240))`. */
export const slot = (name: string, wide: Band | null, narrow?: Band): SlotDef => ({ name, band: wide, ...(narrow ? { narrow } : {}) });
export const band = (edge: Edge, share: number, min: number, max: number): Band => ({ edge, share, min, max });
/** The slot that fills the room the bands leave; a script has exactly one. */
export const fill = (name: string): SlotDef => slot(name, null);

export const DEFAULT_SLOTS: readonly SlotDef[] = [
	slot('source', band('top', 0.28, 48, 132)),
	slot('side', band('right', 0.3, 140, 280), band('bottom', 0.3, 64, 160)),
	fill('main')
];

export const PAD = 14;
export const GAP = 14;
/**
 * The phone breakpoint, in px of stage width: below it a slot with a `narrow` band takes that one
 * instead, and a renderer switches to its phone layout. The kit's CSS media queries use the same
 * number (a test keeps them in step); a day compares `view.size.w < NARROW`, never its own number.
 */
export const NARROW = 560;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Cuts a band off `room`: the band's rect, and what is left (with a gap between). */
function cut(room: Rect, b: Band): [Rect, Rect] {
	const across = b.edge === 'top' || b.edge === 'bottom' ? room.h : room.w;
	const size = Math.min(across, clamp(across * b.share, b.min, b.max));
	const rest = Math.max(0, across - size - GAP);
	switch (b.edge) {
		case 'top':
			return [{ ...room, h: size }, { ...room, y: room.y + size + GAP, h: rest }];
		case 'bottom':
			return [{ ...room, y: room.y + room.h - size, h: size }, { ...room, h: rest }];
		case 'left':
			return [{ ...room, w: size }, { ...room, x: room.x + size + GAP, w: rest }];
		case 'right':
			return [{ ...room, x: room.x + room.w - size, w: size }, { ...room, w: rest }];
	}
}

/** Where an unused band would be: a zero-size rect on its edge, so an actor entering there grows out of it. */
function empty(room: Rect, b: Band): Rect {
	switch (b.edge) {
		case 'top':
			return { ...room, h: 0 };
		case 'bottom':
			return { ...room, y: room.y + room.h, h: 0 };
		case 'left':
			return { ...room, w: 0 };
		case 'right':
			return { ...room, x: room.x + room.w, w: 0 };
	}
}

/** The rect of every slot for the slots in use, in a stage `w` by `h` px. A slot not in use gets no room. */
export function slotRects(slots: readonly SlotDef[], used: Iterable<string>, w: number, h: number): Record<string, Rect> {
	const on = new Set(used);
	let room: Rect = { x: PAD, y: PAD, w: Math.max(0, w - 2 * PAD), h: Math.max(0, h - 2 * PAD) };
	const rects: Record<string, Rect> = {};
	for (const s of slots) {
		const b = (w < NARROW && s.narrow) || s.band;
		if (!b) continue;
		if (on.has(s.name)) [rects[s.name], room] = cut(room, b);
		else rects[s.name] = empty(room, b);
	}
	for (const s of slots) if (!s.band) rects[s.name] = room;
	return rects;
}
