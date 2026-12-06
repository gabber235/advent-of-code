import { describe, expect, it } from 'vitest';
import { CLOCKWISE, IDENTITY, MIRROR_X, change, orientAt, orientation, place, compose, type Pose } from './orient';

const near = (a: { x: number; y: number }, b: { x: number; y: number }) => {
	expect(a.x).toBeCloseTo(b.x, 9);
	expect(a.y).toBeCloseTo(b.y, 9);
};

describe('orientation', () => {
	it('turns up into right with a quarter turn clockwise, y down', () => {
		near(place({ orientation: CLOCKWISE, offset: { x: 0, y: 0 } }, { x: 0, y: -1 }), { x: 1, y: 0 });
	});

	it('lists the 8 as turns, then each after a mirror, all different', () => {
		const all = [0, 1, 2, 3].flatMap((turn) => [orientation(turn), orientation(turn, true)]);
		expect(new Set(all.map((o) => o.join())).size).toBe(8);
		expect(orientation(0, true)).toEqual(MIRROR_X);
		expect(orientation(1, true)).toEqual(compose(MIRROR_X, CLOCKWISE));
	});
});

describe('change', () => {
	it('names a turn by its angle and a mirror by its axis', () => {
		expect(change(IDENTITY, IDENTITY)).toEqual({ kind: 'none' });
		expect(change(IDENTITY, CLOCKWISE)).toEqual({ kind: 'turn', angle: Math.PI / 2 });
		expect(change(IDENTITY, orientation(2))).toEqual({ kind: 'turn', angle: Math.PI });
		const flip = change(IDENTITY, MIRROR_X);
		expect(flip.kind).toBe('flip');
		if (flip.kind === 'flip') expect(Math.abs(Math.cos(flip.axis))).toBeCloseTo(0, 9);
	});
});

describe('orientAt', () => {
	const pivot = { x: 1, y: 1 };
	const from: Pose = { orientation: IDENTITY, offset: { x: 0, y: 0 } };

	it('starts at the first pose and lands exactly on the second, for all 64 pairs', () => {
		const all = [0, 1, 2, 3].flatMap((turn) => [orientation(turn), orientation(turn, true)]);
		for (const a of all)
			for (const b of all) {
				const pa: Pose = { orientation: a, offset: { x: 3, y: -2 } };
				const pb: Pose = { orientation: b, offset: { x: 10, y: 7 } };
				for (const p of [
					{ x: 0, y: 0 },
					{ x: 2, y: 0 },
					{ x: 0, y: 2 }
				]) {
					near(orientAt(pa, pb, pivot, p, 0), place(pa, p));
					near(orientAt(pa, pb, pivot, p, 1), place(pb, p));
				}
			}
	});

	it('swings a turn on an arc: the distance to the pivot holds', () => {
		const to: Pose = { orientation: CLOCKWISE, offset: { x: 2, y: 0 } };
		for (const t of [0.25, 0.5, 0.75]) {
			const q = orientAt(from, to, pivot, { x: 0, y: 0 }, t);
			const c = place(from, pivot);
			const d = place(to, pivot);
			const centre = { x: c.x + (d.x - c.x) * t, y: c.y + (d.y - c.y) * t };
			expect(Math.hypot(q.x - centre.x, q.y - centre.y)).toBeCloseTo(Math.SQRT2, 9);
		}
	});

	it('flips a mirror edge on: halfway, the sheet is a line along its axis', () => {
		const to: Pose = { orientation: MIRROR_X, offset: { x: 2, y: 0 } };
		const q = orientAt(from, to, pivot, { x: 0, y: 0 }, 0.5);
		expect(q.x).toBeCloseTo(1, 9);
		expect(q.depth).toBeCloseTo(1, 9);
	});
});
