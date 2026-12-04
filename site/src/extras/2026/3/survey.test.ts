import { describe, expect, it } from 'vitest';
import type { StageStep } from '#lib/replay/stage/stage.js';
import { blockSweep, corners, countsAt, mapOf, survey, sweepFrame, sweepPose, type Frame } from './survey';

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

describe('survey, sweeps', () => {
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

	it('a pin step that clears the watched values (count: null) still opens its tree, and only a number is a count', () => {
		const steps = [
			s(2, 60, { startPoint: P(1, 0), count: null, size: null, tries: 0 }),
			s(2, 63, { sweep: [[2, 1]], order: [[1, 1], [2, 1]], count: null, tries: 3 }),
			s(2, 70, { startPoint: P(1, 0), count: 1, size: null })
		];
		const pinned = survey(steps, 0, 1);
		expect(pinned.pin).toEqual(P(1, 0));
		expect(pinned.done).toBe(false);
		expect(survey(steps, 1, 1).count).toBe(1);
		expect(survey(steps, 2, 1).done).toBe(true);
		expect([...countsAt(steps, 2)]).toEqual([['1,0', 1]]);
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

describe('sweeps show only what the code tries', () => {
	const tilt = (f: Frame) => Math.atan2(f.cross, f.main);
	const key = (f: Frame) => `${f.main},${f.cross}`;
	// v2 part 2 on a pin 1 from the right edge of a wide map: sizes 2 and 3, their fans clamped to rotations 1..1 and 2..2, then 2..2.
	const v2 = [[2, 1], [3, 2], [4, 2], [4, 3]].map((f) => sweepFrame(f, 2, 2)!);
	// v1 part 2 tries every tilt of a size, then the next size.
	const v1 = [[1, 1], [2, 1], [2, 2], [3, 1], [3, 2], [3, 3]].map((f) => sweepFrame(f, 1, 2)!);

	for (const [name, order] of [['v1', v1], ['v2', v2]] as const) {
		it(`${name}: the cord flashes only while it rests on a square that closed`, () => {
			const closed = new Set([key(order[1]), key(order.at(-1)!)]);
			let flashed = 0;
			for (let i = 0; i <= 2000; i++) {
				const at = sweepPose(null, order, closed, i / 2000);
				if (at.flash > 0) {
					flashed++;
					expect(at.poses).toHaveLength(1);
					expect(closed.has(key(at.poses[0].frame))).toBe(true);
					expect(at.poses[0].opacity).toBe(1);
				}
			}
			expect(flashed).toBeGreaterThan(0);
		});

		it(`${name}: between tries the frame only swings between two tilts of one size, dimmed, and else fades across`, () => {
			for (let i = 0; i <= 2000; i++) {
				const { poses } = sweepPose(null, order, new Set(), i / 2000);
				for (const { frame, opacity } of poses) {
					if (order.some((f) => Math.abs(f.main - frame.main) < 1e-6 && Math.abs(f.cross - frame.cross) < 1e-6)) continue;
					expect(opacity).toBeLessThan(1);
					const a = tilt(frame);
					// The first try grows out of the pin along its own tilt.
					const growing = (Math.hypot(frame.main, frame.cross) < 1e-9 || Math.abs(a - tilt(order[0])) < 1e-9) && Math.hypot(frame.main, frame.cross) <= Math.hypot(order[0].main, order[0].cross);
					// Else it swings between two neighbouring tries of one size, never further.
					const between = order.some((f, n) => {
						if (n === 0 || order[n - 1].main + order[n - 1].cross !== f.main + f.cross) return false;
						const [lo, hi] = [tilt(order[n - 1]), tilt(f)].sort((x, y) => x - y);
						return a >= lo - 1e-9 && a <= hi + 1e-9;
					});
					expect(growing || between).toBe(true);
				}
			}
		});
	}

	it('v2 on the developer’s map stays inside its clamped fan: no corner beyond what its loop pegs', () => {
		const w = 18;
		const h = 18;
		for (const pin of [P(0, 0), P(16, 3), P(17, 10), P(9, 16), P(3, 2)]) {
			for (let i = 0; i <= 400; i++) {
				const { frame, stops } = blockSweep(2, 2, pin, w, h, 4, i / 400);
				expect(stops).not.toBeNull();
				for (const c of corners(pin, frame)) {
					expect(c.x).toBeGreaterThanOrEqual(-1e-9);
					expect(c.x).toBeLessThanOrEqual(w + 1e-9);
				}
			}
		}
	});
});

describe('countsAt and mapOf', () => {
	it('collects each tree’s returned count in the part, as far as the run has come', () => {
		const steps = [s(1, 33, { startPoint: P(0, 0), count: 2 }), s(1, 33, { startPoint: P(4, 0), count: 0 }), s(2, 70, { startPoint: P(0, 0), count: 5 })];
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
