import { HUES as COLORS, HUE_INK as INK, HUE_LETTER as LETTER, HUE_TONE as TONE, isHue as isColor, type Hue as Color } from '#lib/replay/mark/hues.js';

/** The puzzle's six colours are the kit's rainbow hues, in the order of the code's `Color` enum (its ring order). */
export { COLORS, INK, LETTER, TONE, isColor, type Color };
export const ordinal = (c: Color) => COLORS.indexOf(c);
/** A program list from the trace, or null where the trace holds only its size (the developer's input). */
export const listOf = (v: unknown): Color[] | null => (Array.isArray(v) ? v.filter(isColor) : null);
/** Counts by colour from a traced map, in ring order; a colour with no chips left is 0. */
export const countsOf = (v: unknown): number[] => COLORS.map((c) => (v && typeof v === 'object' && !Array.isArray(v) ? Number((v as Record<string, unknown>)[c] ?? 0) : 0));
/** The colour a letter of the input maps to (`Char.toColor`), or null for any other character. */
export const colorOf = (letter: string): Color | null => COLORS.find((c) => LETTER[c] === letter) ?? null;
/** How many letters the code has taken so far: the program list's length, or its counts' sum. */
export const takenOf = (v: unknown): number =>
	Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.values(v as Record<string, unknown>).reduce<number>((a, n) => a + Number(n), 0) : 0;
