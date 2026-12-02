import { describe, expect, it } from 'vitest';
import { toneRuns } from './ascii';
import { fitCells } from './canvas';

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
