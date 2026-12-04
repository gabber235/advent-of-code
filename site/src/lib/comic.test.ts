import { describe, expect, it } from 'vitest';
import { COLUMNS, packTiers, WEIGHT, type PanelSize } from './comic';

const SIZES: PanelSize[] = ['small', 'wide', 'splash'];

/** Every sequence of sizes up to `length` panels long. */
function* sequences(length: number): Generator<PanelSize[]> {
	if (length === 0) return yield [];
	for (const rest of sequences(length - 1)) {
		yield rest;
		if (rest.length === length - 1) for (const size of SIZES) yield [...rest, size];
	}
}

const shapes = (sizes: PanelSize[], capacity: number) => packTiers(sizes, capacity).map((t) => t.panels.map((p) => p.span));

describe('packTiers', () => {
	for (const capacity of [1, 2, 3]) {
		it(`fills every tier, keeps the order, and respects the limits at capacity ${capacity}`, () => {
			for (const sizes of sequences(7)) {
				const tiers = packTiers(sizes, capacity);
				// No holes: the panels of every tier add up to the full width.
				for (const tier of tiers) expect(tier.panels.reduce((a, p) => a + p.span, 0)).toBe(COLUMNS);
				// At most three panels side by side, and never more weight than the tier holds.
				for (const tier of tiers) {
					expect(tier.panels.length).toBeLessThanOrEqual(3);
					expect(tier.panels.reduce((a, p) => a + Math.min(WEIGHT[sizes[p.index]], capacity), 0)).toBeLessThanOrEqual(capacity);
				}
				// Every day once, in reading order.
				expect(tiers.flatMap((t) => t.panels.map((p) => p.index))).toEqual(sizes.map((_, i) => i));
			}
		});
	}

	it('is deterministic', () => {
		const sizes: PanelSize[] = ['splash', 'small', 'wide', 'small', 'small', 'small', 'wide', 'small', 'small', 'small', 'small', 'splash'];
		expect(packTiers(sizes, 3)).toEqual(packTiers([...sizes], 3));
	});

	it('lays twelve small days out as four full tiers of three', () => {
		expect(shapes(Array(12).fill('small'), 3)).toEqual(Array(4).fill([2, 2, 2]));
	});

	it('never leaves one small panel alone at the end when it can share', () => {
		const tiers = shapes(Array(25).fill('small'), 3);
		expect(tiers.every((t) => t.length >= 2)).toBe(true);
	});

	it('re-flows when a day grows: a splash takes a tier of its own', () => {
		const sizes: PanelSize[] = Array(12).fill('small');
		sizes[1] = 'splash';
		const tiers = packTiers(sizes, 3);
		expect(tiers.find((t) => t.panels.some((p) => p.index === 1))?.panels).toEqual([{ index: 1, span: 6 }]);
	});

	it('cuts a splash to the full width on a narrow screen', () => {
		expect(shapes(['small', 'splash', 'small'], 2)).toEqual([[6], [6], [6]]);
		expect(shapes(['small', 'small', 'splash', 'small', 'small'], 2)).toEqual([[3, 3], [6], [3, 3]]);
	});

	it('stands a tier with a big panel taller', () => {
		const [splash, smalls] = packTiers(['splash', 'small', 'small', 'small'], 3);
		expect(splash.height).toBeGreaterThan(smalls.height);
	});
});
