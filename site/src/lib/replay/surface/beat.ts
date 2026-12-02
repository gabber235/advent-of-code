import type { Tone, ToneOf } from './ascii';

/** One picture on a character grid: a line per row, and optionally a tone per cell. */
export interface AsciiFrame {
	lines: readonly string[];
	/** `tones[y][x]`; a missing row or cell takes the default text colour. */
	tones?: readonly (readonly (Tone | undefined)[] | undefined)[];
}

/**
 * A looping ASCII animation as a pure function of time, so it can be stepped, tested, and frozen for
 * frame strips without a browser: the same `t` always draws the same frame.
 */
export interface Beat {
	/** Grid size in characters. */
	cols: number;
	rows: number;
	/** Length of one loop in ms; `frame(PERIOD)` should match `frame(0)` so the loop has no seam. */
	PERIOD: number;
	/** The time whose frame stands in for the whole beat when it is not playing or motion is reduced. */
	STILL: number;
	frame(t: number): AsciiFrame;
}

/** The time inside the loop to draw: the still while paused or under reduced motion, else the clock. */
export function beatTime(beat: Pick<Beat, 'PERIOD' | 'STILL'>, now: number, moving: boolean): number {
	if (!moving) return beat.STILL;
	return ((now % beat.PERIOD) + beat.PERIOD) % beat.PERIOD;
}

/** A frame's tones as the lookup `AsciiGrid` takes. */
export function frameTone(frame: AsciiFrame): ToneOf | undefined {
	const tones = frame.tones;
	if (!tones) return undefined;
	return (x, y) => tones[y]?.[x];
}

/** Pads or cuts every line to the grid, so a frame never reflows the panel. */
export function fitFrame(frame: AsciiFrame, cols: number, rows: number): string[] {
	return Array.from({ length: rows }, (_, y) => (frame.lines[y] ?? '').padEnd(cols).slice(0, cols));
}
