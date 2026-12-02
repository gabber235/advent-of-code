import { describe, expect, it } from 'vitest';
import { anticipate, overshoot, phase } from './structural-motion';

describe('structural easing', () => {
	it('overshoots its mark and settles back, like a needle swinging past', () => {
		expect(overshoot(0)).toBe(0);
		expect(overshoot(1)).toBe(1);
		const peak = Math.max(...Array.from({ length: 101 }, (_, i) => overshoot(i / 100)));
		expect(peak).toBeGreaterThan(1.02);
		expect(peak).toBeLessThan(1.15);
	});

	it('tugs back before it goes, then overshoots and settles', () => {
		expect(anticipate(0)).toBe(0);
		expect(anticipate(1)).toBe(1);
		const values = Array.from({ length: 101 }, (_, i) => anticipate(i / 100));
		expect(Math.min(...values)).toBeLessThan(-0.02);
		expect(Math.max(...values)).toBeGreaterThan(1.01);
	});

	it('maps a slice of a timeline to its own 0 to 1', () => {
		expect(phase(0.1, 0.2, 0.6)).toBe(0);
		expect(phase(0.4, 0.2, 0.6)).toBeCloseTo(0.5);
		expect(phase(0.9, 0.2, 0.6)).toBe(1);
	});
});
