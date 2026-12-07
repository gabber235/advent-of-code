import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { cardFacts, linkCardFacts, renderCard } from './card';
import { loadDay, loadYear } from './results';

const root = fileURLToPath(new URL('./fixtures', import.meta.url));

function facts(year: number, day: number) {
	return cardFacts(loadDay(root, year, day)!, loadYear(root, year).days[day - 1]);
}

describe('cardFacts', () => {
	it('says what a link preview shows for a day', () => {
		expect(facts(2026, 1)).toEqual({
			year: 2026,
			day: '01',
			stars: 2,
			total: null,
			speedup: '4.0x faster than v1',
			languages: 'kotlin',
			url: 'aoc.gabber235.dev/2026/1'
		});
	});

	it('leaves out what a day does not have yet', () => {
		const card = facts(2026, 3);
		expect(card.stars).toBe(1);
		expect(card.total).toBeNull();
		expect(card.speedup).toBeNull();
	});
});

describe('linkCardFacts', () => {
	const linkFacts = (year: number, day: number) => linkCardFacts(loadDay(root, year, day)!, loadYear(root, year).days[day - 1]);

	it('takes the stats of the version the day page opens on', () => {
		expect(linkFacts(2026, 1)).toEqual({
			year: 2026,
			day: 1,
			stars: 2,
			stats: [
				{ label: 'part 1', value: '100 µs' },
				{ label: 'part 2', value: '200 µs' },
				{ label: 'memory', value: '4 KB' }
			],
			languages: 'kotlin',
			url: 'aoc.gabber235.dev/2026/1'
		});
	});

	it('skips a stat the results lack', () => {
		expect(linkFacts(2026, 3).stats).toEqual([
			{ label: 'part 1', value: '5.00 µs' },
			{ label: 'memory', value: '0 B' }
		]);
	});
});

describe('renderCard', () => {
	it('draws a 1200x630 PNG', async () => {
		const png = await renderCard({ ...facts(2026, 1), total: '94.1 µs' });
		const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
		expect([...png.subarray(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('PNG');
		expect(view.getUint32(16)).toBe(1200);
		expect(view.getUint32(20)).toBe(630);
	});
});
