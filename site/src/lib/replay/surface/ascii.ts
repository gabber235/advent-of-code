/** The colours a character cell can take, each an Aurora token (see AsciiGrid.svelte). */
export type Tone = 'text' | 'dim' | 'line' | 'cool' | 'mid' | 'ice' | 'warm' | 'hot' | 'red';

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
