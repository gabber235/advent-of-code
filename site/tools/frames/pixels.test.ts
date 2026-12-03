import { describe, expect, it } from 'vitest';
import { decode, diffPicture, difference, encode, hardEdges, ink, shiftedDifference, type Picture } from './pixels.ts';

const BG = [4, 20, 12];
/** A picture painted by `paint(x, y)`, which returns a colour or null for the background. */
function picture(width: number, height: number, paint: (x: number, y: number) => number[] | null): Picture {
	const data = new Uint8Array(width * height * 4);
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const c = paint(x, y) ?? BG;
			data.set([c[0], c[1], c[2], 255], (y * width + x) * 4);
		}
	return { width, height, data };
}

describe('ink', () => {
	it('measures a few marks in an empty box as sparse, and a full one as full', () => {
		const dots = ink(picture(240, 160, (x, y) => ((x - 30) ** 2 + (y - 30) ** 2 < 16 || (x - 200) ** 2 + (y - 120) ** 2 < 16 ? [200, 255, 200] : null)));
		expect(dots.occupied).toBeLessThan(0.06);
		const text = ink(picture(240, 160, (x, y) => ((x + y) % 3 === 0 && y > 10 && y < 150 ? [200, 255, 200] : null)));
		expect(text.occupied).toBeGreaterThan(0.8);
	});

	it('sees a thin column', () => {
		const column = ink(picture(240, 160, (x, y) => (x > 100 && x < 130 && y > 10 && y < 150 && (x + y) % 2 === 0 ? [200, 255, 200] : null)));
		expect(column.columns).toBeLessThanOrEqual(3 / 12);
		expect(column.rows).toBeGreaterThan(0.8);
	});
});

describe('hardEdges', () => {
	/** A bright line at x = 50 with a glow that fades over `fade` px, cut at `cut` px from the line. */
	const glow = (fade: number, cut: number) =>
		picture(100, 60, (x) => {
			const d = Math.abs(x - 50);
			if (d <= 1) return [255, 226, 122];
			if (d > cut) return null;
			const k = Math.max(0, 1 - d / fade);
			return [BG[0] + 150 * k, BG[1] + 130 * k, BG[2] + 70 * k];
		});

	it('finds a glow cut off by a straight edge', () => {
		const found = hardEdges(glow(30, 12));
		expect(found.length).toBeGreaterThanOrEqual(100);
		expect(found.edges.every((e) => e.vertical)).toBe(true);
	});

	it('lets a glow that fades out, a flat filled box and a thin border pass', () => {
		expect(hardEdges(glow(12, 40)).length).toBe(0);
		const box = picture(100, 60, (x, y) => (x > 20 && x < 80 && y > 10 && y < 50 ? (x === 50 ? [255, 255, 255] : [30, 60, 40]) : null));
		expect(hardEdges(box).length).toBe(0);
		const border = picture(100, 60, (x, y) => (x === 10 || x === 90 ? [80, 140, 100] : x === 50 && y > 20 && y < 40 ? [255, 255, 255] : null));
		expect(hardEdges(border).length).toBe(0);
	});
});

describe('difference and diffPicture', () => {
	it('counts changed pixels and paints them', () => {
		const a = picture(10, 10, () => null);
		const b = picture(10, 10, (x, y) => (x < 5 && y < 2 ? [255, 255, 255] : null));
		expect(difference(a, b)).toBeCloseTo(0.1);
		const d = diffPicture(a, b);
		expect([...d.data.slice(0, 3)]).toEqual([255, 40, 220]);
		expect(d.data[(5 * 10 + 5) * 4]).toBeLessThan(20);
	});

	it('sees the same picture moved a few px as the same', () => {
		const a = picture(40, 30, (x, y) => (x > 10 && x < 20 && y > 8 && y < 20 ? [255, 255, 255] : null));
		const b = picture(40, 30, (x, y) => (x > 12 && x < 22 && y > 7 && y < 19 ? [255, 255, 255] : null));
		expect(difference(a, b)).toBeGreaterThan(0.02);
		expect(shiftedDifference(a, b)).toEqual({ diff: 0, dx: 2, dy: -1 });
	});

	it('round trips through PNG', () => {
		const a = picture(3, 2, (x) => (x === 1 ? [10, 200, 30] : null));
		expect(decode(encode(a))).toEqual(a);
	});
});
