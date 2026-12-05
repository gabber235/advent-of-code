/**
 * The one glow rule (docs/extras/craft.md, Light): a glow is its emitter's colour at a step of
 * intensity. It brightens by climbing steps and fades by stepping down, never by taking another hue,
 * and never pops between off and full. The emitter is always a palette tone; a light with no colour of
 * its own (a lamp, a fire, a result printed on the terminal) takes `warm`. Every surface draws a glow
 * through this file: `cellGlow` on a character grid, `glowColor`, `textGlow`, `glowFilter` and
 * `flareFilter` in CSS, and `SoftGlow` (in `mark/`) for SVG, which lights in `currentColor`.
 */
import type { Glow, Tone } from './ascii';
import { HALO_GLYPHS } from './ascii';
import { css } from '../mark/tone';
import { wrap } from '../motion/maths';

/**
 * The steps a light climbs, dark to bright: `off` (unlit, drawn quiet in `dim`), `faint` (its colour
 * at half strength, no halo), `lit` (its colour as the palette draws it), `bright` (a stronger halo
 * in its colour), `flare` (too bright for a moment, as `glowLevel` overshoots, then it settles).
 */
export const GLOW_STEPS = ['off', 'faint', 'lit', 'bright', 'flare'] as const;
export type GlowStep = 0 | 1 | 2 | 3 | 4;

/**
 * A glow level as a step: 0 is off, under a third faint, under two thirds lit, up to full (1, where
 * `glowLevel` settles) bright, and past full (its overshoot to 1.4) a flare.
 */
export function glowStep(level: number): GlowStep {
	if (!(level > 0)) return 0;
	if (level < 1 / 3) return 1;
	if (level < 2 / 3) return 2;
	if (level <= 1.05) return 3;
	return 4;
}

/**
 * A light on a character grid at a glow level, in its emitter's tone: the core's tone and step, and
 * its halo rings, innermost first, each a step dimmer than the one inside it (`bright` has one ring,
 * a `flare` two). `AsciiGrid` draws the step (`Canvas.set`'s and `AsciiScene.put`'s `glow`); `off`
 * draws the light unlit, in `dim`.
 */
export function cellGlow(level: number, emitter: Tone = 'warm'): Glow {
	const step = glowStep(level);
	if (step === 0) return { tone: 'dim', step, rings: [] };
	const count = Math.max(0, step - 2);
	const rings = Array.from({ length: count }, (_, r) => ({ glyph: HALO_GLYPHS[r], tone: emitter, step: Math.max(1, step - 2 - r) as GlowStep }));
	return { tone: emitter, step, rings };
}

/**
 * The cells of halo ring `n` (1 innermost) around a light, as offsets: an ellipse twice as wide as
 * tall, since a character cell is about twice as tall as wide.
 */
export function haloCells(n: number): [number, number][] {
	const cells: [number, number][] = [];
	for (let dy = -n; dy <= n; dy++)
		for (let dx = -2 * n; dx <= 2 * n; dx++) {
			const d = Math.hypot(dx / 2, dy);
			if (d > n - 1 && d <= n) cells.push([dx, dy]);
		}
	return cells;
}

const percent = (n: number) => `${+(n * 100).toFixed(1)}%`;

/** The emitter's colour at a strength (0 to 1), from its palette token: the only colour a glow may take. */
export function glowColor(emitter: Tone, strength = 1): string {
	const color = css(emitter);
	return strength >= 1 ? color : `color-mix(in srgb, ${color} ${percent(Math.max(0, strength))}, transparent)`;
}

export interface HaloOptions {
	/** How strong the halo's colour is at full glow, 0 to 1. */
	alpha?: number;
	/** The halo's blur radius in px at full glow. */
	radius?: number;
	/** The glow level (0 off, 1 full); the halo fades with it and does not grow past full. */
	level?: number;
}

/** A CSS `text-shadow`: a halo round text in its emitter's colour; `none` when off. */
export function textGlow(emitter: Tone, { alpha = 0.5, radius = 10, level = 1 }: HaloOptions = {}): string {
	const k = Math.min(1, level);
	if (k <= 0) return 'none';
	return `0 0 ${+(radius * k).toFixed(2)}px ${glowColor(emitter, alpha)}`;
}

/** A CSS `filter` that glows round a box in its emitter's colour: a tight bloom and a wide halo; `none` when off. */
export function glowFilter(emitter: Tone, level = 1): string {
	const k = Math.min(1, level);
	if (k <= 0) return 'none';
	const r = (n: number) => +(n * k).toFixed(2);
	const color = glowColor(emitter);
	return `drop-shadow(0 0 ${r(3)}px ${color}) drop-shadow(0 0 ${r(10)}px ${color})`;
}

/**
 * A CSS `filter` for the flare past full: what a light too bright for a moment (a `glowLevel` over 1)
 * lights grows brighter in its own colours, then settles; null at or under full.
 */
export function flareFilter(level: number): string | null {
	return level > 1 ? `brightness(${level})` : null;
}

/** The tones a lit thing steps through below its own as its light goes, darkest first. */
export const SHADE_STEPS: readonly Tone[] = ['line', 'dim', 'mid'];

/**
 * A tone as a light of `level` lets it show (0 dark, 1 full): the dark half of the glow rule's steps.
 * As the light comes up a thing climbs `line`, `dim`, `mid` (under a fifth, two fifths, three fifths)
 * and shows its own tone from three fifths on; a tone already that quiet stays itself. Past full, light
 * it with `cellGlow` instead. So a room lit by an opening door brings every tone up together, a step
 * at a time, and never pops a colour in from the dark.
 */
export function shade(tone: Tone, level: number): Tone {
	const cap = Math.floor(level * 5);
	const rank = SHADE_STEPS.includes(tone) ? SHADE_STEPS.indexOf(tone) : tone === 'text' ? 2 : 3;
	return rank <= cap ? tone : SHADE_STEPS[Math.max(0, cap)];
}

/**
 * The light `lagMs` before `t` on a loop of `period` ms, from a light curve `light(t)`: what a part
 * that answers the light a moment late (a crate, a puddle, steam) sees. It wraps over the loop's seam,
 * so a lag never reads a time outside the loop.
 */
export const lightAt = (light: (t: number) => number, t: number, lagMs: number, period: number) => light(wrap(t - lagMs, period));
