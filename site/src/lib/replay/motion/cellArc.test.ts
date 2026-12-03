import { describe, expect, it } from 'vitest';
import { ARC_COLUMN_SHARE, cellArc, type CellMask } from './cellArc';
import type { Point } from './motion';

function check(cells: readonly Point[], from: Point, to: Point) {
	expect(cells[0]).toEqual(from);
	expect(cells.at(-1)).toEqual(to);
	let moved = 0;
	for (let i = 1; i < cells.length; i++) {
		const dx = Math.abs(cells[i].x - cells[i - 1].x);
		const dy = Math.abs(cells[i].y - cells[i - 1].y);
		expect(dx).toBeLessThanOrEqual(1);
		expect(dy).toBeLessThanOrEqual(1);
		expect(dx + dy).toBeGreaterThan(0);
		if (dx) moved++;
	}
	expect(moved / (cells.length - 1)).toBeGreaterThanOrEqual(ARC_COLUMN_SHARE);
}

describe('cellArc', () => {
	const from = { x: 2, y: 8 };
	const to = { x: 20, y: 9 };

	it('steps one cell per axis at most, changes column on two thirds of the frames, and ends on both rests', () => {
		const a = cellArc(from, to);
		check(a.cells, from, to);
		expect(a.peak).toBe(5);
		expect(Math.min(...a.cells.map((c) => c.y))).toBe(5);
	});

	it('rises, peaks once and falls: never back up after it starts down', () => {
		const ys = cellArc(from, to, { peak: 2 }).cells.map((c) => c.y);
		const top = ys.indexOf(Math.min(...ys));
		for (let i = 1; i <= top; i++) expect(ys[i]).toBeLessThanOrEqual(ys[i - 1]);
		for (let i = top + 1; i < ys.length; i++) expect(ys[i]).toBeGreaterThanOrEqual(ys[i - 1]);
	});

	it('flies right to left too', () => {
		check(cellArc(to, from).cells, to, from);
	});

	it('raises the peak until the flyer clears the mask over its whole footprint', () => {
		// A fence from column 9 to 13, up to row 3.
		const fence: CellMask = (x, y) => x >= 9 && x <= 13 && y >= 3;
		const a = cellArc(from, to, { mask: fence, width: 2 });
		check(a.cells, from, to);
		expect(a.peak).toBeLessThan(5);
		for (const c of a.cells.slice(1, -1)) {
			expect(fence(c.x, c.y)).toBe(false);
			expect(fence(c.x + 1, c.y)).toBe(false);
		}
		expect(cellArc(from, to, { mask: fence, width: 2, peak: 0 }).peak).toBe(0);
	});

	it('gives the cell for a time, with evenly spaced frames', () => {
		const a = cellArc(from, to);
		expect(a.at(0)).toEqual(from);
		expect(a.at(1)).toEqual(to);
		expect(a.at(0.3, true)).toEqual(to);
		expect(a.at(0.5)).toEqual(a.cells[Math.round(0.5 * (a.cells.length - 1))]);
	});

	it('refuses a hop: too steep for the column rule, or nowhere clear', () => {
		expect(() => cellArc({ x: 0, y: 9 }, { x: 2, y: 9 })).toThrow(/column/);
		expect(() => cellArc({ x: 0, y: 9 }, { x: 0, y: 2 })).toThrow(/different columns/);
		expect(() => cellArc(from, to, { mask: () => true })).toThrow(/no clear path/);
	});
});
