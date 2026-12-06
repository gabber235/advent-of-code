import { describe, expect, it } from 'vitest';
import { changed, listingStart } from './machine';

describe('machine', () => {
	it('names the registers a step changed, new ones included', () => {
		expect(changed({ a: 1, b: 2 }, { a: 1, b: 3, c: 0 })).toEqual(['b', 'c']);
		expect(changed(undefined, { a: 1 })).toEqual([]);
	});

	it('scrolls the listing to keep the program counter in view, centred once it leaves the middle, as a tape follows its cursor', () => {
		expect(listingStart(0, 3, { lines: 8, length: 40 })).toBe(0);
		expect(listingStart(0, 12, { lines: 8, length: 40 })).toBe(8);
		expect(listingStart(7, 39, { lines: 8, length: 40 })).toBe(32);
	});
});
