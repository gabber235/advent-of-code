/**
 * A beat for the structural parts' demos: `beat.i` counts up every `ms` while the demo is on screen,
 * wrapping at `count`. Demos only; a real replay is driven by its Player.
 *
 * It is a count of time since the beat started, like `Clock.now`, so the page's frozen time (the
 * freeze hook, see mark/clock.svelte.ts) holds it too: frozen at `t`, it shows the beat it would show
 * `t` ms after the start.
 */
import { frozen } from '../mark/clock.svelte';

export class Beat {
	#i = $state(0);
	#count: number;
	#ms: number;

	constructor(count: number, ms: number) {
		this.#count = count;
		this.#ms = ms;
		$effect(() => {
			const start = performance.now();
			// The k-th tick fires near k * ms, a little early or late; half a beat of slack keeps it on k.
			const id = setInterval(() => (this.#i = this.#at(performance.now() - start + ms / 2)), ms);
			return () => clearInterval(id);
		});
	}

	#at(t: number): number {
		return Math.floor(Math.max(0, t) / this.#ms) % this.#count;
	}

	get i(): number {
		return typeof frozen.time === 'number' ? this.#at(frozen.time) : this.#i;
	}
}
