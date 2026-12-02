import { describe, expect, it } from 'vitest';
import { bucketOf, hashKey, slot } from './buckets';

describe('buckets', () => {
	it('hashes keys the same way every time, into range', () => {
		expect(hashKey('rn=1')).toBe(hashKey('rn=1'));
		expect(hashKey(42)).toBe(hashKey('42'));
		for (const key of ['a', 'qp', 'cm', 'pc', 'ot', 'ab', 7, 1234567]) {
			const b = bucketOf(key, 16);
			expect(b).toBeGreaterThanOrEqual(0);
			expect(b).toBeLessThan(16);
			expect(Number.isInteger(b)).toBe(true);
		}
	});

	it('spreads many keys over all buckets', () => {
		const counts = new Array(8).fill(0);
		for (let i = 0; i < 800; i++) counts[bucketOf(`key${i}`, 8)]++;
		for (const c of counts) expect(c).toBeGreaterThan(60);
	});

	it('stacks items in a box from the bottom, row by row', () => {
		expect(slot(0, 3)).toEqual({ col: 0, row: 0 });
		expect(slot(2, 3)).toEqual({ col: 2, row: 0 });
		expect(slot(4, 3)).toEqual({ col: 1, row: 1 });
	});
});
