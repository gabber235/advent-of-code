/** The colours a character cell can take, each an Aurora token (see AsciiGrid.svelte). */
export type Tone = 'text' | 'dim' | 'line' | 'cool' | 'mid' | 'ice' | 'warm' | 'hot' | 'red' | 'rose' | 'deep' | 'violet' | 'orchid' | 'spark';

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

/** One ring of a glow's halo on a character grid: the glyph drawn around the core and its tone. */
export interface HaloRing {
	glyph: string;
	tone: Tone;
}

export interface Glow {
	/** The core's tone, stepping along the ramp. */
	tone: Tone;
	/** Rings out from the core, innermost first; a dim light has none. */
	rings: HaloRing[];
}

/** The steps a light climbs on a character grid, dark to bright. */
export const TONE_RAMP: readonly Tone[] = ['dim', 'mid', 'warm', 'hot'];
/** Halo glyphs per ring, innermost first. */
export const HALO_GLYPHS: readonly string[] = ['+', '·'];

/**
 * A glow level (0 for off, 1 for full; `glowLevel` overshoots to 1.4, which stays hot) as a tone on
 * the ramp `dim`, `mid`, `warm`, `hot`, with halo rings that appear as the light brightens. Each ring
 * is a step dimmer than the one inside it, so every light on the site fades the same way.
 */
export function toneRamp(level: number): Glow {
	const l = Math.max(0, Math.min(1, level));
	const step = Math.min(TONE_RAMP.length - 1, Math.floor(l * TONE_RAMP.length));
	// A ring per step past `mid`: warm gets one, hot gets two.
	const count = Math.max(0, Math.min(HALO_GLYPHS.length, step - 1));
	const rings = Array.from({ length: count }, (_, r) => ({ glyph: HALO_GLYPHS[r], tone: TONE_RAMP[step - 1 - r] }));
	return { tone: TONE_RAMP[step], rings };
}
