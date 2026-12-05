import { describe, expect, it } from 'vitest';
import { keyAction, Player } from './player.svelte';
import { schedule } from './schedule';

const run = (n: number, base = 100) => schedule(Array.from({ length: n }, (_, i) => ({ line: 1, data: i })), { base });

function player(n = 5, options: ConstructorParameters<typeof Player>[0] = {}) {
	const p = new Player({ frames: null, ...options });
	p.load(run(n));
	return p;
}

describe('Player', () => {
	it('starts paused on the first step', () => {
		const p = player();
		expect(p.index).toBe(0);
		expect(p.playing).toBe(false);
		expect(p.count).toBe(5);
	});

	it('moves through the schedule while playing', () => {
		const p = player();
		p.play();
		p.advance(99);
		expect(p.index).toBe(0);
		p.advance(1);
		expect(p.index).toBe(1);
		p.advance(250);
		expect(p.index).toBe(3);
	});

	it('forward, paused: steps one on and stays paused', () => {
		const p = player(10);
		p.forward([0, 4, 8]);
		expect(p.index).toBe(1);
		expect(p.playing).toBe(false);
	});

	it('forward, playing: jumps to the next section start and plays on; past the last, to the last step', () => {
		const p = player(10);
		p.play();
		p.advance(150);
		expect(p.index).toBe(1);
		p.forward([0, 4, 8]);
		expect(p.index).toBe(4);
		expect(p.playing).toBe(true);
		expect(p.elapsed).toBe(0);
		p.forward([0, 4, 8]);
		expect(p.index).toBe(8);
		p.forward([0, 4, 8]);
		expect(p.index).toBe(9);
		expect(p.playing).toBe(true);
	});

	it('back, paused: steps one back and stays paused', () => {
		const p = player(10);
		p.seek(6);
		p.back([0, 4, 8]);
		expect(p.index).toBe(5);
		expect(p.playing).toBe(false);
	});

	it('back, playing: jumps to the start of its section, or the one before from a start, and plays on', () => {
		const p = player(10);
		p.play();
		p.seek(6);
		p.back([0, 4, 8]);
		expect(p.index).toBe(4);
		expect(p.playing).toBe(true);
		p.back([0, 4, 8]);
		expect(p.index).toBe(0);
		expect(p.playing).toBe(true);
	});

	it('does not move while paused', () => {
		const p = player();
		p.advance(1000);
		expect(p.index).toBe(0);
	});

	it('plays faster at a higher speed', () => {
		const p = player();
		p.speed = 2;
		p.play();
		p.advance(100);
		expect(p.index).toBe(2);
	});

	it('stops on the last step at the end', () => {
		const p = player();
		p.play();
		p.advance(10_000);
		expect(p.index).toBe(4);
		expect(p.playing).toBe(false);
	});

	it('wraps to the start when looping, after the last step has had its time', () => {
		const p = player(3);
		p.loop = true;
		p.play();
		p.advance(250);
		expect(p.index).toBe(2);
		p.advance(50);
		expect(p.index).toBe(0);
		expect(p.playing).toBe(true);
	});

	it('restarts from the beginning when played at the end', () => {
		const p = player();
		p.seek(4);
		p.play();
		expect(p.index).toBe(0);
		expect(p.playing).toBe(true);
	});

	it('steps by hand, pausing and clamping', () => {
		const p = player();
		p.play();
		p.step(2);
		expect(p.index).toBe(2);
		expect(p.playing).toBe(false);
		p.step(-10);
		expect(p.index).toBe(0);
		p.step(10);
		expect(p.index).toBe(4);
	});

	it('seeks within bounds and starts the step fresh', () => {
		const p = player();
		p.play();
		p.advance(50);
		p.seek(2);
		p.advance(99);
		expect(p.index).toBe(2);
		p.seek(-3);
		expect(p.index).toBe(0);
		p.seek(99);
		expect(p.index).toBe(4);
	});

	it('changes speed along its list of speeds', () => {
		const p = player(5, { speeds: [0.25, 1, 4] });
		expect(p.speed).toBe(1);
		p.faster(1);
		expect(p.speed).toBe(4);
		p.faster(1);
		expect(p.speed).toBe(4);
		p.faster(-5);
		expect(p.speed).toBe(0.25);
	});

	it('autoplays unless motion is reduced', () => {
		const calm = player(5, { reduced: () => true });
		calm.autoplay();
		expect(calm.playing).toBe(false);
		calm.play();
		expect(calm.playing).toBe(true);

		const lively = player(5, { reduced: () => false });
		lively.autoplay();
		expect(lively.playing).toBe(true);
	});

	it('starts a newly loaded run at its first step', () => {
		const p = player();
		p.seek(3);
		p.load(run(2));
		expect(p.index).toBe(0);
		expect(p.count).toBe(2);
	});

	it('applies keys', () => {
		const p = player();
		const key = (k: string, shiftKey = false) => p.key({ key: k, shiftKey, preventDefault() {} });
		key('ArrowRight');
		expect(p.index).toBe(1);
		key('End');
		expect(p.index).toBe(4);
		key('Home');
		expect(p.index).toBe(0);
		key(' ');
		expect(p.playing).toBe(true);
		key(' ');
		expect(p.playing).toBe(false);
	});
});

describe('keyAction', () => {
	const ev = (key: string, extra: Partial<{ shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: unknown }> = {}) => ({
		key,
		...extra
	});

	it('maps space, arrows, home and end', () => {
		expect(keyAction(ev(' '))).toEqual({ type: 'toggle' });
		expect(keyAction(ev('ArrowRight'))).toEqual({ type: 'step', by: 1 });
		expect(keyAction(ev('ArrowLeft'))).toEqual({ type: 'step', by: -1 });
		expect(keyAction(ev('ArrowRight', { shiftKey: true }))).toEqual({ type: 'step', by: 10 });
		expect(keyAction(ev('Home'))).toEqual({ type: 'start' });
		expect(keyAction(ev('End'))).toEqual({ type: 'end' });
	});

	it('leaves unrelated keys and shortcuts with modifiers alone', () => {
		expect(keyAction(ev('a'))).toBeNull();
		expect(keyAction(ev('ArrowRight', { metaKey: true }))).toBeNull();
		expect(keyAction(ev(' ', { ctrlKey: true }))).toBeNull();
	});

	it('leaves keys to form fields, and space to a focused button', () => {
		expect(keyAction(ev('ArrowRight', { target: { tagName: 'INPUT' } }))).toBeNull();
		expect(keyAction(ev(' ', { target: { tagName: 'BUTTON' } }))).toBeNull();
		expect(keyAction(ev('ArrowRight', { target: { tagName: 'BUTTON' } }))).toEqual({ type: 'step', by: 1 });
	});
});
