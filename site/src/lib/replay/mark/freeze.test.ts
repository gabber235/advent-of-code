import { afterEach, describe, expect, it } from 'vitest';
import { createFreeze, frozen, type Steppable } from './clock.svelte';

class FakeAnimation implements Steppable {
	playState = 'running';
	paused = false;
	currentTime: CSSNumberish | null = 37;
	pause() {
		this.paused = true;
	}
}

function host(animations: FakeAnimation[]) {
	let settled = 0;
	return {
		getAnimations: () => animations,
		settle: async () => {
			settled++;
		},
		get settled() {
			return settled;
		}
	};
}

afterEach(() => {
	frozen.time = null;
});

describe('the freeze hook', () => {
	it('holds the page time and every running animation at t', async () => {
		const animations = [new FakeAnimation(), new FakeAnimation()];
		const h = host(animations);
		const hook = createFreeze(h);
		await hook.freeze(120);
		expect(frozen.time).toBe(120);
		expect(hook.time).toBe(120);
		expect(animations.every((a) => a.paused && a.currentTime === 120)).toBe(true);
		expect(h.settled).toBe(1);
	});

	it('catches animations that started after an earlier freeze', async () => {
		const animations = [new FakeAnimation()];
		const hook = createFreeze(host(animations));
		await hook.freeze(0);
		const late = new FakeAnimation();
		animations.push(late);
		await hook.freeze(80);
		expect(late.paused).toBe(true);
		expect(animations.map((a) => a.currentTime)).toEqual([80, 80]);
	});

	it('leaves animations that had finished before it first saw them', async () => {
		const entrance = new FakeAnimation();
		entrance.playState = 'finished';
		const running = new FakeAnimation();
		await createFreeze(host([entrance, running])).freeze(60);
		expect(entrance.paused).toBe(false);
		expect(entrance.currentTime).toBe(37);
		expect(running.currentTime).toBe(60);
	});

	it('never sets a negative time', async () => {
		const animation = new FakeAnimation();
		await createFreeze(host([animation])).freeze(-5);
		expect(frozen.time).toBe(0);
		expect(animation.currentTime).toBe(0);
	});

	it('lets the clocks run again and leaves animations where they stood', async () => {
		const animation = new FakeAnimation();
		const hook = createFreeze(host([animation]));
		await hook.freeze(200);
		await hook.freeze(null);
		expect(frozen.time).toBeNull();
		expect(animation.currentTime).toBe(200);
	});
});
