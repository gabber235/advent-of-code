import { describe, expect, it } from 'vitest';
import { COLUMNS, layoutComic, shapePanels, type ComicLayout, type PanelSize } from './comic';

const SIZES: PanelSize[] = ['small', 'wide', 'tall', 'splash'];

/** Every sequence of sizes exactly `length` long. */
function* sequences(length: number): Generator<PanelSize[]> {
	if (length === 0) return yield [];
	for (const rest of sequences(length - 1)) for (const size of SIZES) yield [...rest, size];
}

/** Which panel covers each cell of the grid; throws on an overlap. */
function cells(layout: ComicLayout): number[][] {
	const grid = Array.from({ length: layout.rows }, () => new Array<number>(COLUMNS).fill(-1));
	for (const p of layout.panels)
		for (let r = p.row; r < p.row + p.rows; r++)
			for (let c = p.col; c < p.col + p.cols; c++) {
				if (grid[r][c] !== -1) throw new Error(`panels ${grid[r][c]} and ${p.index} overlap at ${r},${c}`);
				grid[r][c] = p.index;
			}
	return grid;
}

function check(sizes: PanelSize[], capacity: number) {
	const layout = layoutComic(sizes, capacity);
	const grid = cells(layout);
	// No holes: every cell of every row belongs to a panel.
	expect(grid.flat().includes(-1), `hole in ${sizes} at ${capacity}`).toBe(false);
	// Never more panels side by side than the screen holds.
	for (const row of grid) expect(new Set(row).size).toBeLessThanOrEqual(capacity);
	// Every day once, and in reading order: row by row, left to right, by each panel's top left corner.
	const read = [...layout.panels].sort((a, b) => a.row - b.row || a.col - b.col).map((p) => p.index);
	expect(read).toEqual(sizes.map((_, i) => i));
	return layout;
}

describe('layoutComic', () => {
	for (const capacity of [1, 2, 3]) {
		it(`fills the page, keeps the order and the row limit at capacity ${capacity}, for every sequence of sizes`, () => {
			for (let length = 1; length <= 6; length++) for (const sizes of sequences(length)) check(sizes, capacity);
		});
	}

	it('holds for whole years', () => {
		for (const length of [12, 25])
			for (const capacity of [1, 2, 3]) {
				check(Array(length).fill('small'), capacity);
				check(Array.from({ length }, (_, i) => SIZES[(i * 7) % 4]), capacity);
			}
	});

	it('is deterministic', () => {
		const sizes: PanelSize[] = ['splash', 'small', 'tall', 'small', 'small', 'wide', 'small', 'small', 'small', 'small', 'small', 'splash'];
		expect(layoutComic(sizes, 3)).toEqual(layoutComic([...sizes], 3));
	});

	it('never lays out a row of equal boxes for a year of small days', () => {
		for (const capacity of [2, 3]) {
			const { panels } = layoutComic(Array(12).fill('small'), capacity);
			const rows = Map.groupBy(
				panels.filter((p) => p.rows === 1),
				(p) => p.row
			);
			for (const row of rows.values()) if (row.length > 1) expect(new Set(row.map((p) => p.cols)).size).toBe(row.length);
		}
	});

	it('mixes shapes: a year of small days gets tall panels too', () => {
		expect(layoutComic(Array(12).fill('small'), 3).panels.some((p) => p.rows === 2)).toBe(true);
	});

	it('gives a day at least the room its hint asks for', () => {
		const sizes: PanelSize[] = ['small', 'wide', 'small', 'tall', 'small', 'small', 'splash', 'small'];
		const { panels } = layoutComic(sizes, 3);
		expect(panels[1].cols).toBeGreaterThanOrEqual(7);
		expect(panels[3].rows).toBe(2);
		// A splash is two rows high and at least two thirds of the page, sharing its block with at most one day.
		expect(panels[6].rows).toBe(2);
		expect(panels[6].cols).toBeGreaterThanOrEqual(8);
	});

	it('re-flows when a day grows', () => {
		const sizes: PanelSize[] = Array(12).fill('small');
		const before = layoutComic(sizes, 3);
		sizes[1] = 'splash';
		const after = layoutComic(sizes, 3);
		expect(after.panels[1].rows).toBe(2);
		expect(after.panels[1].cols).toBeGreaterThanOrEqual(8);
		expect(after).not.toEqual(before);
	});
});

describe('shapePanels', () => {
	/** A linear edge read at a point between its two ends. */
	const at = (from: number, to: number, a: number, b: number, x: number) => a + ((b - a) * (x - from)) / (to - from);

	function checkShapes(sizes: PanelSize[], capacity: number) {
		const layout = layoutComic(sizes, capacity);
		const shapes = shapePanels(layout);
		layout.panels.forEach((p, i) => {
			const s = shapes[i];
			// The page's outer edges stay straight, and no edge leans further than one slant.
			if (p.col === 0) expect(s.left).toEqual({ top: 0, bottom: 0 });
			if (p.col + p.cols === COLUMNS) expect(s.right).toEqual({ top: 0, bottom: 0 });
			if (p.row === 0) expect(s.top).toEqual({ left: 0, right: 0 });
			if (p.row + p.rows === layout.rows) expect(s.bottom).toEqual({ left: 0, right: 0 });
			for (const n of [s.left.top, s.left.bottom, s.right.top, s.right.bottom, s.top.left, s.top.right, s.bottom.left, s.bottom.right])
				expect(Math.abs(n)).toBeLessThanOrEqual(1);
		});
		// Both sides of every gutter lean the same way where they meet, so the gutter keeps its width.
		layout.panels.forEach((a, i) =>
			layout.panels.forEach((b, j) => {
				if (a.col + a.cols === b.col) {
					const lo = Math.max(a.row, b.row);
					const hi = Math.min(a.row + a.rows, b.row + b.rows);
					for (const y of hi > lo ? [lo, hi] : [])
						expect(at(a.row, a.row + a.rows, shapes[i].right.top, shapes[i].right.bottom, y)).toBeCloseTo(at(b.row, b.row + b.rows, shapes[j].left.top, shapes[j].left.bottom, y), 2);
				}
				if (a.row + a.rows === b.row) {
					const lo = Math.max(a.col, b.col);
					const hi = Math.min(a.col + a.cols, b.col + b.cols);
					for (const x of hi > lo ? [lo, hi] : [])
						expect(at(a.col, a.col + a.cols, shapes[i].bottom.left, shapes[i].bottom.right, x)).toBeCloseTo(at(b.col, b.col + b.cols, shapes[j].top.left, shapes[j].top.right, x), 2);
				}
			})
		);
		return shapes;
	}

	for (const capacity of [1, 2, 3])
		it(`keeps every gutter even and the page edges straight at capacity ${capacity}`, () => {
			for (let length = 1; length <= 5; length++) for (const sizes of sequences(length)) checkShapes(sizes, capacity);
			for (const length of [12, 25]) checkShapes(Array(length).fill('small'), capacity);
		});

	it('leans the inner gutters, so the panels are not all rectangles', () => {
		const shapes = shapePanels(layoutComic(Array(12).fill('small'), 3));
		expect(shapes.some((s) => s.right.top !== 0 || s.bottom.left !== 0)).toBe(true);
	});
});
