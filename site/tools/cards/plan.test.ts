import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { cacheKey, frameColours, inputs, loopTimes, rotate, startFrame } from './plan.ts';

const site = fileURLToPath(new URL('../..', import.meta.url));

describe('loopTimes', () => {
	it('films a loop at 15 frames a second', () => {
		expect(loopTimes(400)).toEqual([0, 67, 133, 200, 267, 333]);
	});
});

describe('startFrame', () => {
	it('starts on the idle loop frame nearest STILL', () => {
		expect(startFrame(7940, 148)).toBe(119);
		expect(startFrame(0, 10)).toBe(0);
	});

	it('wraps a STILL at the very end of the loop to the start', () => {
		expect(startFrame(1000, 15)).toBe(0);
	});
});

describe('rotate', () => {
	it('puts the start frame first and keeps the order', () => {
		expect(rotate(['a', 'b', 'c', 'd'], 2)).toEqual(['c', 'd', 'a', 'b']);
	});
});

describe('frameColours', () => {
	it('takes the top half’s and the bottom half’s most drawn accents, ignoring neutrals', () => {
		expect(frameColours({ top: { '--text': 900, '--cool-b': 40, '--warm-a': 10 }, bottom: { '--dim': 500, '--warm-b': 30, '--cool-b': 20 } })).toEqual({ top: '--cool-b', bottom: '--warm-b' });
	});

	it('takes the bottom half’s next accent when its first is the top’s', () => {
		expect(frameColours({ top: { '--warm-b': 40 }, bottom: { '--warm-b': 90, '--red-a': 5 } })).toEqual({ top: '--warm-b', bottom: '--red-a' });
	});

	it('falls back to the year’s accents when the scene draws none', () => {
		expect(frameColours({ top: { '--text': 10 }, bottom: {} })).toEqual({ top: '--cool-mid', bottom: '--warm-a' });
	});
});

describe('cacheKey', () => {
	it('depends on the day’s scene modules, its emblem, the card and the recorder', () => {
		const files = inputs(site, 2026, 1);
		expect(files).toContain('src/extras/2026/1/scene.ts');
		expect(files).toContain('src/extras/2026/1/world.ts');
		expect(files).toContain('src/extras/2026/1/emblem.json');
		expect(files).toContain('src/lib/components/LinkCard.svelte');
		expect(files).toContain('tools/cards/cards.ts');
		expect(files).not.toContain('src/extras/2026/1/heat.test.ts');
		expect(cacheKey(site, 2026, 1)).toMatch(/^2026-1-[0-9a-f]{16}$/);
		expect(cacheKey(site, 2026, 1)).not.toBe(cacheKey(site, 2026, 2).replace('2026-2', '2026-1'));
	});
});
