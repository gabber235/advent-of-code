import { describe, expect, it } from 'vitest';
import { indexAt, schedule } from './schedule';

type S = { line: number; data: { v: number; key?: boolean } };
const steps = (values: number[], key: number[] = []): S[] =>
	values.map((v, i) => ({ line: 1, data: { v, key: key.includes(i) } }));

describe('schedule', () => {
	it('gives every ordinary step the base time', () => {
		const s = schedule(steps([1, 2, 3]), { base: 400 });
		expect(s.durations).toEqual([400, 400, 400]);
		expect(s.starts).toEqual([0, 400, 800]);
		expect(s.total).toBe(1200);
	});

	it('lets an important step linger for its hold', () => {
		const s = schedule(steps([1, 2, 3], [1]), { base: 400, hold: (step) => (step.data.key ? 1500 : undefined) });
		expect(s.durations).toEqual([400, 1500, 400]);
	});

	it('speeds through a run of steps with no visible change, and slows again on a change', () => {
		const s = schedule(steps([1, 1, 1, 1, 1, 1, 2, 3]), {
			base: 400,
			min: 40,
			rush: 0.5,
			same: (a, b) => a.data.v === b.data.v
		});
		expect(s.durations).toEqual([400, 200, 100, 50, 40, 40, 400, 400]);
	});

	it('a held step inside a run of sameness still holds and starts the run again', () => {
		const s = schedule(steps([1, 1, 1, 1], [2]), {
			base: 400,
			rush: 0.5,
			same: (a, b) => a.data.v === b.data.v,
			hold: (step) => (step.data.key ? 1000 : undefined)
		});
		expect(s.durations).toEqual([400, 200, 1000, 200]);
	});

	it('fits a long run into its budget without touching holds or going below the floor', () => {
		const many = steps(Array.from({ length: 1000 }, (_, i) => i), [500]);
		const s = schedule(many, { base: 400, min: 20, budget: 30_000, hold: (step) => (step.data.key ? 2000 : undefined) });
		expect(s.durations[500]).toBe(2000);
		expect(s.total).toBeLessThanOrEqual(30_000 + 1e-6);
		expect(s.total).toBeGreaterThan(29_000);
		expect(Math.min(...s.durations)).toBeGreaterThanOrEqual(20);
	});

	it('never squeezes a step below the floor, even when the budget cannot be met', () => {
		const s = schedule(steps(Array.from({ length: 100 }, (_, i) => i)), { base: 400, min: 30, budget: 100 });
		expect(s.durations.every((d) => d === 30)).toBe(true);
	});

	it('plays a kind slowly the first times, speeds up as it repeats, and slows again for something new', () => {
		// A loop over lines 1 and 2, five times, then line 3 for the first time.
		const loop = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 3].map((line) => ({ line, data: { v: line } }));
		const s = schedule(loop, { base: 100, min: 10, kind: (step) => step.line, learn: 2, first: 2, fade: 0.5, fast: 0.2 });
		expect(s.durations).toEqual([200, 200, 100, 100, 50, 50, 25, 25, 20, 20, 200]);
	});

	it('speeds up gradually but slows down at once', () => {
		const loop = [1, 1, 1, 1, 2].map((line) => ({ line, data: { v: line } }));
		const s = schedule(loop, { base: 100, min: 1, kind: (step) => step.line, learn: 1, first: 1, fade: 0.25, fast: 0.01, ease: 0.5 });
		// Familiarity alone would give 100, 25, 6.25, 1.56; the ease keeps each at least half the last.
		expect(s.durations).toEqual([100, 50, 25, 12.5, 100]);
	});

	it('squeezes repeats into the budget before the first showings', () => {
		const loop = [1, 1, 1, 1, 1, 1, 2].map((line) => ({ line, data: { v: line } }));
		const s = schedule(loop, { base: 100, min: 1, kind: (step) => step.line, learn: 1, first: 1, fade: 1, fast: 1, budget: 400 });
		// Steps 1 to 5 repeat line 1; they give up time first, and the first showings keep theirs.
		expect(s.durations[0]).toBe(100);
		expect(s.durations[6]).toBe(100);
		expect(s.total).toBeCloseTo(400);
	});

	it('is empty for no steps', () => {
		expect(schedule([], {})).toEqual({ durations: [], starts: [], total: 0 });
	});
});

describe('indexAt', () => {
	const s = schedule(steps([1, 2, 3]), { base: 100 });

	it('finds the step showing at a time', () => {
		expect(indexAt(s, 0)).toBe(0);
		expect(indexAt(s, 99)).toBe(0);
		expect(indexAt(s, 100)).toBe(1);
		expect(indexAt(s, 250)).toBe(2);
	});

	it('clamps outside the run', () => {
		expect(indexAt(s, -5)).toBe(0);
		expect(indexAt(s, 10_000)).toBe(2);
	});
});
