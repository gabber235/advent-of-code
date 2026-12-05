/**
 * Hiding what must stay private on the developer's input: raw input lines and answers. A hidden
 * value keeps nothing of the value, not even its length; it is drawn as a block of scrambled glyphs
 * (see Redact.svelte).
 */

/**
 * Glyphs a hidden block cycles through: phosphor noise. ASCII only, because VT323 has no shade or
 * block glyphs; those fall back to another font and the block would change width as it scrambles.
 */
export const GLYPHS = '#%&@$*+=?<>/\\~^';

/** The width of a hidden value, in characters, unless the caller asks for another. */
export const HIDDEN_WIDTH = 8;

export interface RedactFit {
	/** Box px each glyph takes, slack included: at least its advance (`font px * REDACT_GLYPH`). */
	per?: number;
	/** The fewest and most glyphs. */
	min?: number;
	max?: number;
	/** Px of the box something else takes first (a label beside the block). */
	reserve?: number;
}

/**
 * How many glyphs a hidden block gets in a box `boxPx` wide: one per `per` px of what is left after
 * `reserve`, between `min` and `max`. It reads only the box, never the value, so it gives nothing away.
 */
export function redactWidth(boxPx: number, { per = 16, min = 4, max = 12, reserve = 0 }: RedactFit = {}): number {
	return Math.max(min, Math.min(max, Math.floor((boxPx - reserve) / per)));
}

export interface Hidden {
	readonly hidden: true;
	readonly width: number;
}

/** The value on an example; a hidden block of `width` characters on the developer's input. */
export function hide<T>(value: T, mine: boolean, width = HIDDEN_WIDTH): T | Hidden {
	return mine ? { hidden: true, width } : value;
}

export function isHidden(value: unknown): value is Hidden {
	return typeof value === 'object' && value !== null && (value as Partial<Hidden>).hidden === true;
}

/** A deterministic glyph string for a block (`seed`) at a moment (`frame`); never reads a value. */
export function scramble(width: number, seed: number, frame: number): string {
	let out = '';
	for (let i = 0; i < width; i++) {
		// A small integer hash of (seed, frame, position): cheap, stable, and well spread.
		let h = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(frame + 1, 0x85ebca77) ^ Math.imul(i + 1, 0xc2b2ae3d);
		h ^= h >>> 15;
		h = Math.imul(h, 0x2c1b3c6d);
		h ^= h >>> 12;
		out += GLYPHS[(h >>> 0) % GLYPHS.length];
	}
	return out;
}
