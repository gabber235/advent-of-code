import { describe, expect, it } from 'vitest';
import { toneRuns } from './ascii';
import { fitCells, pixelLine } from './canvas';

describe('pixelLine', () => {
	it('steps one cell per column on a shallow line, ends included', () => {
		const cells = pixelLine(0, 0, 4, 2);
		expect(cells.map((c) => c.x)).toEqual([0, 1, 2, 3, 4]);
		expect(cells[0]).toEqual({ x: 0, y: 0 });
		expect(cells.at(-1)).toEqual({ x: 4, y: 2 });
		// Each step moves at most one row.
		for (let i = 1; i < cells.length; i++) expect(cells[i].y - cells[i - 1].y).toBeGreaterThanOrEqual(0);
		for (let i = 1; i < cells.length; i++) expect(cells[i].y - cells[i - 1].y).toBeLessThanOrEqual(1);
	});

	it('covers the same cells from either end', () => {
		const key = (cells: { x: number; y: number }[]) => cells.map((c) => `${c.x},${c.y}`).sort();
		expect(key(pixelLine(7, -3, -2, 5))).toEqual(key(pixelLine(-2, 5, 7, -3)));
	});

	it('is one cell for a point and rounds its ends to whole cells', () => {
		expect(pixelLine(2.2, 3.4, 1.8, 2.6)).toEqual([{ x: 2, y: 3 }]);
	});
});

describe('toneRuns', () => {
	it('groups neighbouring characters of the same tone', () => {
		const tone = (x: number) => (x < 2 ? 'cool' : x === 2 ? undefined : 'warm');
		expect(toneRuns('##.@@', 0, tone)).toEqual([
			{ text: '##', tone: 'cool' },
			{ text: '.', tone: undefined },
			{ text: '@@', tone: 'warm' }
		]);
	});

	it('is one run without tones', () => {
		expect(toneRuns('abc', 0)).toEqual([{ text: 'abc', tone: undefined }]);
	});

	it('passes the row and character to the tone', () => {
		const seen: string[] = [];
		toneRuns('ab', 4, (x, y, ch) => (seen.push(`${x},${y},${ch}`), undefined));
		expect(seen).toEqual(['0,4,a', '1,4,b']);
	});
});

describe('fitCells', () => {
	it('picks the largest whole cell size that fits', () => {
		expect(fitCells(400, 300, 10, 10)).toEqual({ cell: 30, width: 300, height: 300 });
		expect(fitCells(100, 300, 30, 10)).toEqual({ cell: 3, width: 90, height: 30 });
	});

	it('respects a maximum cell size', () => {
		expect(fitCells(1000, 1000, 2, 2, { max: 24 }).cell).toBe(24);
	});

	it('never goes below one pixel', () => {
		expect(fitCells(50, 50, 1000, 1000).cell).toBe(1);
	});
});
