import { describe, expect, it } from 'vitest';
import { TITLE, titled } from './titled';

describe('titled', () => {
	it('puts the body under the title band', () => {
		const box = titled({ w: 300, h: 124 });
		expect(box.band).toBe(TITLE);
		expect(box.body).toEqual({ x: 0, y: TITLE, w: 300, h: 100 });
		expect(box.mid).toEqual({ x: 150, y: TITLE + 50 });
	});

	it('takes a band of its own height, and never a body below nothing', () => {
		expect(titled({ w: 100, h: 60 }, 22).mid.y).toBe(41);
		expect(titled({ w: 100, h: 10 }).body.h).toBe(0);
	});
});
