import { describe, expect, it } from 'vitest';
import { barFit } from './PhaseBar.svelte';
import { fitCount, fitLevel, FOLD_LEVEL, shorten } from './Watch.svelte';
import { EMPTY, phase, staging, watchOf } from './stage';

describe('the chapter line fits its row', () => {
	const chapters = [1, 1, 2, 2].map((part) => ({ part, title: 100, number: 30, lines: 20 }));
	const fits = (room: number) => barFit(chapters, 0, room, { group: 50 });

	it('folds from every title to the current part, the current chapter, no lines, and a tab per other part', () => {
		expect(fits(500)).toBe('full');
		expect(fits(300)).toBe('part');
		expect(fits(240)).toBe('now');
		expect(fits(220)).toBe('bare');
		expect(fits(190)).toBe('grouped');
		expect(fits(10)).toBe('grouped');
	});
});

describe('the watch fits one row', () => {
	it('shortens a long name to its start and an ellipsis', () => {
		expect(shorten('startRotation', 7)).toBe('startRo…');
		expect(shorten('size', 7)).toBe('size');
		expect(shorten('maxSize8', 7)).toBe('maxSize8');
	});

	it('takes the first level that fits, never going back below the level it is at', () => {
		const need = (level: number) => [400, 300, 220, 180, 150][level];
		expect(fitLevel(500, need)).toBe(0);
		expect(fitLevel(250, need)).toBe(2);
		expect(fitLevel(200, need)).toBe(3);
		expect(fitLevel(100, need)).toBe(4);
		expect(fitLevel(500, need, 1)).toBe(1);
		// Folding comes before the names shorten again, so the variables that stay keep their whole names.
		expect(FOLD_LEVEL).toBe(2);
	});

	it('folds the entries past the edge into a `+N` chip when even the tightest level overflows, never under one', () => {
		// Five entries of 60 px with 18 px gaps need 312 px; a 308 px row keeps three and the chip.
		expect(fitCount([60, 60, 60, 60, 60], 308, 18, 34)).toBe(3);
		expect(fitCount([60, 60, 60], 308, 18, 34)).toBe(3);
		expect(fitCount([400, 60], 308, 18, 34)).toBe(1);
	});

	it('tells the watch which variables a script lets it fold away', () => {
		const script = staging({ phases: [phase('a', { part: 1, lines: [1] }, [], { watch: ['x', { name: 'y', fold: true }] })] });
		expect(watchOf(script, { ...EMPTY, phase: 0 }).map((e) => [e.name, !!e.fold])).toEqual([
			['x', false],
			['y', true]
		]);
	});
});
