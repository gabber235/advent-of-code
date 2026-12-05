/**
 * An actor's box as a title band over a body: where its contents go, so a renderer never works out
 * `LABEL + (h - LABEL) / 2` by hand. `ActorTitle` draws the title in the band.
 */
import type { Rect } from './layout';

/** The title band's height in px, room for `ActorTitle`'s line and a little air under it. */
export const TITLE = 24;

export interface Titled {
	/** The band's height. */
	band: number;
	/** The rest of the box under the band, in the actor's px. */
	body: Rect;
	/** The body's centre. */
	mid: { x: number; y: number };
}

/** A box of `size` with a title band `band` px tall over its body. */
export function titled(size: { w: number; h: number }, band = TITLE): Titled {
	const body = { x: 0, y: band, w: size.w, h: Math.max(0, size.h - band) };
	return { band, body, mid: { x: body.w / 2, y: band + body.h / 2 } };
}
