import type { Emblem } from './extras.js';

/**
 * What `/kit/emblem` draws: each emblem at the sizes the site shows it (and its own pixel grid at 1x
 * and 2x), next to the other emblems of its year, so makers and critics can check one that has no
 * results and no scene yet (the emblem postmortem of 2026 day 4, recommendation 3).
 */
export interface EmblemSize {
	px: number;
	/** Where the site draws it at this size. */
	use: string;
	/** Drawn as on the comic page: `panel` with the panel's glow, `seal` tilted with its outline. */
	look: 'plain' | 'panel' | 'seal';
}

export function emblemSizes(emblem: Pick<Emblem, 'size'>): EmblemSize[] {
	return [
		{ px: emblem.size, use: '1x, one pixel a cell', look: 'plain' },
		{ px: emblem.size * 2, use: '2x', look: 'plain' },
		{ px: 36, use: 'day page header', look: 'plain' },
		{ px: 40, use: 'smallest read', look: 'plain' },
		{ px: 48, use: 'seal on a panel caption', look: 'seal' },
		{ px: 96, use: 'comic panel', look: 'panel' }
	];
}

export interface PreviewDay {
	year: number;
	day: number;
	emblem: Emblem;
}

/**
 * The emblems to preview (`?year=` and `?day=` narrow them; none given is every one) and, for each
 * year among them, every emblem of that year in day order, to set them beside.
 */
export function emblemPreview(all: readonly PreviewDay[], year: string | null, day: string | null) {
	const sorted = [...all].sort((a, b) => a.year - b.year || a.day - b.day);
	const shown = sorted.filter((d) => (!year || String(d.year) === year) && (!day || String(d.day) === day));
	const years = [...new Set(shown.map((d) => d.year))];
	return { shown, peers: new Map(years.map((y) => [y, sorted.filter((d) => d.year === y)])) };
}
