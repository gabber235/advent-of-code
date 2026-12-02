import { describe, expect, it } from 'vitest';
import { readDeepLink } from './deepLink';
import { Player } from './player.svelte';
import type { Schedule } from './schedule';

const run = (n: number): Schedule => {
	const durations = Array.from({ length: n }, () => 100);
	return { durations, starts: durations.map((_, i) => i * 100), total: n * 100 };
};

describe('readDeepLink', () => {
	it('reads a step and an input', () => {
		expect(readDeepLink('?step=12&input=mine')).toEqual({ step: 12, input: 'mine' });
	});

	it('ignores what is not a step or a known input', () => {
		expect(readDeepLink('?step=-3&input=yours')).toEqual({ step: null, input: null });
		expect(readDeepLink('?step=two')).toEqual({ step: null, input: null });
		expect(readDeepLink('')).toEqual({ step: null, input: null });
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
