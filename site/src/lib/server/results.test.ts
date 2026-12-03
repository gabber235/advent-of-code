import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { formatDuration, loadDay, loadYear, years } from './results';

const root = fileURLToPath(new URL('./fixtures', import.meta.url));

describe('years', () => {
	it('lists every year that has results, newest first', () => {
		expect(years(root)).toEqual([2026, 2023]);
	});
});

describe('loadYear', () => {
	it('has a slot for every puzzle day of the year', () => {
		expect(loadYear(root, 2026).days.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
		expect(loadYear(root, 2023).days).toHaveLength(25);
	});

	it('counts a star for each part some version solved, slow parts included', () => {
		const days = loadYear(root, 2026).days;
		expect(days[0].stars).toBe(2);
		expect(days[1].stars).toBe(0);
		expect(days[2].stars).toBe(1);
		expect(loadYear(root, 2023).days[4].stars).toBe(1);
	});

	it('totals the newest version, only when both parts were timed', () => {
		const days = loadYear(root, 2026).days;
		expect(days[0].totalNs).toBeNull();
		expect(days[1].totalNs).toBeNull();
		expect(days[2].totalNs).toBeNull();
	});

	it('names the languages each day was solved in', () => {
		expect(loadYear(root, 2026).days[0].languages).toEqual(['kotlin']);
		expect(loadYear(root, 2026).days[1].languages).toEqual([]);
	});
});

describe('loadDay', () => {
	it('attaches each version its source code, oldest first', () => {
		const day = loadDay(root, 2026, 1);
		const versions = day!.solutions[0].versions;
		expect(versions.map((v) => v.version)).toEqual([1, 2]);
		expect(versions[0].code).toContain('"v1"');
		expect(versions[1].code).toContain('"v2"');
	});

	it('gives each part how much faster the newest version is than the first', () => {
		const solution = loadDay(root, 2026, 1)!.solutions[0];
		expect(solution.speedup[1]).toBeCloseTo(4);
		expect(solution.speedup[2]).toBeNull();
	});

	it('is null for a day without results', () => {
		expect(loadDay(root, 2026, 2)).toBeNull();
	});

	it('leaves the code empty when the source file is missing', () => {
		expect(loadDay(root, 2026, 3)!.solutions[0].versions[0].code).toBe('');
	});
});

describe('formatDuration', () => {
	it('picks a unit with three significant digits', () => {
		expect(formatDuration(950)).toBe('950 ns');
		expect(formatDuration(48_100)).toBe('48.1 µs');
		expect(formatDuration(1_234_000)).toBe('1.23 ms');
		expect(formatDuration(2_500_000_000)).toBe('2.50 s');
	});

	it('moves up a unit when rounding reaches a thousand', () => {
		expect(formatDuration(999_999)).toBe('1.00 ms');
		expect(formatDuration(999.7)).toBe('1.00 µs');
	});
});
