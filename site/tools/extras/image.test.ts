import { describe, expect, it } from 'vitest';
import { changes, colourCounts, nearest, palette, scaleUp } from './image.ts';
import type { Picture } from './pixels.ts';

/** A picture from rows of colour letters. */
function picture(rows: string[], colours: Record<string, [number, number, number]>): Picture {
	const data = new Uint8Array(rows.length * rows[0].length * 4);
	rows.forEach((row, y) => [...row].forEach((ch, x) => data.set([...colours[ch], 255], (y * row.length + x) * 4)));
	return { width: rows[0].length, height: rows.length, data };
}
const C = { k: [0, 0, 0], w: [255, 255, 255], b: [111, 155, 255] } as Record<string, [number, number, number]>;

describe('image', () => {
	it('reads the palette tokens from the site css', () => {
		const tokens = palette(':root { --bg: #04110a; --glow: rgba(110, 255, 190, 0.55); --pixel: "VT323"; --s: #fff; }');
		expect(tokens).toEqual([
			{ name: '--bg', rgb: [4, 17, 10] },
			{ name: '--glow', rgb: [110, 255, 190] },
			{ name: '--s', rgb: [255, 255, 255] }
		]);
		expect(palette().some((t) => t.name === '--cool-c')).toBe(true);
	});

	it('names a colour by its token, a near one with ~, a far one not at all', () => {
		const tokens = [{ name: '--cool-c', rgb: [111, 155, 255] as [number, number, number] }];
		expect(nearest([111, 155, 255], tokens)).toBe('--cool-c');
		expect(nearest([120, 150, 250], tokens)).toBe('~--cool-c');
		expect(nearest([255, 0, 0], tokens)).toBe('-');
	});

	it('counts the changed pixels and boxes them', () => {
		const a = picture(['kkkk', 'kkkk', 'kkkk'], C);
		const b = picture(['kkkk', 'kwwk', 'kkwk'], C);
		expect(changes(a, b, 24)).toEqual({ changed: 3, box: { x: 1, y: 1, width: 2, height: 2 } });
		expect(changes(a, a, 24)).toEqual({ changed: 0, box: null });
	});

	it('scales up by whole pixels and counts colours by share', () => {
		const p = picture(['kb'], C);
		const big = scaleUp(p, 2);
		expect([big.width, big.height]).toEqual([4, 2]);
		expect([...big.data.subarray(8, 12)]).toEqual([111, 155, 255, 255]);
		expect(colourCounts(picture(['kkkb'], C), { x: 0, y: 0, width: 4, height: 1 })).toEqual([
			{ rgb: [0, 0, 0], share: 0.75 },
			{ rgb: [111, 155, 255], share: 0.25 }
		]);
	});
});
