import type { Component } from 'svelte';
import type { PanelSize } from './comic.js';
import type { CodeLink } from './replay/index.js';
import type { PanelScene } from './scene.js';

/**
 * A day's extras, made by the agents in `docs/extras/`: a replay, an unwrap, an emblem, and the comic
 * panel's hint and scene, each in `src/extras/<year>/<day>/`. A day has any of them or none; the page falls back
 * to its defaults. Components load lazily so a day page only fetches its own; emblems and panel hints
 * (and scenes) are small and come eagerly so the comic page prerenders with them.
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

/** How the day's panel sits on the year's comic page (`panel.json`); every field is optional. */
export interface PanelHint {
	/** How much room the panel asks for; `small` when absent. */
	size?: PanelSize;
	/** The puzzle's title, for the panel's caption. */
	title?: string;
}

export type ReplayProps = { link: CodeLink };
export type UnwrapProps = {
	opening: boolean;
	onopened: () => void;
	/** Called when the code behind should start powering on; without a call it powers on at `onopened`. */
	onreveal?: () => void;
	/** True when drawn small, in a panel of the year page's calendar: leave out tags and labels, keep the main action. */
	compact?: boolean;
};
type Loader<P extends Record<string, unknown>> = () => Promise<{ default: Component<P> }>;

export interface DayExtras {
	replay?: Loader<ReplayProps>;
	unwrap?: Loader<UnwrapProps>;
	emblem?: Emblem;
	panel?: PanelHint;
	/** The comic panel's scene, drawn in big ASCII type. */
	scene?: PanelScene;
}

type Modules = {
	components: Record<string, () => Promise<unknown>>;
	emblems: Record<string, unknown>;
	panels?: Record<string, unknown>;
	scenes?: Record<string, unknown>;
};

/** Looks extras up in glob maps keyed by `/src/extras/<year>/<day>/<file>`. */
export function extrasFrom({ components, emblems, panels = {}, scenes = {} }: Modules): (year: number, day: number) => DayExtras {
	return (year, day) => {
		const at = (file: string) => `/src/extras/${year}/${day}/${file}`;
		const found: DayExtras = {};
		const replay = components[at('Replay.svelte')];
		const unwrap = components[at('Unwrap.svelte')];
		const emblem = emblems[at('emblem.json')];
		if (replay) found.replay = replay as Loader<ReplayProps>;
		if (unwrap) found.unwrap = unwrap as Loader<UnwrapProps>;
		const panel = panels[at('panel.json')];
		if (emblem) found.emblem = emblem as Emblem;
		if (panel) found.panel = panel as PanelHint;
		const scene = scenes[at('scene.ts')];
		if (scene) found.scene = scene as PanelScene;
		return found;
	};
}

export const extras = extrasFrom({
	components: import.meta.glob('/src/extras/*/*/{Replay,Unwrap}.svelte'),
	emblems: import.meta.glob('/src/extras/*/*/emblem.json', { eager: true, import: 'default' }),
	panels: import.meta.glob('/src/extras/*/*/panel.json', { eager: true, import: 'default' }),
	scenes: import.meta.glob('/src/extras/*/*/scene.ts', { eager: true })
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
