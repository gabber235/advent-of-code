import { describe, expect, it } from 'vitest';
import { applyMove, flightPose, flights } from './stacks';

const start = [['Z', 'N'], ['M', 'C', 'D'], ['P']];

describe('stacks', () => {
	it('moves crates one at a time, so they land in reverse order', () => {
		expect(applyMove(start, { count: 3, from: 1, to: 0, grip: 'single' })).toEqual([['Z', 'N', 'D', 'C', 'M'], [], ['P']]);
	});

	it('moves a stack in one grip, keeping its order', () => {
		expect(applyMove(start, { count: 2, from: 1, to: 2, grip: 'stack' })).toEqual([['Z', 'N'], ['M'], ['P', 'C', 'D']]);
	});

	it('leaves the input untouched', () => {
		const copy = structuredClone(start);
		applyMove(start, { count: 1, from: 0, to: 2, grip: 'single' });
		expect(start).toEqual(copy);
	});

	it('plans a flight per crate: one launch each for single grips', () => {
		expect(flights(start, { count: 2, from: 1, to: 0, grip: 'single' })).toEqual([
			{ item: 'D', from: { col: 1, row: 2 }, to: { col: 0, row: 2 }, launch: 0 },
			{ item: 'C', from: { col: 1, row: 1 }, to: { col: 0, row: 3 }, launch: 1 }
		]);
	});

	it('plans a stack grip as one launch', () => {
		expect(flights(start, { count: 2, from: 1, to: 2, grip: 'stack' })).toEqual([
			{ item: 'C', from: { col: 1, row: 1 }, to: { col: 2, row: 1 }, launch: 0 },
			{ item: 'D', from: { col: 1, row: 2 }, to: { col: 2, row: 2 }, launch: 0 }
		]);
	});

	it('flies a crate up, over every stack in between, and down onto its spot', () => {
		const tall = [['a'], ['b', 'c', 'd', 'e'], []];
		const [f] = flights(tall, { count: 1, from: 0, to: 2, grip: 'single' });
		const clear = 4;
		expect(flightPose(f, 0, clear)).toEqual({ col: 0, row: 0 });
		expect(flightPose(f, 1, clear)).toEqual({ col: 2, row: 0 });
		for (let t = 0; t <= 1; t += 0.02) {
			const p = flightPose(f, t, clear);
			if (p.col > 0.6 && p.col < 1.4) expect(p.row).toBeGreaterThanOrEqual(clear - 1e-9);
		}
	});

	it('refuses a move that takes more crates than the stack holds', () => {
		expect(() => applyMove(start, { count: 2, from: 2, to: 0, grip: 'single' })).toThrow(/holds 1/);
	});
});
