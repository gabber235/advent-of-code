import { describe, expect, it } from 'vitest';
import { arc, cubicBezier, easeIn, easeOut, EASE, glow, stagger, tween } from './motion';

describe('easing', () => {
	it('matches the tokens in aurora.css and the craft guide', () => {
		expect(EASE.out).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
		expect(EASE.in).toBe('cubic-bezier(0.55, 0, 1, 0.45)');
	});

	it('starts at 0, ends at 1 and never runs backwards', () => {
		for (const ease of [easeOut, easeIn, cubicBezier(0.4, 0, 0.2, 1)]) {
			expect(ease(0)).toBeCloseTo(0, 5);
			expect(ease(1)).toBeCloseTo(1, 5);
			let last = -Infinity;
			for (let t = 0; t <= 1; t += 0.01) {
				const v = ease(t);
				expect(v).toBeGreaterThanOrEqual(last - 1e-9);
				last = v;
			}
		}
	});

	it('lands softly going out and falls going in', () => {
		expect(easeOut(0.5)).toBeGreaterThan(0.8);
		expect(easeIn(0.5)).toBeLessThan(0.3);
	});
});

describe('tween', () => {
	it('moves between two values along an ease', () => {
		expect(tween(10, 20, 0)).toBe(10);
		expect(tween(10, 20, 1)).toBe(20);
		expect(tween(0, 100, 0.5, (t) => t)).toBe(50);
	});

	it('jumps to the end under reduced motion', () => {
		expect(tween(10, 20, 0.1, easeOut, true)).toBe(20);
	});
});

describe('arc', () => {
	const from = { x: 0, y: 100 };
	const to = { x: 100, y: 100 };

	it('starts and lands exactly', () => {
		expect(arc(from, to, 0, 40)).toEqual(from);
		const end = arc(from, to, 1, 40);
		expect(end.x).toBeCloseTo(100);
		expect(end.y).toBeCloseTo(100);
	});

	it('flies up in the middle, with x already past halfway', () => {
		const mid = arc(from, to, 0.5, 40);
		expect(mid.y).toBeLessThan(100 - 30);
		expect(mid.x).toBeGreaterThan(50);
	});

	it('lands at once under reduced motion', () => {
		expect(arc(from, to, 0.2, 40, true)).toEqual(to);
	});
});

describe('stagger', () => {
	it('delays each item in reading order', () => {
		expect(stagger(0)).toBe(0);
		expect(stagger(3, 70)).toBe(210);
	});

	it('keeps the gap within the craft guide range', () => {
		expect(stagger(1, 10)).toBe(40);
		expect(stagger(1, 500)).toBe(110);
	});

	it('caps a long group so the last item does not wait forever', () => {
		expect(stagger(100, 70, { max: 1000 })).toBe(1000);
	});

	it('is zero under reduced motion', () => {
		expect(stagger(5, 70, { reduced: true })).toBe(0);
	});
});

describe('glow', () => {
	it('glows in the colour of what emits it, fading with strength', () => {
		expect(glow('var(--warm-a)', 1)).toContain('var(--warm-a)');
		expect(glow('var(--warm-a)', 0)).toBe('none');
	});
});
