import { describe, expect, it } from 'vitest';
import { firstRounds, roundKeys, roundMarks } from './rounds';
import type { Round } from './schedule';

const at = (lines: number[], part = 1) => lines.map((line) => ({ part, line }));

describe('roundMarks', () => {
	it('opens a round on each opening step and goes on over the steps inside it', () => {
		const keys = roundKeys(at([1, 5, 6, 5, 6, 9]), { opens: (s) => s.line === 5 && 'loop', inside: (s) => s.line === 6 });
		expect(keys[0]).toBeUndefined();
		expect(keys[1]).toBe(keys[2]);
		expect(keys[3]).toBe(keys[4]);
		expect(keys[3]).not.toBe(keys[1]);
		expect(keys[5]).toBeUndefined();
	});

	it('keeps each round its opener’s group', () => {
		const marks = roundMarks(at([2, 3, 4, 3]), { opens: (s) => (s.line === 2 ? 0 : s.line === 4 ? 1 : null) });
		expect(marks.map((m) => m?.group)).toEqual([0, 0, 1, 1]);
	});

	it('leaves skipped steps out and goes on after them', () => {
		const keys = roundKeys(at([5, 6, 7, 6]), { opens: (s) => s.line === 5 && 't', skip: (s) => s.line === 7 });
		expect(keys[2]).toBeUndefined();
		expect(keys[3]).toBe(keys[0]);
	});

	it('ends a round at a break and at a new part', () => {
		const steps = [...at([5, 6, 6]), ...at([6], 2)];
		const keys = roundKeys(steps, { opens: (s) => s.line === 5 && 't', breaks: (_, i) => i === 2 });
		expect(keys).toEqual([keys[0], keys[0], undefined, undefined]);
	});
});

describe('firstRounds', () => {
	const round = (repeat: string, kinds: string[] = []): Round => ({ key: 0, repeat, from: 0, to: 1, kinds: new Map(kinds.map((k) => [k, 1])) });

	it('gives the first round of each repeat', () => {
		expect(firstRounds([round('a'), round('a'), round('b'), round('b')])).toEqual([0, 2]);
	});

	it('takes the first round `first` accepts, and every round `also` picks', () => {
		const rounds = [round('a', ['sweep']), round('a'), round('a'), round('a', ['bar'])];
		expect(firstRounds(rounds, { first: (r) => !r.kinds.has('sweep'), also: (r) => r.kinds.has('bar') })).toEqual([1, 3]);
	});
});
