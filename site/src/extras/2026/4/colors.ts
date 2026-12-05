import { isHidden } from '#lib/replay/index.js';
import { HUES as COLORS, HUE_INK as INK, HUE_LETTER as LETTER, isHue as isColor, type Hue as Color } from '#lib/replay/mark/hues.js';

/** The puzzle's six colours are the kit's rainbow hues, in the order of the code's `Color` enum, so the year matches. */
export { COLORS, INK, LETTER, isColor, type Color };

/**
 * Part 1's size tags, one tone per container in turn (deep, orchid, mid: tones no ink uses), on the tag
 * and on its container's roof, so equal numbers flying into the sum are told apart and traced back to
 * the container they came from.
 */
export const TAG_TONES = ['var(--cool-c)', 'var(--violet-b)', 'var(--cool-mid)'] as const;
export const toneOf = (k: number): string => TAG_TONES[((k % TAG_TONES.length) + TAG_TONES.length) % TAG_TONES.length];

/**
 * One bar of a barcode as the replay may show it: its colour on an example, `hidden` for a coloured
 * bar on the developer's input (drawn in one neutral tone), or null for a scoured gap.
 */
export type Bar = Color | 'hidden' | null;

export const barOf = (v: unknown): Bar => (isColor(v) ? v : isHidden(v) ? 'hidden' : null);
export const barsOf = (v: unknown): Bar[] => (Array.isArray(v) ? v.map(barOf) : []);

/**
 * The ink a bar is drawn in: its colour, ice for a hidden one (the plan's neutral tone; no colour shows on
 * the developer's input, so it never meets the blue ink), the dim grey of scoured paper for a gap.
 */
export const inkOf = (b: Bar): string => (b === null ? 'var(--dim)' : b === 'hidden' ? 'var(--cool-b)' : INK[b]);
