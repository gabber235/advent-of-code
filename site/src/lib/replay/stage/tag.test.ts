import { describe, expect, it } from 'vitest';
import { keepIn } from './Tag.svelte';

describe('keepIn', () => {
	it('leaves a tag that fits where it is', () => {
		expect(keepIn(50, 20, 100)).toBe(50);
	});

	it('slides a tag in from either edge so it stays whole', () => {
		expect(keepIn(4, 20, 100)).toBe(12);
		expect(keepIn(99, 20, 100)).toBe(88);
	});

	it('centres a tag wider than its box', () => {
		expect(keepIn(10, 120, 100)).toBe(50);
	});
});
