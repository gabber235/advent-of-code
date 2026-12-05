import type { Attachment } from 'svelte/attachments';
import { prefersReducedMotion } from 'svelte/motion';
import { frozen } from '../mark/clock.svelte';
import { pageDeepLink } from './deepLink';
import type { Timing } from './schedule';

export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8] as const;

/** A frame clock: `requestAnimationFrame` in the browser, or a fake in tests. */
export interface Frames {
	request(callback: (now: number) => void): number;
	cancel(id: number): void;
}

export interface PlayerOptions {
	/** The speeds the speed control steps through; 1 must be among them. */
	speeds?: readonly number[];
	/** Whether the reader asked for calm motion; read the media query by default. */
	reduced?: () => boolean;
	/** The frame clock; `null` drives the player only through `advance`, as tests do. */
	frames?: Frames | null;
	/**
	 * A step to open on, paused: every run loaded shows it until the reader plays or steps. Read from
	 * the page's `?step=N` by default (see `deepLink.ts`).
	 */
	start?: number | null;
}

export type KeyAction = { type: 'toggle' } | { type: 'step'; by: number } | { type: 'start' } | { type: 'end' };

export interface KeyLike {
	key: string;
	shiftKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	altKey?: boolean;
	target?: unknown;
}

const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * What a key does to a replay: space plays or pauses, arrows step (ten with shift), Home and End jump.
 * Shortcuts with modifiers stay with the browser, form fields keep their keys (the scrub bar moves on
 * its own arrows), and a focused button keeps its space.
 */
export function keyAction(event: KeyLike): KeyAction | null {
	if (event.metaKey || event.ctrlKey || event.altKey) return null;
	const tag = (event.target as { tagName?: string } | null | undefined)?.tagName;
	if (tag && FIELDS.has(tag)) return null;
	switch (event.key) {
		case ' ':
			return tag === 'BUTTON' ? null : { type: 'toggle' };
		case 'ArrowRight':
			return { type: 'step', by: event.shiftKey ? 10 : 1 };
		case 'ArrowLeft':
			return { type: 'step', by: event.shiftKey ? -10 : -1 };
		case 'Home':
			return { type: 'start' };
		case 'End':
			return { type: 'end' };
		default:
			return null;
	}
}

const browserFrames: Frames | null =
	typeof requestAnimationFrame === 'undefined'
		? null
		: { request: (cb) => requestAnimationFrame(cb), cancel: (id) => cancelAnimationFrame(id) };

/**
 * The timeline of a replay: which step shows, and whether it plays by itself. Each step stays for
 * its time in the loaded schedule, divided by the speed. Under reduced motion it never starts by
 * itself; play, step and scrub still work. A deep link (`?step=N`) opens every run on that step,
 * paused, until the reader plays or steps.
 */
export class Player {
	index = $state(0);
	playing = $state(false);
	speed = $state(1);
	loop = $state(false);
	/** Time spent on the current step so far, in ms at 1x; lets a replay ease within a step. */
	elapsed = $state(0);
	#schedule = $state.raw<Timing>({ durations: [], starts: [], total: 0 });
	readonly speeds: readonly number[];
	#reduced: () => boolean;
	#frames: Frames | null;
	#frame = 0;
	#last = 0;
	#start: number | null;

	constructor(options: PlayerOptions = {}) {
		this.speeds = options.speeds ?? SPEEDS;
		this.#reduced = options.reduced ?? (() => prefersReducedMotion.current);
		this.#frames = options.frames === undefined ? browserFrames : options.frames;
		this.#start = options.start === undefined ? pageDeepLink().step : options.start;
	}

	get count() {
		return this.#schedule.durations.length;
	}

	get schedule(): Timing {
		return this.#schedule;
	}

	get atEnd() {
		return this.index >= this.count - 1;
	}

	/** How far through the current step, from 0 to 1; while the page is frozen, the frozen time into it. */
	get progress() {
		const d = this.#schedule.durations[this.index];
		const elapsed = typeof frozen.time === 'number' ? frozen.time : this.elapsed;
		return d ? Math.min(1, elapsed / d) : 1;
	}

	/** Shows a new run from its first step (or the deep link's); keeps playing if it was. */
	load(schedule: Timing) {
		this.#schedule = schedule;
		this.elapsed = 0;
		if (this.#start === null) this.index = 0;
		else {
			this.pause();
			this.seek(this.#start);
		}
		if (this.count === 0) this.pause();
	}

	/** Starts playing unless the reader asked for calm motion or a deep link holds a step. */
	autoplay() {
		if (!this.#reduced() && this.#start === null) this.play();
	}

	play() {
		this.#start = null;
		if (this.count === 0) return;
		if (this.atEnd && !this.playing) this.seek(0);
		if (this.playing) return;
		this.playing = true;
		if (this.#frames) {
			this.#last = performance.now();
			this.#frame = this.#frames.request(this.#tick);
		}
	}

	pause() {
		this.playing = false;
		this.#frames?.cancel(this.#frame);
	}

	toggle() {
		if (this.playing) this.pause();
		else this.play();
	}

	/** Moves by `by` steps and pauses, as a reader stepping by hand. */
	step(by: number) {
		this.#start = null;
		this.pause();
		this.seek(this.index + by);
	}

	/**
	 * The transport's forward button. Paused, it steps one on, as `step(1)`. Playing, it jumps to the
	 * start of the next section (`sections`: step indices, such as a staged replay's chapter starts)
	 * and keeps playing; past the last section it goes to the last step.
	 */
	forward(sections: readonly number[] = []) {
		if (!this.playing) return this.step(1);
		this.#start = null;
		const next = [...sections].sort((a, b) => a - b).find((s) => s > this.index);
		this.seek(next ?? this.count - 1);
	}

	/**
	 * The transport's back button, the mirror of `forward`. Paused, it steps one back. Playing, it jumps
	 * to the start of the section the step shown is in, or the one before when it already stands on a
	 * section's start, and keeps playing; before the first section it goes to the first step.
	 */
	back(sections: readonly number[] = []) {
		if (!this.playing) return this.step(-1);
		this.#start = null;
		const before = [...sections].sort((a, b) => a - b).filter((s) => s < this.index);
		this.seek(before.at(-1) ?? 0);
	}

	seek(index: number) {
		this.index = Math.max(0, Math.min(this.count - 1, Math.round(index)));
		this.elapsed = 0;
	}

	faster(by: number) {
		const at = this.speeds.findIndex((s) => s >= this.speed);
		const from = at === -1 ? this.speeds.length - 1 : at;
		this.speed = this.speeds[Math.max(0, Math.min(this.speeds.length - 1, from + by))];
	}

	/** Lets `ms` of wall time pass while playing. */
	advance(ms: number) {
		if (!this.playing || this.#schedule.total <= 0) return;
		let left = this.elapsed + ms * this.speed;
		let index = this.index;
		const { durations } = this.#schedule;
		while (left >= durations[index]) {
			left -= durations[index];
			if (index >= durations.length - 1) {
				if (!this.loop) {
					this.index = index;
					this.elapsed = durations[index];
					this.pause();
					return;
				}
				index = 0;
			} else index++;
		}
		this.index = index;
		this.elapsed = left;
	}

	key(event: KeyLike & { preventDefault(): void }) {
		const action = keyAction(event);
		if (!action) return;
		event.preventDefault();
		if (action.type === 'toggle') this.toggle();
		else if (action.type === 'step') this.step(action.by);
		else if (action.type === 'start') this.step(-this.count);
		else this.step(this.count);
	}

	/**
	 * Keys while the replay has focus: `<div tabindex="0" {@attach player.keys}>`. Keys a control
	 * inside already handled (the input switch's arrows) are left alone.
	 */
	keys: Attachment<HTMLElement> = (node) => {
		const listener = (event: KeyboardEvent) => {
			if (!event.defaultPrevented) this.key(event);
		};
		node.addEventListener('keydown', listener);
		return () => node.removeEventListener('keydown', listener);
	};

	#tick = (now: number) => {
		if (!this.playing) return;
		// A frozen page holds its step: time passing while frozen is not played.
		if (frozen.time === null) this.advance(now - this.#last);
		this.#last = now;
		if (this.playing) this.#frame = this.#frames!.request(this.#tick);
	};
}
