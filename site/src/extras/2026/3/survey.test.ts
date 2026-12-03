import { describe, expect, it } from 'vitest';
import type { StageStep } from '#lib/replay/stage/stage.js';
import { corners, countsAt, mapOf, survey, sweepFrame } from './survey';

const s = (part: number, line: number, data: Record<string, unknown> = {}): StageStep => ({ part, line, data });
const P = (x: number, y: number) => ({ x, y });

describe('survey, v1 part 1 statement by statement', () => {
	// Tree (0,0) on a 2 by 2 map: size 1 lays out four pegs, then drives them; the second misses.
	const steps = [
		s(1, 31, { startPoint: P(0, 0), tries: 0 }),
		s(1, 32, { maxSize: 2 }),
		s(1, 33, { it: 1, tries: 1 }),
		s(1, 22, { size: 1, places: [] }),
		s(1, 23, { places: [P(0, 0)] }),
		s(1, 24, { places: [P(0, 0), P(1, 0)] }),
		s(1, 25, { places: [P(0, 0), P(1, 0), P(0, 1)] }),
		s(1, 26, { places: [P(0, 0), P(1, 0), P(0, 1), P(1, 1)] }),
		s(1, 28, { it: P(0, 0), 'isTree(it)': true, driven: 0, hit: false }),
		s(1, 28, { it: P(1, 0), 'isTree(it)': false, driven: 1, hit: false })
	];

	it('pins the tree, bounds it and grows the frame to the size', () => {
		const at = survey(steps, 2, 1);
		expect(at.pin).toEqual(P(0, 0));
		expect(at.bound).toBe(2);
		expect(at.frame).toEqual({ main: 1, cross: 0 });
		expect(at.tries).toBe(1);
	});

	it('lays out hollow pegs, then drives them in order and pulls the rest after a miss', () => {
		expect(survey(steps, 7, 1).pegs.map((p) => p.state)).toEqual(['hollow', 'hollow', 'hollow', 'hollow']);
		const after = survey(steps, 9, 1);
		expect(after.pegs.map((p) => p.state)).toEqual(['held', 'dropped', 'pulled', 'pulled']);
		expect(after.driving).toEqual(P(1, 0));
		expect(after.hit).toBe(false);
	});

	it('is empty before the part’s first tree and for a step past the run', () => {
		expect(survey([s(1, 37, { ch: '#' })], 0, 1).pin).toBeNull();
		expect(survey(steps, 99, 1).pin).toBeNull();
	});
});

describe('survey, sweeps and trees counted in one step', () => {
	it('a sweep closes its squares in the code’s order and ends the frame on the last square tried', () => {
		const steps = [s(2, 60, { startPoint: P(1, 0), tries: 0 }), s(2, 63, { sweep: [[2, 1]], order: [[1, 1], [2, 1], [2, 2]], tries: 4 }), s(2, 70, { startPoint: P(1, 0), count: 1 })];
		const at = survey(steps, 1, 1);
		expect(at.order).toEqual([
			{ main: 1, cross: 0 },
			{ main: 1, cross: 1 },
			{ main: 2, cross: 0 }
		]);
		expect(at.closed).toEqual([{ main: 1, cross: 1 }]);
		expect(at.count).toBe(1);
		expect(at.frame).toEqual({ main: 2, cross: 0 });
		const done = survey(steps, 2, 1);
		expect(done.done).toBe(true);
		expect(done.count).toBe(1);
	});

	it('a sweep of the rest of a tree adds to the squares it already closed', () => {
		const steps = [
			s(1, 28, { startPoint: P(0, 0), tries: 0 }),
			s(1, 30, { it: 1, tries: 1 }),
			s(1, 23, { size: 1, peg: P(1, 0), isTree: true, driven: 0, hit: false }),
			s(1, 24, { size: 1, peg: P(0, 1), isTree: true, driven: 1, hit: false }),
			s(1, 25, { size: 1, peg: P(1, 1), isTree: true, driven: 2, hit: true }),
			s(1, 30, { sweep: [3], order: [2, 3], tries: 3 })
		];
		expect(survey(steps, 4, 2).count).toBe(1);
		const at = survey(steps, 5, 2);
		expect(at.closed).toEqual([
			{ main: 1, cross: 0 },
			{ main: 3, cross: 0 }
		]);
		expect(at.count).toBe(2);
	});

	it('a tree counted in one step opens and closes on that step', () => {
		const steps = [s(2, 62, { startPoint: P(2, 1), count: 2, sweep: [[1, 0], [2, 1]], batch: true, tries: 9 })];
		const at = survey(steps, 0, 2);
		expect(at.batch).toBe(true);
		expect(at.done).toBe(true);
		expect(at.pin).toEqual(P(2, 1));
		expect(at.closed).toEqual([
			{ main: 1, cross: 0 },
			{ main: 1, cross: 1 }
		]);
	});

	it('on the developer’s input a sweep knows only how many squares closed', () => {
		const steps = [s(1, 31, { startPoint: P(3, 0) }), s(1, 33, { sweep: 4, tries: 12 })];
		const at = survey(steps, 1, 1);
		expect(at.sweep).toBe(4);
		expect(at.order).toBeNull();
		expect(at.count).toBe(4);
		expect(at.frame).toBeNull();
	});
});

describe('frames and corners', () => {
	it('reads a sweep entry per version and part', () => {
		expect(sweepFrame(3, 1, 1)).toEqual({ main: 3, cross: 0 });
		expect(sweepFrame([4, 1], 1, 2)).toEqual({ main: 1, cross: 3 });
		expect(sweepFrame([4, 1], 2, 2)).toEqual({ main: 3, cross: 1 });
		expect(sweepFrame('x', 1, 1)).toBeNull();
	});

	it('gives v2’s three checked corners for a tilted frame', () => {
		const [, a, b, c] = corners(P(5, 0), { main: 3 - 1, cross: 1 });
		expect([a, b, c]).toEqual([P(7, 1), P(6, 3), P(4, 2)]);
	});
});

describe('countsAt and mapOf', () => {
	it('collects each tree’s returned count in the part, as far as the run has come', () => {
		const steps = [s(1, 33, { startPoint: P(0, 0), count: 2 }), s(1, 33, { startPoint: P(4, 0), count: 0, batch: true }), s(2, 70, { startPoint: P(0, 0), count: 5 })];
		expect([...countsAt(steps, 1)]).toEqual([
			['0,0', 2],
			['4,0', 0]
		]);
		expect([...countsAt(steps, 2)]).toEqual([['0,0', 5]]);
		expect(countsAt(steps, 0).has('4,0')).toBe(false);
	});

	it('reads an example’s rows or the developer’s block tones', () => {
		expect(mapOf({ w: 2, h: 1, rows: ['#.'], n: 1 })).toEqual({ w: 2, h: 1, rows: ['#.'], n: 1, block: undefined, blocks: undefined, parsedRows: undefined });
		expect(mapOf({ w: 141, h: 141, block: 8, blocks: [[0, 3]], rows: 20 })).toMatchObject({ block: 8, blocks: [[0, 3]], parsedRows: 20, rows: undefined });
		expect(mapOf(null)).toBeNull();
		expect(mapOf({ w: 'x' })).toBeNull();
	});
});
