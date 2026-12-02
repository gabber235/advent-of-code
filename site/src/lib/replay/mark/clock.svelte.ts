/**
 * A frame clock for marks that move on their own between replay steps (particles, a blinking cursor) and
 * for demos. It ticks on animation frames while mounted; under reduced motion it holds still at `still`.
 * A gallery or a polish script can freeze every clock below it at one time with `freezeClocks`, so frames
 * can be stepped and captured.
 */
import { getContext, setContext } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';

const KEY = Symbol('replay-clock');

/** Set by a parent: while `time` is a number, every clock below reads it instead of the frame time. */
export interface Frozen {
	time: number | null;
}

export function freezeClocks(frozen: Frozen) {
	setContext(KEY, frozen);
}

export class Clock {
	/** Ms since the clock started (or `still` under reduced motion). */
	#now = $state(0);
	#frozen = getContext<Frozen | undefined>(KEY);
	#still: number;

	constructor({ still = 0 }: { still?: number } = {}) {
		this.#still = still;
		$effect(() => {
			if (prefersReducedMotion.current) return;
			let frame = 0;
			const start = performance.now();
			const tick = (now: number) => {
				// A frame's timestamp is when the frame began, which can be just before `start`.
				this.#now = Math.max(0, now - start);
				frame = requestAnimationFrame(tick);
			};
			frame = requestAnimationFrame(tick);
			return () => cancelAnimationFrame(frame);
		});
	}

	get now(): number {
		const frozen = this.#frozen?.time;
		if (typeof frozen === 'number') return frozen;
		return prefersReducedMotion.current ? this.#still : this.#now;
	}
}
