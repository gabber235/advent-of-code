import type { Tone } from './replay/surface/ascii.js';
import type { AsciiFrame } from './replay/surface/beat.js';

/**
 * A day's panel scene on the year's comic page, in `src/extras/<year>/<day>/scene.ts`; the module's
 * exports form a `PanelScene`. It is drawn in big type: the panel picks the largest font at which the
 * scene's `core` still fits, then asks for a frame of however many cells fill the panel at that font.
 * The scene keeps its picture inside a core box (centred) and fills the cells around it with
 * scenery that repeats (more forest, more fog, more sky), so it reads big at any panel shape.
 */
export interface PanelScene {
	/** The smallest grid that holds the picture. */
	core: { cols: number; rows: number };
	/** Length of the idle loop in ms; `frame(PERIOD)` matches `frame(0)`. */
	PERIOD: number;
	/** The idle time that stands for the scene at rest and under reduced motion. */
	STILL: number;
	/**
	 * The picture at idle time `t` on a grid of `cols` by `rows` cells (never smaller than the core).
	 * `hover` is the ms since the pointer came onto the panel, or null when it is not there; under
	 * reduced motion it jumps straight to the hover's end.
	 */
	frame(t: number, grid: { cols: number; rows: number }, hover: number | null): AsciiFrame;
}

/** A blank grid of cells to draw a frame on, each with a character and a tone. */
export class Canvas {
	readonly lines: string[][];
	readonly tones: (Tone | undefined)[][];

	constructor(
		readonly cols: number,
		readonly rows: number
	) {
		this.lines = Array.from({ length: rows }, () => new Array<string>(cols).fill(' '));
		this.tones = Array.from({ length: rows }, () => new Array<Tone | undefined>(cols).fill(undefined));
	}

	/** Writes a character, if it lands on the grid. */
	set(x: number, y: number, ch: string, tone?: Tone) {
		if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
		this.lines[y][x] = ch;
		this.tones[y][x] = tone;
	}

	/** Draws a sprite's rows with its top left at (x, y); a space leaves what is under it. */
	sprite(x: number, y: number, rows: readonly string[], tone: Tone | ((ch: string) => Tone)) {
		rows.forEach((row, dy) =>
			[...row].forEach((ch, dx) => {
				if (ch !== ' ') this.set(x + dx, y + dy, ch, typeof tone === 'function' ? tone(ch) : tone);
			})
		);
	}

	frame(): AsciiFrame {
		return { lines: this.lines.map((row) => row.join('')), tones: this.tones };
	}
}
