import { describe, expect, it } from 'vitest';
import { cruise, cubicIn, cubicInOut, cubicOut, quadIn, quadInOut, smoothstep } from './curves';

const CURVES = { quadIn, cubicIn, cubicOut, quadInOut, cubicInOut, smoothstep };

describe('curves', () => {
	for (const [name, ease] of Object.entries(CURVES)) {
		it(`${name} runs 0 to 1, never falls, and clamps past its ends`, () => {
			expect([ease(-1), ease(0), ease(1), ease(2)]).toEqual([0, 0, 1, 1]);
			let last = 0;
			for (let t = 0; t <= 1; t += 0.01) {
				expect(ease(t)).toBeGreaterThanOrEqual(last - 1e-12);
				last = ease(t);
			}
		});
	}

	it('the in outs are halfway at the middle, and in and out mirror each other', () => {
		expect([quadInOut(0.5), cubicInOut(0.5), smoothstep(0.5)]).toEqual([0.5, 0.5, 0.5]);
		expect(cubicOut(0.3)).toBeCloseTo(1 - cubicIn(0.7));
	});

	it('cruise ramps up, holds its top speed and ramps down, the ramps the same length however long the move', () => {
		expect([cruise(-5, 1000, 200), cruise(500, 1000, 200), cruise(1200, 1000, 200)]).toEqual([0, 0.5, 1]);
		// Even speed between the ramps: equal steps in time cover equal shares.
		expect(cruise(500, 1000, 200) - cruise(400, 1000, 200)).toBeCloseTo(cruise(700, 1000, 200) - cruise(600, 1000, 200));
		// A move shorter than two ramps ramps for half its length each way.
		expect(cruise(100, 200, 500)).toBeCloseTo(0.5);
	});
});
