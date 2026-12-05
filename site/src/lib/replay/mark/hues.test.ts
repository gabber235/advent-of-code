import { describe, expect, it } from 'vitest';
import { HUE_INK, HUE_LETTER, HUES, isHue } from './hues';

describe('hues', () => {
	it('gives every hue its own letter and ink', () => {
		expect(new Set(HUES.map((h) => HUE_LETTER[h])).size).toBe(HUES.length);
		expect(new Set(HUES.map((h) => HUE_INK[h])).size).toBe(HUES.length);
	});

	it('draws violet in violet, never in a red', () => {
		expect(HUE_INK.VIOLET).toBe('var(--violet-a)');
		expect(HUE_INK.RED).toBe('var(--red-a)');
	});

	it('knows a hue by its enum name only', () => {
		expect(isHue('BLUE')).toBe(true);
		expect(isHue('blue')).toBe(false);
		expect(isHue(null)).toBe(false);
	});
});
