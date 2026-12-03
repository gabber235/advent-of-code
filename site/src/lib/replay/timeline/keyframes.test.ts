import { describe, expect, it } from 'vitest';
import { keyframes } from './keyframes';

const steps = Array.from({ length: 300 }, (_, i) => ({ line: i % 7, data: { add: (i * 37) % 11 } }));
type State = { sum: number; seen: number[] };
const fold = (s: State, step: (typeof steps)[number]): State => ({ sum: s.sum + step.data.add, seen: [...s.seen, step.data.add] });
const empty = (): State => ({ sum: 0, seen: [] });
const full = (index: number) => steps.slice(0, index + 1).reduce(fold, { sum: 0, seen: [] });

describe('keyframes', () => {
	for (const every of [1, 7, 64, 1000]) {
		it(`gives the same state as a full fold when seeking anywhere (every ${every})`, () => {
			const frames = keyframes(steps, empty(), fold, { every });
			const order = [299, 0, 150, 151, 149, 3, 298, 64, 63, 200, 12, 12];
			for (const i of order) expect(frames.at(i)).toEqual(full(i));
		});
	}

	it('folds at most `every` steps for a seek', () => {
		let calls = 0;
		const frames = keyframes(steps, empty(), (s, step) => (calls++, fold(s, step)), { every: 16 });
		calls = 0;
		frames.at(250);
		expect(calls).toBeLessThanOrEqual(16);
	});

	it('takes one fold to move forward by one step while playing', () => {
		let calls = 0;
		const frames = keyframes(steps, empty(), (s, step) => (calls++, fold(s, step)), { every: 64 });
		frames.at(100);
		calls = 0;
		frames.at(101);
		expect(calls).toBe(1);
	});

	it('works with a fold that mutates, given a clone', () => {
		const mutate = (s: State, step: (typeof steps)[number]) => {
			s.sum += step.data.add;
			s.seen.push(step.data.add);
			return s;
		};
		const clone = (s: State) => ({ sum: s.sum, seen: [...s.seen] });
		const frames = keyframes(steps, empty(), mutate, { every: 10, clone });
		for (const i of [120, 5, 299, 5, 121]) expect(frames.at(i)).toEqual(full(i));
	});

	it('clamps the index and gives the initial state before any step', () => {
		const frames = keyframes(steps, empty(), fold, { every: 10 });
		expect(frames.at(-1)).toEqual({ sum: 0, seen: [] });
		expect(frames.at(10_000)).toEqual(full(299));
		expect(frames.count).toBe(300);
	});
});
