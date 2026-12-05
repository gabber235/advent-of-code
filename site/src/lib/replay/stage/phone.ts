/**
 * The phone layout box: the room a replay's kit labels get on a 390 px phone, so a test can check
 * every label against it without a browser (`site/src/extras/phone.test.ts`). Measured on the day page
 * at 390 by 844 (extras frames, `--crop .replay`): the replay is 324 px wide, and its padding (8 px a
 * side under 560 px) leaves 308.
 */
export const PHONE = {
	/** The viewport. */
	viewport: 390,
	/** The replay's content box: the chapter line, the input switch, the floor and the watch share it. */
	content: 308,
	/** The floor's inside (its 1 px border off each side), where the fold tag stands. */
	floor: 306
} as const;

/** The type the kit's labels use on a phone, in px, as in their styles (`Watch`, `InputSwitch`, `StageReplay`). */
export const PHONE_TYPE = {
	/** A watched name, in IBM Plex Mono. */
	name: 11,
	/** A watched number's odometer (`Counter` at size 20), in VT323. */
	counter: 20,
	/** A watched value drawn as text, the `+N` chip, a choice in the input switch and the fold tag, in VT323. */
	value: 18,
	choice: 18,
	tag: 18
} as const;

/** How wide one glyph is, as a share of the font size: both fonts are monospaced (read from their font files in the test). */
export const ADVANCE = { pixel: 0.4, mono: 0.6 } as const;

/** A `Counter` wheel's window over its size, and the gap between wheels in px (`Counter`'s styles). */
export const WHEEL = { share: 0.55, gap: 1 } as const;
/** A `Redact` glyph's width over the em: VT323's advance plus its 0.02 em letter spacing. */
export const REDACT_GLYPH = ADVANCE.pixel + 0.02;

/** The width of `text` in px at `size` in one of the kit's fonts. */
export const textWidth = (text: string, size: number, font: keyof typeof ADVANCE) => [...text].length * size * ADVANCE[font];
