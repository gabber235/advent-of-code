import { describe, expect, it } from 'vitest';
import { compact, focusAxis, linearAxis, logAxis, mergeSpans, shiftSpan, splitSpan } from './numberLine';

describe('axes', () => {
	it('maps a linear domain onto the screen and back', () => {
		const axis = linearAxis([0, 100], [0, 500]);
		expect(axis.at(50)).toBe(250);
		expect(axis.invert(100)).toBe(20);
		expect(axis.ticks(5)).toEqual([0, 20, 40, 60, 80, 100]);
	});

	it('spreads huge numbers on a log axis, with room for zero', () => {
		const axis = logAxis([0, 1e15], [0, 300]);
		expect(axis.at(0)).toBe(0);
		expect(axis.at(1e15)).toBeCloseTo(300);
		expect(axis.at(1e5)).toBeCloseTo(100, 0);
		expect(axis.at(1e10)).toBeCloseTo(200, 0);
		expect(axis.invert(axis.at(123456789)) / 123456789).toBeCloseTo(1, 6);
		expect(axis.ticks(4)).toEqual([0, 1e5, 1e10, 1e15]);
	});

	it('keeps log ticks on powers of ten and thins them to the count asked', () => {
		const ticks = logAxis([1, 1e12], [0, 100]).ticks(5);
		expect(ticks.length).toBeLessThanOrEqual(6);
		for (const t of ticks) expect(Math.log10(t) % 1).toBe(0);
	});

	it('keeps the focus linear and rolls both tails out on a log scale to the domain ends', () => {
		const axis = focusAxis([-1e17, 1e17], [0, 1000], [0, 1000]);
		expect(axis.kind).toBe('focus');
		expect(axis.at(0)).toBeCloseTo(100);
		expect(axis.at(500)).toBeCloseTo(500);
		expect(axis.at(1000)).toBeCloseTo(900);
		expect(axis.at(-1e17)).toBeCloseTo(0);
		expect(axis.at(1e17)).toBeCloseTo(1000);
		expect(axis.at(-5e17)).toBeCloseTo(0);
		// Negatives get their own tail instead of being clamped to zero.
		expect(axis.at(-1e8)).toBeGreaterThan(0);
		expect(axis.at(-1e8)).toBeLessThan(axis.at(-10));
		for (const v of [-3e16, -12345, -1, 0, 250, 999, 5000, 7e15]) expect(axis.invert(axis.at(v)) / (v || 1)).toBeCloseTo(v === 0 ? 0 : 1, 4);
		expect(axis.ticks(5)).toEqual([-1e17, 0, 200, 400, 600, 800, 1000, 1e17]);
	});

	it('is monotonic through both seams, and a tiny focus makes it a symmetric log axis', () => {
		const axis = focusAxis([-1e17, 1e17], [-1, 1], [0, 400], { share: 0.495 });
		const values = [-1e17, -1e10, -1e3, -2, -1, 0, 1, 2, 1e3, 1e10, 1e17];
		const at = values.map((v) => axis.at(v));
		for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
		expect(axis.at(0)).toBeCloseTo(200);
		expect(axis.at(1e10) - 200).toBeCloseTo(200 - axis.at(-1e10));
	});

	it('writes huge numbers short', () => {
		expect(compact(0)).toBe('0');
		expect(compact(999)).toBe('999');
		expect(compact(1234)).toBe('1.2k');
		expect(compact(123456789012345)).toBe('123T');
		expect(compact(-4_500_000)).toBe('-4.5M');
		expect(compact(2.5e18)).toBe('2.5E');
	});
});

describe('spans', () => {
	it('splits a span at a point inside it, and leaves it whole otherwise', () => {
		expect(splitSpan({ from: 10, to: 20, key: 'a' }, 14)).toEqual([
			{ from: 10, to: 14, key: 'a.0' },
			{ from: 14, to: 20, key: 'a.1' }
		]);
		expect(splitSpan({ from: 10, to: 20 }, 10)).toEqual([{ from: 10, to: 20 }]);
		expect(splitSpan({ from: 10, to: 20 }, 25)).toEqual([{ from: 10, to: 20 }]);
	});

	it('merges spans that overlap or touch, in order, keeping the first key', () => {
		expect(
			mergeSpans([
				{ from: 16, to: 20, key: 'c' },
				{ from: 3, to: 5, key: 'a' },
				{ from: 10, to: 14, key: 'b' },
				{ from: 12, to: 16, key: 'd' }
			])
		).toEqual([
			{ from: 3, to: 5, key: 'a' },
			{ from: 10, to: 20, key: 'b' }
		]);
	});

	it('shifts a span along the line, beyond the safe range of numbers too', () => {
		expect(shiftSpan({ from: 5, to: 8, key: 'x' }, -5)).toEqual({ from: 0, to: 3, key: 'x' });
		expect(shiftSpan({ from: 4e15, to: 5e15 }, 1e15)).toEqual({ from: 5e15, to: 6e15 });
	});
});
