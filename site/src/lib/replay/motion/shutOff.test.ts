import { describe, expect, it } from 'vitest';
import { shutOff } from './shutOff';

describe('shutOff', () => {
	it('is the picture as it was before the leave starts', () => {
		expect(shutOff(0)).toEqual({ sx: 1, sy: 1, bright: 1, fade: 1, transform: 'scale(1, 1)', filter: null });
	});

	it('squashes down to a bright line first, then to a dot', () => {
		const line = shutOff(0.45);
		expect(line.sy).toBeCloseTo(0.03);
		expect(line.sx).toBe(1);
		expect(line.bright).toBeCloseTo(2.6);
		expect(line.filter).toBe(`brightness(${line.bright})`);
		const dot = shutOff(0.75);
		expect(dot.sx).toBeCloseTo(0.03);
	});

	it('is dark at the end, and holds there past it', () => {
		expect(shutOff(1).fade).toBe(0);
		expect(shutOff(1.4)).toEqual(shutOff(1));
	});
});
