import { describe, expect, it } from 'vitest';
import { digitsOf, gaugeAngle, plotPoints, rollDigits, tallyGroups, wheels } from './meter';

describe('counter wheels', () => {
	it('shows a whole number as whole digits, least significant last', () => {
		expect(wheels(1234, 4)).toEqual([1, 2, 3, 4]);
		expect(wheels(7, 3)).toEqual([0, 0, 7]);
	});

	it('turns a higher wheel only while the wheel below it carries, like an odometer', () => {
		const w = wheels(19.5, 3);
		expect(w[2]).toBeCloseTo(9.5);
		expect(w[1]).toBeCloseTo(1.5);
		expect(w[0]).toBeCloseTo(0);
		const v = wheels(18.5, 3);
		expect(v[1]).toBe(1);
		const big = wheels(999.25, 4);
		expect(big.map((x) => +x.toFixed(2))).toEqual([0.25, 9.25, 9.25, 9.25]);
	});

	it('counts the digits a number needs', () => {
		expect(digitsOf(0)).toBe(1);
		expect(digitsOf(9)).toBe(1);
		expect(digitsOf(10)).toBe(2);
		expect(digitsOf(-450)).toBe(3);
		expect(digitsOf(123456789012)).toBe(12);
	});
});

describe('rolling between values', () => {
	it('starts at the old digits and lands exactly on the new ones', () => {
		expect(rollDigits(41, 42, 0, 2)).toEqual([4, 1]);
		expect(rollDigits(41, 42, 1, 2)).toEqual([4, 2]);
		expect(rollDigits(1e9, 123456789, 1, 10).map((x) => x % 10)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
	});

	it('rolls a small step through every value between, carrying as it goes', () => {
		const mid = rollDigits(9, 11, 0.5, 2, (t) => t);
		expect(mid[0]).toBeCloseTo(1);
		expect(mid[1] % 10).toBeCloseTo(0);
	});

	it('rolls each wheel of a big jump forward to its digit instead of spinning through millions', () => {
		const ts = [0, 0.1, 0.3, 0.5, 0.8, 1];
		const frames = ts.map((t) => rollDigits(1000, 2_345_678, t, 7));
		for (let d = 0; d < 7; d++)
			for (let i = 1; i < frames.length; i++) expect(frames[i][d]).toBeGreaterThanOrEqual(frames[i - 1][d] - 1e-9);
		for (let d = 0; d < 7; d++) expect(frames[5][d] - frames[0][d]).toBeLessThan(10);
	});

	it('rolls wheels backward when the count goes down', () => {
		const down = rollDigits(52, 47, 0.2, 2, (t) => t);
		expect(down[0]).toBeCloseTo(5);
		expect(down[1]).toBeCloseTo(1);
		expect(rollDigits(5_000_000, 1000, 0.5, 7).every((w, i) => w <= [5, 0, 0, 0, 0, 0, 0][i] + 1e-9)).toBe(true);
	});
});

describe('plot, gauge, tally', () => {
	it('fits a series into a box, high values at the top', () => {
		expect(plotPoints([0, 5, 10], 100, 50)).toEqual([
			{ x: 0, y: 50 },
			{ x: 50, y: 25 },
			{ x: 100, y: 0 }
		]);
	});

	it('draws a flat series across the middle and a single value as a point', () => {
		expect(plotPoints([3, 3], 10, 20)).toEqual([
			{ x: 0, y: 10 },
			{ x: 10, y: 10 }
		]);
		expect(plotPoints([4], 10, 20)).toEqual([{ x: 0, y: 10 }]);
		expect(plotPoints([], 10, 20)).toEqual([]);
	});

	it('can hold a fixed range so a growing series does not rescale', () => {
		expect(plotPoints([5], 10, 20, { min: 0, max: 10 })[0].y).toBe(10);
	});

	it('swings a gauge needle through its sweep, pinned at the stops', () => {
		expect(gaugeAngle(0, 0, 100)).toBe(-120);
		expect(gaugeAngle(50, 0, 100)).toBe(0);
		expect(gaugeAngle(250, 0, 100)).toBe(120);
		expect(gaugeAngle(-5, 0, 100, 180)).toBe(-90);
	});

	it('groups tally marks in fives, the fifth struck through', () => {
		expect(tallyGroups(0)).toEqual([]);
		expect(tallyGroups(3)).toEqual([3]);
		expect(tallyGroups(12)).toEqual([5, 5, 2]);
	});
});
