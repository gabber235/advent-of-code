/**
 * A frame clock for marks that move on their own between replay steps (particles, a blinking cursor) and
 * for demos. It ticks on animation frames while mounted; under reduced motion it holds still at `still`.
 *
 * The page has one frozen time, `frozen`. While it is a number, every motion on the page stands at that
 * many ms since it started: every `Clock`, every `Transit`, the `Player`'s step progress, and (through
 * `installFreeze`) every CSS animation and transition. The root layout installs `window.frames` when the
 * URL has `?frames`, so a capture tool can step frames; see docs/extras/tools.md.
 */
import { tick } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';

export interface Frozen {
	time: number | null;
}

/** The page's frozen time: `null` while everything runs on the frame clock. */
export const frozen: Frozen = $state({ time: null });

export class Clock {
	/** Ms since the clock started (or `still` under reduced motion). */
	#now = $state(0);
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
		if (typeof frozen.time === 'number') return frozen.time;
		return prefersReducedMotion.current ? this.#still : this.#now;
	}
}

/** The part of a Web Animation the freeze touches. */
export interface Steppable {
	readonly playState: string;
	pause(): void;
	currentTime: CSSNumberish | null;
}

/** What `window.frames` offers a capture tool. */
export interface FreezeHook {
	/**
	 * Freezes every motion at `t` ms since it started, or lets everything run again with `null`.
	 * Resolves once the page has updated to it (the next paint, such as a screenshot, shows it). It
	 * does not wait for an animation frame, so it works while a tool holds the page's timers.
	 */
	freeze(t: number | null): Promise<void>;
	/** The frozen time, or `null` while running. */
	readonly time: number | null;
}

interface Host {
	getAnimations(): Steppable[];
	/** Resolves once state changes reached the page. */
	settle(): Promise<void>;
}

/**
 * The freeze hook. Each `freeze(t)` pauses the animations on the page and sets each to `t` (clamped by
 * the browser to the animation's own length), so animations started after an earlier freeze are
 * caught too. An animation that had already finished when the hook first saw it (an entrance long
 * done, kept by `fill: forwards`) is left alone, so a capture does not replay the whole page.
 * Unfreezing lets the clocks run again; paused animations stay where they are, as a capture never
 * needs them to resume.
 */
export function createFreeze(host: Host): FreezeHook {
	const seen = new WeakSet<Steppable>();
	const done = new WeakSet<Steppable>();
	return {
		async freeze(t) {
			frozen.time = t === null ? null : Math.max(0, t);
			if (t !== null) {
				for (const animation of host.getAnimations()) {
					if (!seen.has(animation)) {
						seen.add(animation);
						if (animation.playState === 'finished') done.add(animation);
					}
					if (done.has(animation)) continue;
					animation.pause();
					animation.currentTime = Math.max(0, t);
				}
			}
			await host.settle();
		},
		get time() {
			return frozen.time;
		}
	};
}

/** Puts the hook on `window.frames` (the root layout does this only under `?frames`). */
export function installFreeze(): FreezeHook {
	const frames = createFreeze({
		getAnimations: () => document.getAnimations(),
		settle: tick
	});
	Object.defineProperty(window, 'frames', { value: frames, configurable: true });
	return frames;
}
