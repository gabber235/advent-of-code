import type { GlowStep } from './glow';

/** The colours a character cell can take, each an Aurora token (see AsciiGrid.svelte). */
export const TONES = ['text', 'dim', 'line', 'cool', 'mid', 'ice', 'warm', 'hot', 'red', 'rose', 'deep', 'violet', 'orchid', 'spark'] as const;
export type Tone = (typeof TONES)[number];

export type ToneOf = (x: number, y: number, ch: string) => Tone | undefined;

export interface ToneRun<T = Tone> {
	text: string;
	tone: T | undefined;
}

/** A row cut into runs of one tone, so a big map renders as a few spans per row, not one per cell. */
export function toneRuns<T = Tone>(line: string, y: number, tone?: (x: number, y: number, ch: string) => T | undefined): ToneRun<T>[] {
	if (!tone) return [{ text: line, tone: undefined }];
	const runs: ToneRun<T>[] = [];
	let x = 0;
	for (const ch of line) {
		const t = tone(x, y, ch);
		const last = runs.at(-1);
		if (last && last.tone === t) last.text += ch;
		else runs.push({ text: ch, tone: t });
		x++;
	}
	return runs;
}

/** A cell's glow step (`glow.ts`), or none for a cell that is not a light. */
export type GlowOf = (x: number, y: number) => GlowStep | undefined;

/** One ring of a glow's halo on a character grid: the glyph drawn around the core, its tone and step. */
export interface HaloRing {
	glyph: string;
	tone: Tone;
	step: GlowStep;
}

/** A light on a character grid (`cellGlow`): the core's tone and step, and its halo. */
export interface Glow {
	/** The emitter's tone, or `dim` while off. */
	tone: Tone;
	step: GlowStep;
	/** Rings out from the core, innermost first; a light below `bright` has none. */
	rings: HaloRing[];
}

/** Halo glyphs per ring, innermost first. */
export const HALO_GLYPHS: readonly string[] = ['+', '·'];
