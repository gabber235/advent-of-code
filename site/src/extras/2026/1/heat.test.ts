import { describe, expect, it } from 'vitest';
import mine from './trace-mine.json';
import type { Trace } from '#lib/replay/index.js';
import { finalCounts, HEAT, heatScale, SEALED } from './heat';
import { stepsOf } from './pace';
import { pickLight } from './tone';

describe('heatScale', () => {
	it('always shows the highest count hottest and the lowest coolest', () => {
		const heat = heatScale([3, 4, 4, 5, 5, 5, 6, 7]);
		expect(heat(7)).toBe(4);
		expect(heat(3)).toBe(0);
		expect(heat(1)).toBe(0);
		expect(heat(0)).toBeNull();
		expect(heat(null)).toBeNull();
	});

	it('goes by rank, never by value: any order-keeping change of the counts gives the same colours', () => {
		const counts = [3, 4, 4, 5, 5, 5, 6, 7, 7, 4];
		const stretched = counts.map((c) => c * c * 10 + 3);
		const a = heatScale(counts);
		const b = heatScale(stretched);
		counts.forEach((c, k) => expect(a(c)).toBe(b(stretched[k])));
	});

	it('never rises when a count falls', () => {
		const heat = heatScale([2, 3, 3, 4, 5, 5, 6, 9]);
		for (let v = 1; v < 12; v++) expect(heat(v + 1)!).toBeGreaterThanOrEqual(heat(v)!);
	});

	it('keeps its colours apart from the codes, the picks and the sealed colour', () => {
		expect(HEAT).toHaveLength(5);
		expect(HEAT).not.toContain(SEALED);
		expect(HEAT).not.toContain(pickLight(2));
		expect(HEAT).not.toContain('var(--cool-c)');
		expect(new Set(HEAT).size).toBe(5);
	});
});

describe('on the developer input', () => {
	it.each([1, 2, 3])('v%i: finds the map it ends with and colours it in at most five buckets', (version) => {
		const final = finalCounts(stepsOf(mine as Trace<unknown>, version));
		expect(final.length).toBeGreaterThan(10);
		const heat = heatScale(final);
		const used = new Set(final.map((c) => heat(c)));
		expect(used.size).toBeLessThanOrEqual(5);
		expect(used.has(4)).toBe(true);
		expect(used.has(0)).toBe(true);
	});
});
