/**
 * A character grid picture composed from named layers, for a `Beat`'s `frame(t)`. Things are put on a
 * layer at a cell; layers draw in order, and within a layer later puts draw over earlier ones. A
 * thing's mask says which of its cells hide what is under them, so "inside the cart" can sit under the
 * cart's front wall, and a thing that passes behind scenery can be seen through it, dimmed, by design.
 *
 * A mask is rows of marks over the thing's footprint: a space hides nothing, `#` is a wall that hides
 * everything under it, and any other mark (say `+`) is a window: it hides what is under it, except a
 * thing put with `behind: 'dim'`, which shows through it dimmed (the gaps in a fence).
 */
import { toneRamp, type Tone } from './ascii';
import type { AsciiFrame } from './beat';
import type { Drawable } from './sprite';
import type { CellMask } from '../motion/cellArc';

/** The usual depth order, back to front. */
export const LAYERS = ['back', 'scenery', 'inside', 'front', 'fx'] as const;
export type Layer = (typeof LAYERS)[number];

export interface PutOptions {
	/** The tone of every glyph without its own. */
	tone?: Tone;
	/** Overrides the drawable's mask: `#` a wall, another mark a window, a space nothing. */
	mask?: readonly string[];
	/**
	 * Where something in front covers this thing with a window (a gap in a fence), `dim` shows this
	 * thing's glyph there in the dim tone, as seen through; `hide` (the default) lets the window cover
	 * it. Glyphs and walls in front always win.
	 */
	behind?: 'hide' | 'dim';
	/** Draw glyphs only on cells nothing else has drawn on, and hide nothing: snow, a halo. */
	soft?: boolean;
}

/** What a cell of a thing does to what is under it. */
const Cover = { None: 0, Wall: 1, Window: 2 } as const;
type Cover = (typeof Cover)[keyof typeof Cover];

interface Item {
	x: number;
	y: number;
	rows: string[];
	tones: (Tone | undefined)[][];
	cover: Cover[][];
	behind: 'hide' | 'dim';
	soft: boolean;
}

interface Cell {
	ch: string;
	tone: Tone | undefined;
	/** The item whose cell is on top, glyph or masked space. */
	owner: Item | null;
	/** The top is a window's masked space. */
	window: boolean;
}

export class AsciiScene<L extends string = Layer> {
	readonly cols: number;
	readonly rows: number;
	readonly layers: readonly L[];
	#items = new Map<L, Item[]>();

	constructor(cols: number, rows: number, layers: readonly L[] = LAYERS as unknown as readonly L[]) {
		this.cols = cols;
		this.rows = rows;
		this.layers = layers;
		for (const l of layers) this.#items.set(l, []);
	}

	/** Puts text (one row, or several) or a sprite pose at cell (`x`, `y`), its top left. */
	put(layer: L, x: number, y: number, what: string | readonly string[] | Drawable, options: PutOptions = {}): this {
		const list = this.#items.get(layer);
		if (!list) throw new RangeError(`no layer "${layer}"; this scene has ${this.layers.join(', ')}`);
		const d: Drawable = typeof what === 'string' ? { rows: [what] } : 'rows' in what ? (what as Drawable) : { rows: what as readonly string[] };
		const rows = d.rows.map((r) => [...r]);
		const mask = options.mask ?? d.mask;
		list.push({
			x: Math.round(x),
			y: Math.round(y),
			rows: d.rows.map((r) => r),
			tones: rows.map((r, j) => r.map((ch, i) => (ch === ' ' ? undefined : (d.tones?.[j]?.[i] ?? options.tone)))),
			cover: rows.map((r, j) => r.map((ch, i) => (options.soft ? Cover.None : coverOf(mask ? (mask[j]?.[i] ?? ' ') : ch === ' ' ? ' ' : '#')))),
			behind: options.behind ?? 'hide',
			soft: options.soft ?? false
		});
		return this;
	}

	/**
	 * A light at (`x`, `y`): `core` in the tone `toneRamp(level)` gives, with its halo rings drawn soft
	 * around it in ellipses twice as wide as tall, since a character cell is about twice as tall as wide.
	 */
	glow(layer: L, x: number, y: number, level: number, core = 'O'): this {
		const { tone, rings } = toneRamp(level);
		rings.forEach((ring, r) => {
			const n = r + 1;
			for (let dy = -n; dy <= n; dy++)
				for (let dx = -2 * n; dx <= 2 * n; dx++) {
					const d = Math.hypot(dx / 2, dy);
					if (d > n - 1 && d <= n) this.put(layer, x + dx, y + dy, ring.glyph, { tone: ring.tone, soft: true });
				}
		});
		return this.put(layer, x, y, core, { tone });
	}

	/** Cells that something on these layers (all layers when none are named) hides: an obstacle mask for `cellArc`. */
	mask(...layers: L[]): CellMask {
		const pick = layers.length ? layers : this.layers;
		const taken = new Set<number>();
		for (const l of pick)
			for (const item of this.#items.get(l) ?? [])
				item.cover.forEach((row, j) => row.forEach((c, i) => c !== Cover.None && taken.add((item.y + j) * this.cols + item.x + i)));
		return (x, y) => x >= 0 && x < this.cols && y >= 0 && y < this.rows && taken.has(y * this.cols + x);
	}

	/** The composed picture. */
	frame(): AsciiFrame {
		const grid: Cell[][] = Array.from({ length: this.rows }, () => Array.from({ length: this.cols }, () => ({ ch: ' ', tone: undefined, owner: null, window: false })));
		const all = this.layers.flatMap((l) => this.#items.get(l) ?? []);
		const rank = new Map(all.map((item, i) => [item, i]));
		const each = (item: Item, fn: (cell: Cell, ch: string, tone: Tone | undefined, cover: Cover) => void) =>
			item.rows.forEach((row, j) =>
				[...row].forEach((ch, i) => {
					const cell = grid[item.y + j]?.[item.x + i];
					if (cell) fn(cell, ch, item.tones[j][i], item.cover[j][i]);
				})
			);
		for (const item of all) {
			if (item.soft) continue;
			each(item, (cell, ch, tone, cover) => {
				if (ch !== ' ') Object.assign(cell, { ch, tone, owner: item, window: false });
				else if (cover !== Cover.None) Object.assign(cell, { ch: ' ', tone: undefined, owner: item, window: cover === Cover.Window });
			});
		}
		// Seen through: a dimmed thing shows where something in front covers it with a window.
		for (const item of all)
			if (item.behind === 'dim')
				each(item, (cell, ch) => {
					if (ch !== ' ' && cell.window && cell.owner && rank.get(cell.owner)! > rank.get(item)!) Object.assign(cell, { ch, tone: 'dim' });
				});
		for (const item of all)
			if (item.soft)
				each(item, (cell, ch, tone) => {
					if (ch !== ' ' && cell.ch === ' ' && !cell.owner) Object.assign(cell, { ch, tone });
				});
		return {
			lines: grid.map((row) => row.map((c) => c.ch).join('')),
			tones: grid.map((row) => row.map((c) => c.tone))
		};
	}
}

function coverOf(mark: string): Cover {
	return mark === ' ' ? Cover.None : mark === '#' ? Cover.Wall : Cover.Window;
}
