import { describe, expect, it } from 'vitest';
import { doorState, unlocksAt } from './doors';

describe('unlocksAt', () => {
	it('is midnight in New York (UTC-5) on that December day', () => {
		expect(unlocksAt(2026, 3).toISOString()).toBe('2026-12-03T05:00:00.000Z');
	});
});

describe('doorState', () => {
	const now = new Date('2026-12-03T10:00:00Z');

	it('opens a door that has a solution', () => {
		expect(doorState(2026, 1, true, now)).toBe('open');
	});

	it('marks an unlocked day without a solution as missed', () => {
		expect(doorState(2026, 3, false, now)).toBe('missed');
	});

	it('keeps a future day locked', () => {
		expect(doorState(2026, 4, false, now)).toBe('locked');
	});

	it('treats a past year as fully unlocked', () => {
		expect(doorState(2023, 25, false, now)).toBe('missed');
	});
});
