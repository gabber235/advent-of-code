import { untrack } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';
import { frozen } from '../mark/clock.svelte';
import { DURATION } from './motion';
import { retargetSize, sizeAt, sizeMoving, stillSize, type SizeMove } from './size';

/**
 * A size that glides like a soft spring (see `size.ts`) whenever `read` gives a new one, for a part whose box grows
 * or shrinks with its content (a counter gaining a digit, a tree gaining a level). The first size is
 * taken as is; each later one starts a move from the size shown at that moment, so a change in the
 * middle of a move never jerks back. Under reduced motion it jumps. While the page is frozen (see
 * `frozen` in mark/clock), `value` is the frozen time into the latest move. Create it while a component
 * initialises; it stops with the component. `Grow` wraps it around measured content.
 */
export class SizeTween {
	#move: SizeMove = $state.raw(stillSize(0));
	#now = $state(0);
	#frame = 0;

	/** `read` may give `null` while the size is not known yet (not measured); the first known size is taken as is. */
	/** `min`: a change smaller than this jumps (default half a px; a value in other units passes its own). */
	constructor(read: () => number | null, duration: () => number = () => DURATION.small * 2, { min }: { min?: number } = {}) {
		let started = false;
		$effect(() => {
			const next = read();
			if (next === null) return;
			untrack(() => {
				if (!started) {
					started = true;
					this.#move = stillSize(next);
					return;
				}
				const now = performance.now();
				this.#move = retargetSize(this.#move, next, now, duration(), {
					reduced: prefersReducedMotion.current,
					min
				});
				this.#now = now;
				cancelAnimationFrame(this.#frame);
				const tick = (t: number) => {
					this.#now = Math.max(t, this.#now);
					if (sizeMoving(this.#move, this.#now)) this.#frame = requestAnimationFrame(tick);
				};
				if (sizeMoving(this.#move, now)) this.#frame = requestAnimationFrame(tick);
			});
		});
		$effect(() => () => cancelAnimationFrame(this.#frame));
		const first = untrack(read);
		if (first !== null) {
			started = true;
			this.#move = stillSize(first);
		}
	}

	/** The size to draw now. */
	get value(): number {
		if (typeof frozen.time === 'number' && this.#move.ms > 0) return sizeAt(this.#move, this.#move.start + frozen.time);
		return sizeAt(this.#move, this.#now);
	}

	/** The size it is gliding to (or resting at). */
	get target(): number {
		return this.#move.to;
	}

	/** Whether it is between two sizes now. */
	get moving(): boolean {
		if (typeof frozen.time === 'number') return sizeMoving(this.#move, this.#move.start + frozen.time);
		return sizeMoving(this.#move, this.#now);
	}
}
