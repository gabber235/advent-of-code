import { describe, expect, it } from 'vitest';
import { linksReplay, readDeepLink } from './deepLink';
import { Player } from './player.svelte';
import type { Timing } from './schedule';

const run = (n: number): Timing => {
	const durations = Array.from({ length: n }, () => 100);
	return { durations, starts: durations.map((_, i) => i * 100), total: n * 100 };
};

describe('readDeepLink', () => {
	it('reads a step, an input and a version', () => {
		expect(readDeepLink('?step=12&input=mine')).toEqual({ step: 12, input: 'mine', version: null });
		expect(readDeepLink('?input=example-2&version=2')).toEqual({ step: null, input: 'example-2', version: 2 });
	});

	it('ignores what is not a step, a known input or a version number', () => {
		expect(readDeepLink('?step=-3&input=yours&version=v2')).toEqual({ step: null, input: null, version: null });
		expect(readDeepLink('?step=two')).toEqual({ step: null, input: null, version: null });
		expect(readDeepLink('')).toEqual({ step: null, input: null, version: null });
	});

	it('says whether a link names the replay', () => {
		expect(linksReplay(readDeepLink('?version=1'))).toBe(true);
		expect(linksReplay(readDeepLink('?frames'))).toBe(false);
	});
});

describe('a player opened on a deep link', () => {
	it('shows the step, paused, on every run it loads', () => {
		const player = new Player({ frames: null, reduced: () => false, start: 7 });
		player.load(run(20));
		player.autoplay();
		expect(player.index).toBe(7);
		expect(player.playing).toBe(false);
		player.load(run(5));
		expect(player.index).toBe(4);
	});

	it('lets go once the reader plays or steps', () => {
		const player = new Player({ frames: null, reduced: () => false, start: 7 });
		player.load(run(20));
		player.step(1);
		expect(player.index).toBe(8);
		player.load(run(20));
		expect(player.index).toBe(0);
		player.autoplay();
		expect(player.playing).toBe(true);
	});
});
