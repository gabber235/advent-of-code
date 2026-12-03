import { describe, expect, it } from 'vitest';
import { extrasFrom, emblemLayers, type Emblem } from './extras';

const component = () => Promise.resolve({ default: () => null });

describe('extrasFrom', () => {
	const extras = extrasFrom({
		components: {
			'/src/extras/2026/1/Replay.svelte': component,
			'/src/extras/2026/1/Unwrap.svelte': component,
			'/src/extras/2026/2/Replay.svelte': component
		},
		emblems: {
			'/src/extras/2026/1/emblem.json': { size: 2, palette: { a: '--cool-a' }, frames: [['a.', '.a']] }
		}
	});

	it('finds every extra a day has', () => {
		const day = extras(2026, 1);
		expect(day.replay).toBeTypeOf('function');
		expect(day.unwrap).toBeTypeOf('function');
		expect(day.emblem?.size).toBe(2);
	});

	it('leaves out the extras a day does not have', () => {
		const day = extras(2026, 2);
		expect(day.replay).toBeTypeOf('function');
		expect(day.unwrap).toBeUndefined();
		expect(day.emblem).toBeUndefined();
	});

	it('gives nothing for a day without a folder', () => {
		expect(extras(2025, 7)).toEqual({});
	});
});

describe('emblemLayers', () => {
	const emblem: Emblem = {
		size: 3,
		palette: { a: '--cool-a', w: '--warm-a' },
		frames: [
			['a..', '.w.', '..a'],
			['..a', '.w.', 'a..']
		],
		fps: 4
	};

	it('draws one path of unit squares per colour, in palette order', () => {
		expect(emblemLayers(emblem, 0)).toEqual([
			{ color: 'var(--cool-a)', d: 'M0 0h1v1h-1zM2 2h1v1h-1z' },
			{ color: 'var(--warm-a)', d: 'M1 1h1v1h-1z' }
		]);
	});

	it('draws the frame asked for, wrapping around', () => {
		expect(emblemLayers(emblem, 3)[0].d).toBe('M2 0h1v1h-1zM0 2h1v1h-1z');
	});

	it('skips colours a frame does not use', () => {
		const lone: Emblem = { size: 1, palette: { a: '--cool-a', w: '--warm-a' }, frames: [['w']] };
		expect(emblemLayers(lone, 0)).toEqual([{ color: 'var(--warm-a)', d: 'M0 0h1v1h-1z' }]);
	});
});
