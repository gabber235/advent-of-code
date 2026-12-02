import { describe, expect, it } from 'vitest';
import { along, pulseTrail } from './pulse';
import { spanBox } from './span';
import { linearAxis } from '../space/numberLine';

describe('pulse', () => {
	it('finds the point a fraction of the way along a path, by length', () => {
		const path = [
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 10, y: 30 }
		];
		expect(along(path, 0)).toEqual({ x: 0, y: 0 });
		expect(along(path, 0.25)).toEqual({ x: 10, y: 0 });
		expect(along(path, 0.5)).toEqual({ x: 10, y: 10 });
		expect(along(path, 1)).toEqual({ x: 10, y: 30 });
		expect(along(path, 2)).toEqual({ x: 10, y: 30 });
	});

	it('leaves a trail behind the head that fades, never ahead of it or off the start', () => {
		const path = [
			{ x: 0, y: 0 },
			{ x: 100, y: 0 }
		];
		const trail = pulseTrail(path, 0.5, { length: 0.2, dots: 5 });
		expect(trail).toHaveLength(5);
		expect(trail[0]).toMatchObject({ x: 50, y: 0, alpha: 1 });
		for (let i = 1; i < trail.length; i++) {
			expect(trail[i].x).toBeLessThan(trail[i - 1].x);
			expect(trail[i].alpha).toBeLessThan(trail[i - 1].alpha);
		}
		expect(pulseTrail(path, 0.05, { length: 0.2, dots: 5 }).every((d) => d.x >= 0)).toBe(true);
	});
});

describe('span', () => {
	it('places a span on an axis, at least a minimum width so a point still shows', () => {
		const axis = linearAxis([0, 100], [0, 200]);
		expect(spanBox({ from: 10, to: 30 }, axis)).toEqual({ x: 20, width: 40 });
		expect(spanBox({ from: 50, to: 50 }, axis, { min: 2 })).toEqual({ x: 99, width: 2 });
	});
});
