/**
 * The year page as a comic page: each day is a panel, read in order, laid out on a grid of 12 columns
 * in blocks. A block is one or two grid rows tall and always completely filled, so the page never has
 * a hole; inside it panels differ in size and shape, the way a comic page does: two panels split 7:5
 * or 8:4, three split 5:4:3, a tall panel beside a stack of two, a splash across the page.
 *
 * A day's size is data, a hint in its extras (`panel.json`): the least room it asks for. The packer may
 * give a small day more (stand it tall beside a stack) for variety, never less. Any change to a hint,
 * or a new day, re-flows the whole page. Pure and deterministic: the same sizes and capacity always
 * give the same page.
 *
 * Capacity is how many panels fit side by side on this screen: 3 on a wide one, 2 on a tablet or
 * phone, 1 on a very narrow one. A grid row never holds more panels than that.
 */

/** How much room a day's panel asks for. */
export type PanelSize = 'small' | 'wide' | 'tall' | 'splash';

export const COLUMNS = 12;

/** A panel on the grid: 0-based column and row, and how many of each it spans. */
export interface Placed {
	index: number;
	col: number;
	cols: number;
	row: number;
	rows: number;
}

export interface ComicLayout {
	/** One per day, in the input order. */
	panels: Placed[];
	/** The blocks, top to bottom: the first grid row each starts on and how many it spans. */
	blocks: { row: number; rows: number }[];
	/** Grid rows in all. */
	rows: number;
}

/** A block shape: the panels it takes (relative to the block), its height, and what it costs. */
interface Block {
	kind: string;
	rows: number;
	cost: number;
	place: (mirror: boolean) => Omit<Placed, 'index'>[];
}

type Shape = (sizes: readonly PanelSize[], capacity: number) => Block | null;

const flat = (widths: number[]) => () => {
	let col = 0;
	return widths.map((cols) => ({ col: (col += cols) - cols, cols, row: 0, rows: 1 }));
};
const mirrored = (widths: number[]) => (mirror: boolean) => flat(mirror ? [...widths].reverse() : widths)();

/** One panel across the block. */
const single: Shape = ([size], capacity) => {
	const rows = (size === 'splash' && capacity > 1) || (size === 'tall' && capacity === 3) ? 2 : 1;
	// A splash owns its block; a wide panel alone is fine on a narrow screen; a small one is a last resort.
	const cost = { splash: 0, wide: capacity < 3 ? 0.5 : 3, tall: capacity === 1 ? 0 : 6, small: capacity === 1 ? 0 : 10 }[size];
	return { kind: 'single', rows, cost, place: () => [{ col: 0, cols: COLUMNS, row: 0, rows }] };
};

/** Two panels side by side in one row, never the same width. */
const pair: Shape = (sizes, capacity) => {
	if (capacity < 2 || sizes.some((s) => s === 'tall' || s === 'splash')) return null;
	const [a, b] = sizes;
	if (capacity === 2 && (a === 'wide' || b === 'wide')) return null;
	if (a === 'wide' && b === 'wide') return { kind: 'pair', rows: 1, cost: 2, place: flat([6, 6]) };
	if (a === 'wide') return { kind: 'pair', rows: 1, cost: 0.5, place: flat([8, 4]) };
	if (b === 'wide') return { kind: 'pair', rows: 1, cost: 0.5, place: flat([4, 8]) };
	return { kind: 'pair', rows: 1, cost: 1, place: mirrored([7, 5]) };
};

/** Three small panels in one row, each a different width. */
const trio: Shape = (sizes, capacity) => {
	if (capacity < 3 || sizes.some((s) => s !== 'small')) return null;
	return { kind: 'trio', rows: 1, cost: 1.5, place: mirrored([5, 4, 3]) };
};

/**
 * A tall panel two rows high beside a stack of two. Read row by row, so the tall one is either the
 * first (on the left) or the second (on the right, the third panel under the first). A small day can
 * stand tall for variety, at a small cost.
 */
const tallStack: Shape = (sizes, capacity) => {
	if (capacity < 2 || sizes.some((s) => s === 'splash')) return null;
	const talls = sizes.flatMap((s, i) => (s === 'tall' ? [i] : []));
	if (talls.length > 1 || talls[0] === 2) return null;
	const wides = sizes.filter((s) => s === 'wide').length;
	if (capacity === 2 && wides) return null;
	const [tallCols, stackCols] = capacity === 3 ? [5, 7] : [6, 6];
	const fixed = talls[0];
	const left = (): Omit<Placed, 'index'>[] => [
		{ col: 0, cols: tallCols, row: 0, rows: 2 },
		{ col: tallCols, cols: stackCols, row: 0, rows: 1 },
		{ col: tallCols, cols: stackCols, row: 1, rows: 1 }
	];
	const right = (): Omit<Placed, 'index'>[] => [
		{ col: 0, cols: stackCols, row: 0, rows: 1 },
		{ col: stackCols, cols: tallCols, row: 0, rows: 2 },
		{ col: 0, cols: stackCols, row: 1, rows: 1 }
	];
	// A wide day in the stack is fine; a wide day stood tall would lose its width.
	const place = (mirror: boolean) => {
		const tallAt = fixed ?? (mirror && sizes[1] !== 'wide' ? 1 : sizes[0] !== 'wide' ? 0 : 1);
		return tallAt === 0 ? left() : right();
	};
	const promotable = fixed !== undefined || sizes[0] !== 'wide' || sizes[1] !== 'wide';
	if (!promotable) return null;
	return { kind: 'tallStack', rows: 2, cost: fixed !== undefined ? 0 : 1.2, place };
};

/** Two panels side by side, both two rows high: a tall day and its neighbour stood tall too. */
const tallPair: Shape = (sizes, capacity) => {
	if (capacity < 2 || sizes.some((s) => s === 'splash' || s === 'wide') || !sizes.includes('tall')) return null;
	const both = sizes.every((s) => s === 'tall');
	return { kind: 'tallPair', rows: 2, cost: both ? 1 : 3, place: (mirror) => mirrored(both ? [6, 6] : [5, 7])(mirror).map((p) => ({ ...p, rows: 2 })) };
};

/**
 * A splash with one small or tall day beside it, both two rows high, the splash the wider: so a day
 * next to a splash shares its block instead of standing alone across the page.
 */
const splashSide: Shape = (sizes, capacity) => {
	if (capacity < 3) return null;
	const at = sizes.indexOf('splash');
	const other = sizes[1 - at];
	if (at < 0 || other === 'splash' || other === 'wide') return null;
	return { kind: 'splashSide', rows: 2, cost: 4, place: () => flat(at === 0 ? [8, 4] : [4, 8])().map((p) => ({ ...p, rows: 2 })) };
};

const SHAPES: { take: number; shape: Shape }[] = [
	{ take: 1, shape: single },
	{ take: 2, shape: pair },
	{ take: 2, shape: tallPair },
	{ take: 2, shape: splashSide },
	{ take: 3, shape: trio },
	{ take: 3, shape: tallStack }
];

/** The same block kind twice running reads like a grid of equal boxes; it costs a little. */
const REPEAT = 1;
/** Each grid row costs a little, so the page stays compact when shapes are otherwise equal. */
const ROW = 0.5;

/** Lays the days out in order as blocks, picking the cheapest page by dynamic programming. */
export function layoutComic(sizes: readonly PanelSize[], capacity: number): ComicLayout {
	const cap = Math.max(1, Math.min(3, Math.floor(capacity)));
	const n = sizes.length;
	type Step = { cost: number; from: number; fromKind: string; block: Block | null };
	// best[i] maps the kind of the last block to the cheapest layout of the first i days ending in it.
	const best: Map<string, Step>[] = Array.from({ length: n + 1 }, () => new Map());
	best[0].set('', { cost: 0, from: -1, fromKind: '', block: null });
	for (let start = 0; start < n; start++) {
		for (const [kind, step] of best[start]) {
			for (const { take, shape } of SHAPES) {
				if (start + take > n) continue;
				const block = shape(sizes.slice(start, start + take), cap);
				if (!block) continue;
				const cost = step.cost + block.cost + block.rows * ROW + (block.kind === kind ? REPEAT : 0);
				const known = best[start + take].get(block.kind);
				if (!known || cost < known.cost) best[start + take].set(block.kind, { cost, from: start, fromKind: kind, block });
			}
		}
	}

	// Walk back from the cheapest end; ties go to the first kind found, the same every time.
	let end = n;
	let kind = [...best[n].entries()].reduce((a, b) => (b[1].cost < a[1].cost ? b : a))[0];
	const blocks: { start: number; block: Block }[] = [];
	while (end > 0) {
		const step = best[end].get(kind)!;
		blocks.unshift({ start: step.from, block: step.block! });
		end = step.from;
		kind = step.fromKind;
	}

	// Every other block of a kind is mirrored, so a page alternates 7:5 with 5:7, tall left with right.
	const panels: Placed[] = [];
	const placed: { row: number; rows: number }[] = [];
	const seen = new Map<string, number>();
	let row = 0;
	for (const { start, block } of blocks) {
		const count = seen.get(block.kind) ?? 0;
		seen.set(block.kind, count + 1);
		block.place(count % 2 === 1).forEach((p, i) => panels.push({ index: start + i, ...p, row: row + p.row }));
		placed.push({ row, rows: block.rows });
		row += block.rows;
	}
	return { panels, blocks: placed, rows: row };
}

/**
 * How a panel's edges lean, in units of the page's slant (a length the page sets per screen width).
 * Each edge has a shift at both ends: `left` and `right` edges move right at their `top` and `bottom`
 * ends, `top` and `bottom` edges move down at their `left` and `right` ends. A shift of 0 is the grid
 * cell's own edge.
 */
export interface PanelShape {
	left: { top: number; bottom: number };
	right: { top: number; bottom: number };
	top: { left: number; right: number };
	bottom: { left: number; right: number };
}

/** How far each gutter leans, picked in turn by the gutter's place, so neighbours differ. */
const LEANS = [1, -0.6, 0.8, -1, 0.5, -0.8, 0.6, -0.5];
const lean = (key: number) => LEANS[((key % LEANS.length) + LEANS.length) % LEANS.length];

/**
 * Slanted gutters for a laid out page. Every gutter is one straight line that leans, and both panels
 * beside it shift their edges by the same amount at the same place, so the gutter keeps its width
 * and the page still has no hole. The page's outer edges stay straight.
 *
 * - A gutter between panels side by side spans its block's rows, leaning from +lean at the top to
 *   -lean at the bottom; a panel takes the part along its own rows.
 * - A gutter between blocks spans the whole page, from +lean on the left to -lean on the right.
 * - A gutter inside a block (between the two panels of a stack) spans the stack's columns.
 */
export function shapePanels(layout: ComicLayout): PanelShape[] {
	const blockOf = (row: number) => layout.blocks.findIndex((b) => row >= b.row && row < b.row + b.rows);
	return layout.panels.map((p) => {
		const b = blockOf(p.row);
		const block = layout.blocks[b];
		// A vertical gutter at column x in this block, read at grid row y.
		const vertical = (x: number, y: number) => (x === 0 || x === COLUMNS ? 0 : lean(b * 13 + x) * (1 - (2 * (y - block.row)) / block.rows));
		// A horizontal gutter at grid row y, read at column x: between blocks it spans the page, inside a
		// block it spans the panels that meet there.
		const horizontal = (y: number, x: number) => {
			if (y === 0 || y === layout.rows) return 0;
			const between = layout.blocks.some((k) => k.row === y);
			if (between) return lean(y * 7 + 3) * (1 - (2 * x) / COLUMNS);
			const meeting = layout.panels.filter((q) => q.row + q.rows === y || q.row === y);
			const from = Math.min(...meeting.map((q) => q.col));
			const to = Math.max(...meeting.map((q) => q.col + q.cols));
			return lean(y * 7 + 5) * (1 - (2 * (x - from)) / (to - from));
		};
		const round = (n: number) => Math.round(n * 1000) / 1000 || 0;
		return {
			left: { top: round(vertical(p.col, p.row)), bottom: round(vertical(p.col, p.row + p.rows)) },
			right: { top: round(vertical(p.col + p.cols, p.row)), bottom: round(vertical(p.col + p.cols, p.row + p.rows)) },
			top: { left: round(horizontal(p.row, p.col)), right: round(horizontal(p.row, p.col + p.cols)) },
			bottom: { left: round(horizontal(p.row + p.rows, p.col)), right: round(horizontal(p.row + p.rows, p.col + p.cols)) }
		};
	});
}
