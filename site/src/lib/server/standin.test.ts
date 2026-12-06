import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { solutionFiles, standinDay, standinDays, standinOn, standinYears } from './standin.js';

// A made up repository: 2026 day 1 has results; day 4 has extras and two versions of a solution; day 5
// a solution only; day 6 extras only; 2027 day 1 a solution in a year with no results at all.
const root = mkdtempSync(join(tmpdir(), 'standin-test-'));
const put = (path: string, text = '') => {
	mkdirSync(join(root, path, '..'), { recursive: true });
	writeFileSync(join(root, path), text);
};
put('results/2026/day01.json', JSON.stringify({ schema: 1, year: 2026, day: 1, run: { at: '2026-12-01T00:00:00Z', runtime: 'jvm' }, solutions: [] }));
put('2026/days/day01/Day01.kt', 'fun main() {}');
put('site/src/extras/2026/1/story.md', 'a story');
put('2026/days/day04/Day04.kt', 'fun one() {}');
put('2026/days/day04/v2/Day04.kt', 'fun two() {}');
put('2026/days/day04/example.txt', 'not a solution');
put('site/src/extras/2026/4/emblem.json', '{}');
put('2026/days/day05/Day05.kt', 'fun five() {}');
put('site/src/extras/2026/6/story.md', 'a story');
put('2027/days/day01/Day01.kt', 'fun next() {}');
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('stand-in days', () => {
	it('is on only in the extras preview build', () => {
		expect(standinOn({ EXTRAS_STANDIN: '1' })).toBe(true);
		expect(standinOn({})).toBe(false);
		expect(standinOn({ EXTRAS_STANDIN: '0' })).toBe(false);
	});

	it('finds every day with extras or a solution and no results', () => {
		expect(standinDays(root)).toEqual([
			{ year: '2027', day: '1' },
			{ year: '2026', day: '4' },
			{ year: '2026', day: '5' },
			{ year: '2026', day: '6' }
		]);
		expect(standinYears(root)).toEqual([2027]);
	});

	it('reads a day\'s solution versions from its folder', () => {
		expect(solutionFiles(root, 2026, 4)).toEqual([
			{ version: 1, language: 'kotlin', source: '2026/days/day04/Day04.kt' },
			{ version: 2, language: 'kotlin', source: '2026/days/day04/v2/Day04.kt' }
		]);
	});

	it('builds a page from the solution files, with no timings', () => {
		const day = standinDay(root, 2026, 4)!;
		expect(day.standin).toBe(true);
		expect(day.solutions).toHaveLength(1);
		expect(day.solutions[0].versions.map((v) => [v.version, v.code, v.parts.map((p) => p.status)])).toEqual([
			[1, 'fun one() {}', ['todo', 'todo']],
			[2, 'fun two() {}', ['todo', 'todo']]
		]);
	});

	it('stands in for extras without a solution, and never for a day with results or nothing', () => {
		expect(standinDay(root, 2026, 6)!.solutions[0].versions[0].code).toMatch(/No solution yet/);
		expect(standinDay(root, 2026, 1)).toBeNull();
		expect(standinDay(root, 2026, 7)).toBeNull();
		expect(standinDay(root, 2026, 13)).toBeNull();
	});
});
