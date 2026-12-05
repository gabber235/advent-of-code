/**
 * The six rainbow hues, one colour set for every day that draws named colours (2026 days 2 and 4), so
 * a colour looks the same across the year. A trace writes a colour by its enum name (`'VIOLET'`); each
 * hue has a one letter short form, an Aurora tone and its CSS ink.
 */
import type { Tone } from '../surface/ascii';
import { css } from './tone';

/** In ring order (red to violet), the order a `Color` enum usually lists them. */
export const HUES = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'VIOLET'] as const;
export type Hue = (typeof HUES)[number];

export const HUE_LETTER: Readonly<Record<Hue, string>> = { RED: 'r', ORANGE: 'o', YELLOW: 'y', GREEN: 'g', BLUE: 'b', VIOLET: 'v' };
export const HUE_TONE: Readonly<Record<Hue, Tone>> = { RED: 'red', ORANGE: 'hot', YELLOW: 'warm', GREEN: 'cool', BLUE: 'ice', VIOLET: 'violet' };
/** Each hue's tone as a CSS colour (`var(--violet-a)`), for HTML and SVG. */
export const HUE_INK: Readonly<Record<Hue, string>> = Object.fromEntries(HUES.map((h) => [h, css(HUE_TONE[h])])) as Record<Hue, string>;

export const isHue = (v: unknown): v is Hue => typeof v === 'string' && (HUES as readonly string[]).includes(v);
