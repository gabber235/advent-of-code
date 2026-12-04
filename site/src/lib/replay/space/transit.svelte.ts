import { untrack } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';
import { frozen } from '../mark/clock.svelte';
import type { Tone } from '../surface/ascii';

/**
 * The move between two states of a part. Whenever `read` gives a new state (a different value, by
 * `Object.is`), `from` becomes the state shown before, `to` the new one, and `t` runs from 0 to 1 over
 * `duration` ms on the frame clock, so a part draws any moment of the change as a pure function of
 * (`from`, `to`, `t`). A change during a move starts the next move from the end of the last. Under
 * reduced motion `t` stays 1: the part shows its end state, still. While the page is frozen (see
 * `frozen` in mark/clock), `t` is the frozen time into the latest move. Create it while a component
 * initialises; it stops with the component.
 */
export class Transit<S> {
	from: S = $state.raw(undefined as S);
	to: S = $state.raw(undefined as S);
	#t = $state(1);
	#ms = $state(0);
	#frame = 0;

	get t(): number {
		if (typeof frozen.time !== 'number' || this.#ms <= 0) return this.#t;
		return Math.max(0, Math.min(1, frozen.time / this.#ms));
	}

	constructor(read: () => S, duration: () => number) {
		const first = untrack(read);
		this.from = first;
		this.to = first;
		let started = false;
		$effect(() => {
			const next = read();
			if (!started) {
				started = true;
				return;
			}
			// A read that gives the same value (its source changed, not the value) is no move.
			if (Object.is(next, untrack(() => this.to))) return;
			untrack(() => {
				this.from = this.to;
				this.to = next;
				cancelAnimationFrame(this.#frame);
				const ms = duration();
				if (prefersReducedMotion.current || ms <= 0) {
					this.#ms = 0;
					this.#t = 1;
					return;
				}
				this.#ms = ms;
				this.#t = 0;
				const start = performance.now();
				const tick = (now: number) => {
					this.#t = Math.max(0, Math.min(1, (now - start) / ms));
					if (this.#t < 1) this.#frame = requestAnimationFrame(tick);
				};
				this.#frame = requestAnimationFrame(tick);
			});
		});
		$effect(() => () => cancelAnimationFrame(this.#frame));
	}
}

/** The Aurora token a tone draws with (the same names AsciiGrid uses). */
export function toneVar(tone: Tone | undefined, fallback: Tone = 'text'): string {
	switch (tone ?? fallback) {
		case 'text':
			return 'var(--text)';
		case 'dim':
			return 'var(--dim)';
		case 'line':
			return 'var(--line)';
		case 'cool':
			return 'var(--cool-a)';
		case 'mid':
			return 'var(--cool-mid)';
		case 'ice':
			return 'var(--cool-b)';
		case 'warm':
			return 'var(--warm-a)';
		case 'hot':
			return 'var(--warm-b)';
		case 'red':
			return 'var(--red-a)';
		case 'rose':
			return 'var(--red-b)';
		case 'deep':
			return 'var(--cool-c)';
		case 'violet':
			return 'var(--violet-a)';
		case 'orchid':
			return 'var(--violet-b)';
		case 'spark':
			return 'var(--spark)';
	}
}

/** `a` to `b` at `t`, unclamped, so an overshooting ease can carry past `b`. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
