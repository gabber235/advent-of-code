import { describe, expect, it } from 'vitest';
import { sweepOverlaps, type Box } from '../motion/hoist';
import { CARRY_LIFT, carryPlan, carryPose, follow, landing, moves } from './tape';

describe('tape follow', () => {
	const view = { width: 10, length: 100, margin: 2 };

	it('keeps still while the cursor is inside the middle 60%', () => {
		// A view of 10 keeps 2 cells clear on each side: cells 22 to 27 of a view from 20.
		expect(follow(20, 25, view)).toBe(20);
		expect(follow(20, 22, view)).toBe(20);
		expect(follow(20, 27, view)).toBe(20);
	});

	it('centres the cursor once it leaves the middle 60%, not just back inside', () => {
		expect(follow(20, 28, view)).toBe(23);
		expect(follow(20, 21, view)).toBe(16);
		const wide = { width: 40, length: 200, margin: 2 };
		// The outer fifth (8 cells) of a view of 40 counts as outside, though past the margin.
		expect(follow(0, 33, wide)).toBe(13);
		expect(follow(0, 31, wide)).toBe(0);
	});

	it('never scrolls past either end of the tape', () => {
		expect(follow(0, 0, view)).toBe(0);
		expect(follow(90, 99, view)).toBe(90);
		expect(follow(0, 5, { width: 10, length: 6, margin: 2 })).toBe(0);
	});

	it('follows a window, centring it when it leaves the middle and showing its start when it does not fit', () => {
		expect(follow(0, { from: 12, to: 16 }, view)).toBe(9);
		expect(follow(22, { from: 25, to: 28 }, view)).toBe(22);
		expect(follow(30, { from: 25, to: 28 }, view)).toBe(21);
		expect(follow(0, { from: 40, to: 60 }, view)).toBe(40);
	});
});

describe('tape landing', () => {
	it('spans the cells that moved or entered, by key', () => {
		expect(landing(['a', null, 'b', 'c'], ['a', 'c', 'b', null], (v) => v)).toEqual({ from: 1, to: 2 });
		expect(landing(['a', null, null], ['a', 'x', 'y'], (v) => v)).toEqual({ from: 1, to: 3 });
	});

	it('spans changed filled cells without a key, and is null when nothing lands', () => {
		expect(landing([1, 2, 3], [1, 5, null])).toEqual({ from: 1, to: 2 });
		expect(landing([1, 2], [1, 2])).toBeNull();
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

describe('tape carry', () => {
	/** Every move of rewriting `before` as `after` (keys are the letters), checked at many moments. */
	function sweep(before: string, after: string) {
		const moved = moves([...before], [...after]).moved;
		const plan = carryPlan(moved);
		const still = [...after].flatMap((k, i) => (before.indexOf(k) === i ? [{ x: i, y: 0, w: 1, h: 1, group: k }] : []));
		const poseAt = (t: number): Box[] => plan.map((c) => ({ ...carryPose(c, plan, t), w: 1, h: 1, group: String(c.key) }));
		const crossings: number[] = [];
		for (let i = 0; i <= 100; i++) {
			const boxes = poseAt(i / 100);
			for (let a = 0; a < boxes.length; a++)
				for (let b = a + 1; b < boxes.length; b++)
					if (Math.abs(boxes[a].x - boxes[b].x) < 1 - 1e-6 && Math.abs(boxes[a].y - boxes[b].y) < 1 - 1e-6) crossings.push(i / 100);
		}
		return { plan, resting: sweepOverlaps(poseAt, still), crossings };
	}

	it('slides a run shifting one place and lifts the cell carried over it', () => {
		const { plan, resting, crossings } = sweep('abcde', 'aebcd');
		expect(plan.find((c) => c.key === 'e')?.kind).toBe('hoist');
		expect(plan.filter((c) => c.kind === 'slide').map((c) => c.key)).toEqual(['b', 'c', 'd']);
		expect(resting).toEqual([]);
		expect(crossings).toEqual([]);
	});

	it('lifts the left mover of a neighbour swap over the other', () => {
		const { plan, resting, crossings } = sweep('abcd', 'acbd');
		expect(plan.map((c) => [c.key, c.kind])).toEqual([
			['c', 'hoist'],
			['b', 'slide']
		]);
		expect(resting).toEqual([]);
		expect(crossings).toEqual([]);
	});

	it('carries a far swap in two lanes, clear of everything between', () => {
		const { plan, resting, crossings } = sweep('abcdef', 'aecdbf');
		expect(plan.map((c) => c.lane).sort()).toEqual([0, 1]);
		expect(resting).toEqual([]);
		expect(crossings).toEqual([]);
	});

	it('rests at the end and under reduced motion', () => {
		const [c] = carryPlan([{ key: 'x', from: 4, to: 1 }]);
		expect(carryPose(c, [c], 1)).toEqual({ x: 1, y: 0 });
		expect(carryPose(c, [c], 0.4, true)).toEqual({ x: 1, y: 0 });
		expect(carryPose(c, [c], 0.5).y).toBeCloseTo(-CARRY_LIFT);
	});
});
