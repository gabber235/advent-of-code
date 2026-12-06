import { describe, expect, it } from 'vitest';
import { emblemPreview, emblemSizes } from './emblem-preview.js';
import type { Emblem } from './extras.js';

const emblem: Emblem = { size: 16, palette: { a: '--spark' }, frames: [['a']] };
const days = [
	{ year: 2026, day: 3, emblem },
	{ year: 2025, day: 1, emblem },
	{ year: 2026, day: 1, emblem },
	{ year: 2026, day: 4, emblem }
];

describe('emblem preview', () => {
	it('draws an emblem at 1x, 2x and every size the site uses', () => {
		expect(emblemSizes(emblem).map((s) => s.px)).toEqual([16, 32, 36, 40, 48, 96]);
		expect(emblemSizes(emblem).find((s) => s.px === 48)?.look).toBe('seal');
		expect(emblemSizes(emblem).find((s) => s.px === 96)?.look).toBe('panel');
	});

	it('picks the asked day and sets it beside its year, in day order', () => {
		const { shown, peers } = emblemPreview(days, '2026', '4');
		expect(shown.map((d) => `${d.year}/${d.day}`)).toEqual(['2026/4']);
		expect(peers.get(2026)?.map((d) => d.day)).toEqual([1, 3, 4]);
		expect(peers.has(2025)).toBe(false);
	});

	it('shows every emblem without a query', () => {
		const { shown, peers } = emblemPreview(days, null, null);
		expect(shown.map((d) => `${d.year}/${d.day}`)).toEqual(['2025/1', '2026/1', '2026/3', '2026/4']);
		expect([...peers.keys()]).toEqual([2025, 2026]);
	});
});
