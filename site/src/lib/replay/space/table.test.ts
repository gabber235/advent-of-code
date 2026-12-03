import { describe, expect, it } from 'vitest';
import { arrow, fillOrder, sources } from './table';

const size = { rows: 4, cols: 5 };
const lcs = [
	[-1, 0],
	[0, -1],
	[-1, -1]
] as const;

describe('table', () => {
	it('lists the sources of a cell that fall inside the table', () => {
		expect(sources({ row: 0, col: 0 }, lcs, size)).toEqual([]);
		expect(sources({ row: 0, col: 3 }, lcs, size)).toEqual([{ row: 0, col: 2 }]);
		expect(sources({ row: 2, col: 2 }, lcs, size)).toEqual([
			{ row: 1, col: 2 },
			{ row: 2, col: 1 },
			{ row: 1, col: 1 }
		]);
	});

	it('fills every cell once, each after all its sources, row by row or by anti-diagonals', () => {
		for (const order of ['rows', 'diagonals'] as const) {
			const cells = fillOrder(size, order);
			expect(cells).toHaveLength(20);
			const when = new Map(cells.map((c, i) => [`${c.row},${c.col}`, i]));
			expect(when.size).toBe(20);
			for (const c of cells)
				for (const s of sources(c, lcs, size)) expect(when.get(`${s.row},${s.col}`)!).toBeLessThan(when.get(`${c.row},${c.col}`)!);
		}
		expect(fillOrder({ rows: 2, cols: 2 }, 'diagonals')).toEqual([
			{ row: 0, col: 0 },
			{ row: 0, col: 1 },
			{ row: 1, col: 0 },
			{ row: 1, col: 1 }
		]);
	});

	it('draws an arrow from the edge of the source to the edge of the cell, never over either centre', () => {
		const a = arrow({ row: 0, col: 0 }, { row: 0, col: 1 }, 10);
		expect(a).toEqual({ x1: 8, y1: 5, x2: 12, y2: 5 });
		const d = arrow({ row: 0, col: 0 }, { row: 1, col: 1 }, 10);
		expect(d.x1).toBeGreaterThan(5);
		expect(d.x2).toBeLessThan(15);
		expect(d.x2 - d.x1).toBeCloseTo(d.y2 - d.y1);
	});
});
