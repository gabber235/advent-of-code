import { describe, expect, it } from 'vitest';
import { clearance, hoist, overlaps, sweepOverlaps, trip, tripAt, tripWindow, type Box } from './hoist';

// A floor scene on a screen (y grows downward, the floor at y 10): a crate on the left, a tall wall in
// the middle, a low pile on the right that the crate lands on.
const crate = { w: 2, h: 2 };
const start = { x: 0, y: 8 };
const wall: Box = { x: 6, y: 3, w: 2, h: 7 };
const pile: Box = { x: 12, y: 8, w: 2, h: 2 };
const end = { x: 12, y: 6 };

describe('clearance', () => {
	it('is the anchor that keeps a carried box above everything between the rests, plus a margin', () => {
		expect(clearance([wall, pile], start.x, end.x, { width: 2, height: 2, margin: 1 })).toBe(0);
	});

	it('ignores boxes outside the travel band and boxes that only touch its edge', () => {
		const far: Box = { x: 20, y: 0, w: 1, h: 10 };
		const touching: Box = { x: 14, y: 0, w: 1, h: 10 };
		expect(clearance([far, touching, pile], 0, 12, { width: 2, height: 2 })).toBe(6);
	});

	it('counts rows up from the floor when yUp', () => {
		const stacks: Box[] = [
			{ x: 1, y: 0, w: 1, h: 1 },
			{ x: 1, y: 1, w: 1, h: 1 },
			{ x: 1, y: 2, w: 1, h: 1 }
		];
		expect(clearance(stacks, 0, 2, { margin: 0.5, yUp: true })).toBe(3.5);
	});

	it('has nothing to clear over empty ground', () => {
		expect(clearance([], 0, 5)).toBe(Infinity);
		expect(clearance([], 0, 5, { yUp: true })).toBe(-Infinity);
	});
});

describe('hoist', () => {
	const clear = clearance([wall, pile], start.x, end.x, { width: 2, height: 2, margin: 1 });
	const at = (t: number) => hoist(start, end, t, { clear });

	it('rests at both ends, and gives the end when reduced', () => {
		expect(at(0)).toEqual(start);
		expect(at(1)).toEqual(end);
		expect(hoist(start, end, 0.4, { clear, reduced: true })).toEqual(end);
	});

	it('lifts straight up, travels level, then lowers straight down', () => {
		for (let t = 0; t < 0.3; t += 0.01) expect(at(t).x).toBe(start.x);
		for (let t = 0.31; t < 0.69; t += 0.01) expect(at(t).y).toBe(clear);
		for (let t = 0.71; t <= 1; t += 0.01) expect(at(t).x).toBe(end.x);
	});

	it('starts and ends every leg slowly, so the corners do not snap', () => {
		const speed = (a: number, b: number) => Math.hypot(at(b).x - at(a).x, at(b).y - at(a).y);
		expect(speed(0.29, 0.3)).toBeLessThan(speed(0.0, 0.01));
		expect(speed(0.3, 0.31)).toBeLessThan(speed(0.49, 0.5));
		expect(speed(0.69, 0.7)).toBeLessThan(speed(0.49, 0.5));
		expect(speed(0.7, 0.71)).toBeLessThan(speed(0.99, 1));
	});

	it('never lifts lower than the higher rest', () => {
		expect(hoist({ x: 0, y: 2 }, { x: 5, y: 9 }, 0.5, { clear: 6 }).y).toBe(2);
		expect(hoist({ x: 0, y: 2 }, { x: 5, y: 1 }, 0.5, { clear: 1.5, yUp: true }).y).toBe(2);
	});

	it('crosses nothing it does not belong to, at any moment', () => {
		const pose = (t: number) => [{ ...at(t), ...crate }];
		expect(sweepOverlaps(pose, [wall, pile], 400)).toEqual([]);
	});

	it('would hit the wall without the clearance, and the sweep says when', () => {
		const pose = (t: number) => [{ ...hoist(start, end, t, { clear: 7 }), ...crate }];
		const hits = sweepOverlaps(pose, [wall, pile], 100);
		expect(hits.length).toBeGreaterThan(0);
		expect(new Set(hits.map((h) => h.resting))).toEqual(new Set([wall]));
		expect(hits.every((h) => h.t > 0.3 && h.t < 0.7)).toBe(true);
	});

	it('carries a pile as one block when each box keeps its place in the grip', () => {
		// Rows from the floor: two crates on column 0 go to column 3 over a stack of three on column 1.
		const resting: Box[] = [0, 1, 2].map((y) => ({ x: 1, y, w: 1, h: 1 }));
		const clear = clearance(resting, 0, 3, { margin: 0.5, yUp: true });
		const pose = (t: number) =>
			[0, 1].map((k) => ({ ...hoist({ x: 0, y: k }, { x: 3, y: k }, t, { clear: clear + k, yUp: true }), w: 1, h: 1, group: 'grip' }));
		expect(sweepOverlaps(pose, resting, 200)).toEqual([]);
		// And the two never overlap each other.
		for (let t = 0; t <= 1; t += 0.01) {
			const [a, b] = pose(t);
			expect(overlaps(a, b)).toBe(false);
		}
	});
});

describe('trips', () => {
	it('gives one carrier one trip at a time', () => {
		for (let i = 0; i < 3; i++) {
			const [, end] = tripWindow(i, 4, 0.2);
			const [next] = tripWindow(i + 1, 4, 0.2);
			expect(end).toBeLessThanOrEqual(next);
		}
		for (let t = 0; t <= 1; t += 0.01) {
			const busy = [0, 1, 2, 3].filter((i) => trip(t, i, 4) > 0 && trip(t, i, 4) < 1);
			expect(busy.length).toBeLessThanOrEqual(1);
		}
	});

	it('runs each trip from 0 to 1 inside its slot', () => {
		expect(trip(0, 1, 2)).toBe(0);
		expect(trip(0.75, 1, 2)).toBe(0.5);
		expect(trip(1, 1, 2)).toBe(1);
		expect(trip(0.75, 0, 2)).toBe(1);
		expect(tripAt(0.75, 2)).toBe(1);
		expect(tripAt(1, 2)).toBe(1);
	});
});

describe('sweepOverlaps', () => {
	it('lets boxes of one group touch and overlap, and edges touch', () => {
		const resting: Box[] = [{ x: 0, y: 0, w: 1, h: 1, group: 'a' }, { x: 2, y: 0, w: 1, h: 1 }];
		const pose = () => [
			{ x: 0.5, y: 0, w: 1, h: 1, group: 'a' },
			{ x: 1, y: 1, w: 1, h: 1 }
		];
		expect(sweepOverlaps(pose, resting, 4)).toEqual([]);
	});

	it('reports each sampled moment of an overlap', () => {
		const pose = (t: number) => [{ x: t * 4, y: 0, w: 1, h: 1 }];
		const hits = sweepOverlaps(pose, [{ x: 2, y: 0, w: 1, h: 1 }], 4);
		expect(hits.map((h) => h.t)).toEqual([0.5]);
	});
});
