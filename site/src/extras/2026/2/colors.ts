import type { Tone } from '#lib/replay/index.js';

/** The puzzle's six colours, in the order of the code's `Color` enum (its ring order). */
export const COLORS = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'VIOLET'] as const;
export type Color = (typeof COLORS)[number];

export const LETTER: Record<Color, string> = { RED: 'r', ORANGE: 'o', YELLOW: 'y', GREEN: 'g', BLUE: 'b', VIOLET: 'v' };
export const INK: Record<Color, string> = {
	RED: 'var(--red-a)',
	ORANGE: 'var(--warm-b)',
	YELLOW: 'var(--warm-a)',
	GREEN: 'var(--cool-a)',
	BLUE: 'var(--cool-b)',
	VIOLET: 'var(--red-b)'
};
export const TONE: Record<Color, Tone> = { RED: 'red', ORANGE: 'hot', YELLOW: 'warm', GREEN: 'cool', BLUE: 'ice', VIOLET: 'rose' };

export const isColor = (v: unknown): v is Color => typeof v === 'string' && (COLORS as readonly string[]).includes(v);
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
