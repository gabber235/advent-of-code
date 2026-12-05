import type { Tone } from './replay/surface/ascii.js';
import type { AsciiFrame } from './replay/surface/beat.js';
import { cellGlow, haloCells, type GlowStep } from './replay/surface/glow.js';
import { asciiLine, lineShare } from './replay/surface/line.js';
import type { Point } from './replay/motion/motion.js';

// The kit parts a scene reaches for, in one place, so a day finds them here instead of writing its own
// (docs/extras/kit.md, Scenes, says what each replaces).
export { cruise, quadIn, cubicIn, cubicOut, quadInOut, cubicInOut, smoothstep } from './replay/motion/curves.js';
export { clamp01, within, lerp, wrap } from './replay/motion/maths.js';
export { Beats } from './replay/motion/beats.js';
export { cellArc, type CellArc, type CellArcOptions } from './replay/motion/cellArc.js';
export { carryAt, carryAll, type Handoff } from './replay/motion/carry.js';
export { cellGlow, glowStep, haloCells, shade, lightAt, type GlowStep } from './replay/surface/glow.js';
export { asciiLine, lineShare } from './replay/surface/line.js';
export { HALO_GLYPHS, TONES, type Tone } from './replay/surface/ascii.js';
export type { AsciiFrame } from './replay/surface/beat.js';
export type { Point } from './replay/motion/motion.js';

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
 * core small enough that it lands at 22 px or more on a desktop panel; on a phone or tablet the panel
 * grows as tall as its width lets the scene land at up to 22 px (at least 16 px; `narrowHeight`), so
 * there only its width limits the core (docs/extras/roles/scene.md lists a core per panel size). The
 * scene keeps its picture inside the core box (centred) and fills the cells around it with scenery
 * that repeats (more forest, more fog, more sky), so it reads big at any panel shape.
 *
 * A scene whose picture is wide may also offer `cores`: other arrangements of the same picture (the
 * same parts stacked, for a narrow panel). The panel draws whichever core lands at the biggest font
 * in its box and tells `frame` which one through `grid.core`.
 */
export interface PanelScene {
	/** The smallest grid that holds the picture. */
	core: Core;
	/**
	 * Other arrangements of the picture, each with its smallest grid, for panels of other shapes (a
	 * stacked one for a narrow panel). Optional; `core` wins a tie.
	 */
	cores?: readonly Core[];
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
	 * `grid.core`, the core the panel picked: `core` or one of `cores`, the same object). `hover` is the
	 * time into the hover loop (0 to HOVER), or null when the pointer is not on the panel; the idle clock
	 * keeps running underneath, for scenery such as fog.
	 */
	frame(t: number, grid: Grid, hover: number | null): AsciiFrame;
}

/** A grid size in cells. */
export interface Core {
	cols: number;
	rows: number;
}

/** The grid a frame is drawn on, and the core the panel picked for it. */
export interface Grid extends Core {
	core: Core;
}

/** Every core a scene can draw, `core` first. */
export const coresOf = (scene: Pick<PanelScene, 'core' | 'cores'>): Core[] => [scene.core, ...(scene.cores ?? [])];

/**
 * The core that lands at the biggest font in a box `width` by `height` px, and that font: at most
 * `max`, at least 8, in half px steps. A cell is `advance` times the font size wide (VT323's advance);
 * an earlier core wins a tie.
 */
export function fitCore(scene: Pick<PanelScene, 'core' | 'cores'>, width: number, height: number, advance: number, max: number) {
	let best = { core: scene.core, size: -Infinity };
	for (const core of coresOf(scene)) {
		const size = Math.floor(Math.min(max, height / core.rows, width / (core.cols * advance)) * 2) / 2;
		if (size > best.size) best = { core, size };
	}
	return { core: best.core, size: Math.max(8, best.size) };
}

/** On a phone or tablet a scene's panel grows until the scene lands at the desktop size, never under 16 px. */
export const NARROW = { min: 16, max: 22 };

/**
 * The height in px a scene asks for in a box `width` px wide on a phone or tablet, where the panel
 * grows to fit: the rows of the core that lands at the biggest font at that width (up to
 * `NARROW.max`), at that font and at least `NARROW.min`.
 */
export function narrowHeight(scene: Pick<PanelScene, 'core' | 'cores'>, width: number, advance: number) {
	const { core, size } = fitCore(scene, width, Infinity, advance, NARROW.max);
	return core.rows * Math.max(NARROW.min, size);
}

/**
 * Where a picture of `core` cells sits centred on `grid`: its top left cell. An odd spare column goes
 * right of it; an odd spare row goes below it, or above it with `spare: 'above'`. `dy` moves it down
 * that many rows (2026 day 3 keeps two rows clear above its trees).
 */
export function place(grid: Core, core: Core, { dy = 0, spare = 'below' }: { dy?: number; spare?: 'above' | 'below' } = {}): Point {
	const round = spare === 'above' ? Math.ceil : Math.floor;
	return { x: Math.floor((grid.cols - core.cols) / 2), y: round((grid.rows - core.rows) / 2) + dy };
}

/**
 * How many cells scenery that repeats every `length` cells has drifted at idle time `t`, in whole
 * cells. It always drifts a whole number of lengths per loop of `period` ms, so it meets itself at the
 * seam: one length per loop, or with `ms` as near one cell per `ms` as that allows. Read the pattern at
 * `wrap(x - scroll(...), length)`.
 */
export function scroll(t: number, length: number, { period, ms }: { period: number; ms?: number }): number {
	const laps = ms === undefined ? 1 : Math.max(1, Math.round(period / (length * ms)));
	return Math.floor((t / period) * length * laps);
}

/** A sprite's size in cells: its widest row by its row count, for `place`. */
export const spriteSize = (rows: readonly (string | null)[]): Core => ({ cols: Math.max(0, ...rows.map((r) => r?.length ?? 0)), rows: rows.length });

/** A blank grid of cells to draw a frame on, each with a character, a tone and, for a light, a glow step. */
export class Canvas {
	readonly lines: string[][];
	readonly tones: (Tone | undefined)[][];
	readonly glows: (GlowStep | undefined)[][];

	constructor(
		readonly cols: number,
		readonly rows: number
	) {
		this.lines = Array.from({ length: rows }, () => new Array<string>(cols).fill(' '));
		this.tones = Array.from({ length: rows }, () => new Array<Tone | undefined>(cols).fill(undefined));
		this.glows = Array.from({ length: rows }, () => new Array<GlowStep | undefined>(cols).fill(undefined));
	}

	/**
	 * Writes a character, if it lands on the grid. A light passes its glow step (`cellGlow(level,
	 * emitter)` gives the tone and the step), so it brightens in its own colour.
	 */
	set(x: number, y: number, ch: string, tone?: Tone, glow?: GlowStep) {
		if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
		this.lines[y][x] = ch;
		this.tones[y][x] = tone;
		this.glows[y][x] = glow;
	}

	/** A straight line from one cell to another, a glyph per step (`asciiLine`); `share` draws only its first part, as a beam drawing in. */
	line(from: Point, to: Point, tone?: Tone, share = 1) {
		for (const c of lineShare(asciiLine(from, to), share)) this.set(c.x, c.y, c.ch, tone);
	}

	/** A light at (x, y): `core` lit by `cellGlow(level, emitter)`, its halo rings drawn on blank cells around it. */
	light(x: number, y: number, core: string, level: number, emitter: Tone = 'warm') {
		const { tone, step, rings } = cellGlow(level, emitter);
		rings.forEach((ring, r) => {
			for (const [dx, dy] of haloCells(r + 1)) if (this.lines[y + dy]?.[x + dx] === ' ') this.set(x + dx, y + dy, ring.glyph, ring.tone, ring.step);
		});
		this.set(x, y, core, tone, step);
	}

	/** Draws a sprite's rows with its top left at (x, y); a space, or a null row, leaves what is under it. */
	sprite(x: number, y: number, rows: readonly (string | null)[], tone: Tone | ((ch: string) => Tone)) {
		rows.forEach((row, dy) =>
			[...(row ?? '')].forEach((ch, dx) => {
				if (ch !== ' ') this.set(x + dx, y + dy, ch, typeof tone === 'function' ? tone(ch) : tone);
			})
		);
	}

	frame(): AsciiFrame {
		return { lines: this.lines.map((row) => row.join('')), tones: this.tones, glows: this.glows };
	}
}
