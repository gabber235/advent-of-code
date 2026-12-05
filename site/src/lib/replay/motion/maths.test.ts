import { describe, expect, it } from 'vitest';
import { clamp01, lerp, within, wrap } from './maths';

describe('the shared maths', () => {
	it('clamps to 0 to 1', () => {
		expect([clamp01(-1), clamp01(0.4), clamp01(2)]).toEqual([0, 0.4, 1]);
	});

	it('says how far through a stretch a time is', () => {
		expect([within(0.1, 0.2, 0.4), within(0.4, 0.2, 0.4), within(0.9, 0.2, 0.4)]).toEqual([0, 0.5, 1]);
	});

	it('mixes two values without clamping', () => {
		expect([lerp(10, 20, 0.25), lerp(10, 20, 1.5)]).toEqual([12.5, 25]);
	});

	it('wraps any index onto a ring, never to -0', () => {
		expect([wrap(-1, 5), wrap(7, 5), wrap(-5, 5)]).toEqual([4, 2, 0]);
		expect(Object.is(wrap(-5, 5), 0)).toBe(true);
	});
});
