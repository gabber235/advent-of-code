/**
 * The pure parts of the link card recorder (`cards.ts`): which frozen times to film, where the loop
 * starts, which files a recording depends on, and which colours the frame takes from the scene.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FPS = 15;
export const STEP = 1000 / FPS;

/** The frozen times of one loop of `length` ms, a frame every `STEP`. */
export function loopTimes(length: number): number[] {
	return Array.from({ length: Math.max(1, Math.round(length / STEP)) }, (_, i) => Math.round(i * STEP));
}

/**
 * The frame the card's loop (idle, then hover) starts on: the idle loop's `STILL`, so a viewer that
 * shows only the first frame shows the scene's rest picture.
 */
export function startFrame(still: number, idleFrames: number): number {
	return ((Math.round(still / STEP) % idleFrames) + idleFrames) % idleFrames;
}

/** `frames` turned so `start` comes first. */
export const rotate = <T>(frames: readonly T[], start: number): T[] => [...frames.slice(start), ...frames.slice(0, start)];

/** A scene tone's Aurora token (AsciiGrid's `t-<tone>` classes). */
export const TONE_TOKENS: Record<string, string> = {
	text: '--text',
	dim: '--dim',
	line: '--line',
	cool: '--cool-a',
	mid: '--cool-mid',
	ice: '--cool-b',
	warm: '--warm-a',
	hot: '--warm-b',
	red: '--red-a',
	rose: '--red-b',
	deep: '--cool-c',
	violet: '--violet-a',
	orchid: '--violet-b',
	spark: '--spark'
};

/** Tokens that carry no hue of the scene's own: text, the dim greens, the background, the one white. */
const NEUTRAL = new Set(['--text', '--dim', '--line', '--bg', '--spark']);

/** Glyphs drawn per token, in the scene's top and bottom halves, summed over every filmed frame. */
export interface Counts {
	top: Record<string, number>;
	bottom: Record<string, number>;
}

export const FALLBACK = { top: '--cool-mid', bottom: '--warm-a' };

/**
 * The frame's colours, top to bottom: the accent the scene draws most in its top half, and the one it
 * draws most in its bottom half (the next one when that is the top's). Neutral tokens never count.
 */
export function frameColours(counts: Counts): { top: string; bottom: string } {
	const ranked = (half: Record<string, number>) =>
		Object.entries(half)
			.filter(([token, n]) => !NEUTRAL.has(token) && n > 0)
			.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
			.map(([token]) => token);
	const top = ranked(counts.top)[0] ?? FALLBACK.top;
	const bottom = ranked(counts.bottom).find((token) => token !== top) ?? (top === FALLBACK.bottom ? FALLBACK.top : FALLBACK.bottom);
	return { top, bottom };
}

/** Adds one frame's counts into the running total. */
export function addCounts(total: Counts, frame: Counts) {
	for (const half of ['top', 'bottom'] as const) for (const [token, n] of Object.entries(frame[half])) total[half][token] = (total[half][token] ?? 0) + n;
}

/**
 * The files a day's recording depends on, from the site folder: the day's scene and the modules it
 * reaches in its folder, its emblem, the card and the parts that draw the scene and the emblem, and
 * the recorder's own source. Stats are not among them: the static layer is filmed on every build.
 */
export function inputs(site: string, year: number, day: number): string[] {
	const ts = (dir: string) =>
		readdirSync(join(site, dir))
			.filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
			.map((name) => join(dir, name));
	return [
		...ts(`src/extras/${year}/${day}`),
		`src/extras/${year}/${day}/emblem.json`,
		'src/lib/components/LinkCard.svelte',
		'src/lib/components/PanelScene.svelte',
		'src/lib/components/Emblem.svelte',
		'src/lib/replay/surface/AsciiGrid.svelte',
		'src/routes/card/[year]/[day]/+page.svelte',
		...ts('tools/cards')
	].sort();
}

/** The cache folder name of a day's recording: the day and a hash of every input's path and contents. */
export function cacheKey(site: string, year: number, day: number): string {
	const hash = createHash('sha1');
	for (const path of inputs(site, year, day)) {
		hash.update(path + '\0');
		try {
			hash.update(readFileSync(join(site, path)));
		} catch {
			hash.update('missing');
		}
		hash.update('\0');
	}
	return `${year}-${day}-${hash.digest('hex').slice(0, 16)}`;
}
