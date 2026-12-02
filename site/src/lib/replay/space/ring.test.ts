import { describe, expect, it } from 'vitest';
import { angleBetween, angleOf, nearestTurn, pointAt, turnTo, wrap } from './ring';

describe('ring', () => {
	it('wraps any index, negative or past the end, onto the ring', () => {
		expect(wrap(-1, 100)).toBe(99);
		expect(wrap(250, 100)).toBe(50);
		expect(wrap(-201, 100)).toBe(99);
		expect(Object.is(wrap(-100, 100), -0)).toBe(false);
	});

	it('puts index 0 at twelve o clock and goes clockwise', () => {
		expect(angleOf(0, 4)).toBe(-90);
		expect(angleOf(1, 4)).toBe(0);
		expect(angleOf(5, 4)).toBe(0);
		const top = pointAt(angleOf(0, 4), 10);
		expect(top.x).toBeCloseTo(0);
		expect(top.y).toBeCloseTo(-10);
		const right = pointAt(angleOf(1, 4), 10, 50, 50);
		expect(right.x).toBeCloseTo(60);
		expect(right.y).toBeCloseTo(50);
	});

	it('turns a pointer the short way round', () => {
		expect(nearestTurn(350, 10)).toBe(370);
		expect(nearestTurn(10, 350)).toBe(-10);
		expect(nearestTurn(720, 90)).toBe(810);
	});

	it('turns a pointer in a chosen direction, through as many degrees as that takes', () => {
		expect(turnTo(350, 10, 1)).toBe(370);
		expect(turnTo(10, 350, 1)).toBe(350);
		expect(turnTo(10, 350, -1)).toBe(-10);
		expect(turnTo(90, 90, 1)).toBe(90);
	});

	it('moves an item around the rim the short way, across the seam', () => {
		expect(angleBetween(9, 1, 10, 0)).toBeCloseTo(angleOf(9, 10));
		expect(angleBetween(9, 1, 10, 1)).toBeCloseTo(angleOf(1, 10) + 360);
		expect(angleBetween(9, 1, 10, 0.5)).toBeCloseTo(angleOf(0, 10) + 360);
		expect(angleBetween(1, 9, 10, 1)).toBeCloseTo(angleOf(9, 10) - 360);
	});
});
