import { describe, expect, it } from 'vitest';
import { place, scroll, spriteSize } from './scene.js';

describe('scene helpers', () => {
	it('place centres a core, the odd spare row below unless asked above, moved by dy', () => {
		const core = { cols: 5, rows: 2 };
		expect(place({ cols: 10, rows: 5 }, core)).toEqual({ x: 2, y: 1 });
		expect(place({ cols: 10, rows: 5 }, core, { spare: 'above' })).toEqual({ x: 2, y: 2 });
		expect(place({ cols: 10, rows: 5 }, core, { dy: 2 })).toEqual({ x: 2, y: 3 });
	});

	it('scroll drifts a whole number of pattern lengths per loop, so the seam never jumps', () => {
		for (const opts of [{ period: 8360 }, { period: 8360, ms: 300 }, { period: 9990, ms: 380 }]) {
			const length = 16;
			const laps = scroll(opts.period, length, opts) / length;
			expect(Number.isInteger(laps)).toBe(true);
			expect(laps).toBeGreaterThanOrEqual(1);
		}
		// As near one cell per `ms` as a whole number of laps allows.
		expect(scroll(8360, 16, { period: 8360, ms: 300 })).toBe(32);
	});

	it('spriteSize measures the widest row, null rows included', () => {
		expect(spriteSize(['.--.', null, "'--------'"])).toEqual({ cols: 10, rows: 3 });
	});
});
