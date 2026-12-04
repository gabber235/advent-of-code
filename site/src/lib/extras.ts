import type { Component } from 'svelte';
import type { CodeLink } from './replay/index.js';

/**
 * A day's extras, made by the agents in `docs/extras/`: a replay, an unwrap and an emblem, each in
 * `src/extras/<year>/<day>/`. A day has any of them or none; the page falls back to its defaults.
 * Components load lazily so a day page only fetches its own; emblems are small and come eagerly so
 * the calendar doors prerender with them.
 */

/** A pixel picture on a square grid: `.` is empty, every other character a palette key. */
export interface Emblem {
	size: number;
	/** Palette key to an Aurora CSS token, such as `--cool-a`. */
	palette: Record<string, string>;
	/** One frame, or a few for a small loop on hover; the first is the still. */
	frames: string[][];
	fps?: number;
}

export type ReplayProps = { link: CodeLink };
export type UnwrapProps = {
	opening: boolean;
	onopened: () => void;
	/** Called when the code behind should start powering on; without a call it powers on at `onopened`. */
	onreveal?: () => void;
};
type Loader<P extends Record<string, unknown>> = () => Promise<{ default: Component<P> }>;

export interface DayExtras {
	replay?: Loader<ReplayProps>;
	unwrap?: Loader<UnwrapProps>;
	emblem?: Emblem;
}

type Modules = {
	components: Record<string, () => Promise<unknown>>;
	emblems: Record<string, unknown>;
};

/** Looks extras up in glob maps keyed by `/src/extras/<year>/<day>/<file>`. */
export function extrasFrom({ components, emblems }: Modules): (year: number, day: number) => DayExtras {
	return (year, day) => {
		const at = (file: string) => `/src/extras/${year}/${day}/${file}`;
		const found: DayExtras = {};
		const replay = components[at('Replay.svelte')];
		const unwrap = components[at('Unwrap.svelte')];
		const emblem = emblems[at('emblem.json')];
		if (replay) found.replay = replay as Loader<ReplayProps>;
		if (unwrap) found.unwrap = unwrap as Loader<UnwrapProps>;
		if (emblem) found.emblem = emblem as Emblem;
		return found;
	};
}

export const extras = extrasFrom({
	components: import.meta.glob('/src/extras/*/*/{Replay,Unwrap}.svelte'),
	emblems: import.meta.glob('/src/extras/*/*/emblem.json', { eager: true, import: 'default' })
});

/** One SVG path of unit squares per colour for a frame (wrapping around), in palette order. */
export function emblemLayers(emblem: Emblem, frame: number): { color: string; d: string }[] {
	const rows = emblem.frames[frame % emblem.frames.length];
	return Object.entries(emblem.palette)
		.map(([key, token]) => ({
			color: `var(${token})`,
			d: rows.flatMap((row, y) => [...row].map((cell, x) => (cell === key ? `M${x} ${y}h1v1h-1z` : ''))).join('')
		}))
		.filter((layer) => layer.d);
}
