import type { Tone } from './replay/surface/ascii.js';
import type { AsciiFrame } from './replay/surface/beat.js';

/**
 * A day's panel scene on the year's comic page, in `src/extras/<year>/<day>/scene.ts`; the module's
 * exports form a `PanelScene`. See docs/extras/roles/scene.md for what makes a good one.
 *
 * It shows how the day works, at panel scale: a short looping comic scene of the day's mechanism (the
 * thing its story and replay show), with real action, not a twinkle. The idle loop plays the simple
 * case (part 1); hovering plays a bigger move that reveals the twist (part 2), looping while the
 * pointer stays. Never draw puzzle input or anything derived from it; make up a tiny example.
 *
 * It is drawn in big type: the panel picks the largest font (at most 44 px) at which the scene's
 * `core` still fits, then asks for a frame of however many cells fill the panel at that font. Keep the
 * core small enough that it lands at 22 px or more on a desktop panel; on a phone the panel grows as
 * tall as the core needs at 16 px, so there only its width limits the core (docs/extras/roles/scene.md
 * lists a core per panel size). The scene keeps its picture inside the core box (centred)
 * and fills the cells around it with scenery that repeats (more forest, more fog, more sky), so it
 * reads big at any panel shape.
 */
export interface PanelScene {
	/** The smallest grid that holds the picture. */
	core: { cols: number; rows: number };
	/** Length of the idle loop in ms; `frame(PERIOD)` matches `frame(0)`. */
	PERIOD: number;
	/** The idle time that stands for the scene at rest and under reduced motion. */
	STILL: number;
	/** Length of the hover loop in ms; the panel passes the hover time modulo this. */
	HOVER: number;
	/** The hover time shown, held, under reduced motion: the moment that best tells the twist. */
	HOVER_STILL: number;
	/**
	 * The picture at idle time `t` (0 to PERIOD) on a grid of `cols` by `rows` cells (never smaller than
	 * the core). `hover` is the time into the hover loop (0 to HOVER), or null when the pointer is not
	 * on the panel; the idle clock keeps running underneath, for scenery such as fog.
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
