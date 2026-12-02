import { describe, expect, it } from 'vitest';
import { follow, moves } from './tape';

describe('tape follow', () => {
	const view = { width: 10, length: 100, margin: 2 };

	it('keeps still while the cursor is inside the margins', () => {
		expect(follow(20, 25, view)).toBe(20);
	});

	it('scrolls just enough to keep the cursor a margin from either edge', () => {
		expect(follow(20, 28, view)).toBe(21);
		expect(follow(20, 21, view)).toBe(19);
	});

	it('never scrolls past either end of the tape', () => {
		expect(follow(0, 0, view)).toBe(0);
		expect(follow(90, 99, view)).toBe(90);
		expect(follow(0, 5, { width: 10, length: 6, margin: 2 })).toBe(0);
	});

	it('follows a window, showing all of it when it fits and its start when it does not', () => {
		expect(follow(0, { from: 12, to: 16 }, view)).toBe(8);
		expect(follow(30, { from: 25, to: 28 }, view)).toBe(23);
		expect(follow(0, { from: 40, to: 60 }, view)).toBe(40);
	});
});

describe('tape moves', () => {
	it('pairs cells by key so compaction can fly each block to its new place', () => {
		const before = ['a', null, null, 'b', 'c', null, 'd'];
		const after = ['a', 'd', 'c', 'b', null, null, null];
		expect(moves(before, after)).toEqual({
			moved: [
				{ key: 'd', from: 6, to: 1 },
				{ key: 'c', from: 4, to: 2 }
			],
			entered: [],
			left: []
		});
	});

	it('reports cells that appear and disappear', () => {
		expect(moves([1, 2], [2, 3])).toEqual({ moved: [{ key: 2, from: 1, to: 0 }], entered: [{ key: 3, at: 1 }], left: [{ key: 1, at: 0 }] });
	});
});
