import { TITLE } from '#lib/replay/stage/index.js';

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
