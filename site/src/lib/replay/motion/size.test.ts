import { describe, expect, it } from 'vitest';
import { easeOut } from './motion';
import { retargetSize, sizeAt, sizeMoving, stillSize } from './size';

describe('size tween', () => {
	it('glides from the old size to the new one with the craft easing', () => {
		const m = retargetSize(stillSize(40), 100, 1000, 600);
		expect(sizeAt(m, 1000)).toBe(40);
		expect(sizeAt(m, 1300)).toBeCloseTo(40 + 60 * easeOut(0.5));
		expect(sizeAt(m, 1600)).toBe(100);
		expect(sizeAt(m, 5000)).toBe(100);
		expect(sizeMoving(m, 1300)).toBe(true);
		expect(sizeMoving(m, 1600)).toBe(false);
	});

	it('starts a change in the middle of a move from the size shown then', () => {
		const a = retargetSize(stillSize(40), 100, 0, 600);
		const shown = sizeAt(a, 200);
		const b = retargetSize(a, 160, 200, 600);
		expect(b.from).toBeCloseTo(shown);
		expect(sizeAt(b, 200)).toBeCloseTo(shown);
	});

	it('never moves backwards while the content keeps growing', () => {
		let m = stillSize(20);
		let last = 20;
		// A new, larger size arrives every 70 ms, faster than a move takes.
		for (let now = 0, target = 20; now <= 3000; now += 10) {
			if (now % 70 === 0) m = retargetSize(m, (target += 13), now, 600);
			const v = sizeAt(m, now);
			expect(v).toBeGreaterThanOrEqual(last);
			last = v;
		}
	});

	it('never moves backwards while the content keeps shrinking', () => {
		let m = stillSize(500);
		let last = 500;
		for (let now = 0, target = 500; now <= 3000; now += 10) {
			if (now % 90 === 0 && target > 30) m = retargetSize(m, (target -= 20), now, 600);
			const v = sizeAt(m, now);
			expect(v).toBeLessThanOrEqual(last);
			last = v;
		}
	});

	it('keeps an unfinished move when the same target comes again', () => {
		const a = retargetSize(stillSize(0), 50, 0, 600);
		expect(retargetSize(a, 50, 300, 600)).toBe(a);
	});

	it('jumps under reduced motion, for a zero duration and for a tiny change', () => {
		expect(retargetSize(stillSize(10), 90, 0, 600, { reduced: true })).toEqual(stillSize(90));
		expect(retargetSize(stillSize(10), 90, 0, 0)).toEqual(stillSize(90));
		expect(retargetSize(stillSize(10), 10.2, 0, 600)).toEqual(stillSize(10.2));
	});
});
