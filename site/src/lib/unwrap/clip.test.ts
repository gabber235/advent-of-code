import { describe, expect, it } from 'vitest';
import { polygonInsets } from './clip';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });

describe('polygonInsets', () => {
	const outer = box(0, 0, 200, 100);

	it('measures a slanted panel against the box inside it', () => {
		const path = 'polygon(10px 0px, 100% 6px, calc(100% - 12px) 100%, 0px calc(100% - 4px))';
		expect(polygonInsets(path, outer, box(0, 0, 200, 100))).toEqual({ t: 7, r: 13, b: 5, l: 11 });
	});

	it('cuts nothing from a box well inside the shape', () => {
		const path = 'polygon(10px 0px, 100% 6px, calc(100% - 12px) 100%, 0px calc(100% - 4px))';
		expect(polygonInsets(path, outer, box(20, 20, 100, 50))).toEqual({ t: 0, r: 0, b: 0, l: 0 });
	});

	it('reads percentages along their own side', () => {
		expect(polygonInsets('polygon(5% 0%, 100% 0%, 100% 90%, 0% 100%)', outer, outer)).toEqual({ t: 1, r: 1, b: 11, l: 11 });
	});

	it('gives up on anything but a four point polygon', () => {
		expect(polygonInsets('inset(0 0 0 0)', outer, outer)).toBeNull();
		expect(polygonInsets('polygon(0 0, 100% 0, 50% 100%)', outer, outer)).toBeNull();
	});
});
