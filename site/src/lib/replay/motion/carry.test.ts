import { describe, expect, it } from 'vitest';
import { carryAll, carryAt, carryBox, carryClear, type Handoff } from './carry';
import { sweepOverlaps, type Box } from './hoist';

// A crate handed from a pile on the left to a car on the right, over a label standing between them.
const label: Box = { x: 4, y: 3, w: 3, h: 2 };
const handoff: Handoff = { from: { x: 0, y: 5 }, to: { x: 10, y: 6 }, size: { w: 2, h: 1 }, obstacles: [label], margin: 0.5 };

describe('carryAt', () => {
	it('rests on the giver, flies with the carrier, and lands on the taker', () => {
		expect(carryAt(handoff, 0)).toEqual({ at: { x: 0, y: 5 }, holder: 'from', t: 0 });
		expect(carryAt(handoff, 0.5).holder).toBe('carrier');
		expect(carryAt(handoff, 1)).toEqual({ at: { x: 10, y: 6 }, holder: 'to', t: 1 });
	});

	it('lifts clear of everything between its ends, so it crosses no resting box', () => {
		expect(carryClear(handoff)).toBe(3 - 0.5 - 1);
		expect(sweepOverlaps((t) => [carryBox(handoff, t)], [label], 200)).toEqual([]);
	});

	it('lands at once under reduced motion', () => {
		expect(carryAt(handoff, 0.3, { reduced: true }).holder).toBe('to');
	});

	it('has exactly one holder at every moment, and changes holder only at the ends', () => {
		let holders = '';
		for (let i = 0; i <= 100; i++) {
			const h = carryAt(handoff, i / 100).holder[0];
			if (!holders.endsWith(h)) holders += h;
		}
		expect(holders).toBe('fct');
	});
});

describe('carryAll', () => {
	it('makes one trip at a time', () => {
		const two = [handoff, { ...handoff, from: { x: 1, y: 5 } }];
		for (let i = 0; i <= 100; i++) expect(carryAll(two, i / 100).filter((p) => p.holder === 'carrier').length).toBeLessThanOrEqual(1);
		expect(carryAll(two, 0.25).map((p) => p.holder)).toEqual(['carrier', 'from']);
		expect(carryAll(two, 0.75).map((p) => p.holder)).toEqual(['to', 'carrier']);
	});
});
