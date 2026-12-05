import { describe, expect, it } from 'vitest';
import type { PanelSize } from '#lib/comic.js';
import type { PanelHint } from '#lib/extras.js';
import type { PanelScene } from '#lib/scene.js';
import {
	captionProblems,
	fitProblems,
	flickerProblems,
	gridName,
	gridsOf,
	loopsOf,
	momentProblems,
	popProblems,
	seamProblems,
	shapeProblems,
	stillProblems,
	sweep,
	type Problem
} from '#lib/scene-check.js';

/**
 * The panel scene rules, for every day's scene (`#lib/scene-check.ts` has each check and where it came
 * from): its moments are valid, its loops have no seam, it lands big enough on a phone and a desktop,
 * its title fits the caption on a phone, every tone is an Aurora tone, nothing blinks off and on, no
 * glow dips or changes hue, nothing pops in, and each still is a held moment. A day is found by its
 * `scene.ts` and `panel.json`, so a new day gets every check with no extra work. `SCENE_REPORT=1`
 * prints every problem, known ones too.
 */

const SIZES: readonly PanelSize[] = ['small', 'wide', 'tall', 'splash'];

/**
 * Problems a day shipped with before its check existed, by day and rule, each with why it stays. A
 * day leaves this list when it is redrawn; a new day never joins it.
 */
const KNOWN: Record<string, Partial<Record<string, string>>> = {
	'2026/1': {
		hue: 'the hook and the picked crates flare warm to hot and back, along the old lamp ramp the craft guide allowed before the glow rule'
	},
	'2026/3': {
		hue: 'the struck pegs and the held square flare warm to hot and back, along the old lamp ramp',
		jump: "the frame's ice rope steps a row onto fog dashes of the same glyph, which reads as line to ice in one frame",
		vanish: 'fog dashes in row 4 drop out for two or three frames as the fog drifts',
		seam: 'the idle loop ends with the frame drawn and its first frame has none; the hover loop ends with a peg lit'
	},
	'2026/4': {
		hue: 'stamped ink and learned letters flash hot and settle to their own colour, along the old lamp ramp',
		jump: "an empty slot lights line straight to ice as it learns, and the hover's first chunk flashes dim straight to hot",
		vanish: 'a water ripple drops out for three frames at the panel edge'
	}
};

const scenes = import.meta.glob<PanelScene>('./*/*/scene.ts', { eager: true });
const panels = import.meta.glob<PanelHint>('./*/*/panel.json', { eager: true, import: 'default' });

const days = Object.entries(scenes).map(([path, scene]) => {
	const day = path.split('/').slice(1, 3).join('/');
	return { day, scene, panel: panels[`./${day}/panel.json`] };
});

/** Fails on the problems not known for this day, and prints all of them under `SCENE_REPORT`. */
function expectNone(day: string, what: string, problems: Problem[]) {
	if (process.env.SCENE_REPORT && problems.length) console.log(`${day} ${what}\n  ${problems.map((p) => `[${p.rule}] ${p.message}`).join('\n  ')}`);
	const known = KNOWN[day] ?? {};
	expect(problems.filter((p) => !known[p.rule]).map((p) => `[${p.rule}] ${p.message}`)).toEqual([]);
}

describe('every panel scene', () => {
	it('finds the scenes', () => expect(days.length).toBeGreaterThan(0));
	for (const { day, scene, panel } of days) {
		describe(day, () => {
			it('has a panel.json with a size and a title', () => {
				expect(panel, `${day}/panel.json`).toBeTruthy();
				expect(SIZES).toContain(panel.size);
				expect(typeof panel.title).toBe('string');
			});
			const size = panel?.size ?? 'small';
			it('has valid moments: positive loops, idle about 10 s at most, each still inside its loop', () => expectNone(day, 'moments', momentProblems(scene)));
			it('lands at 16 px or more on a phone and fits its size on a desktop', () => expectNone(day, 'fit', fitProblems(scene, size)));
			it('fits its title in the caption on a phone', () => expectNone(day, 'caption', captionProblems(panel?.title ?? '', size)));
			for (const grid of gridsOf(scene, size)) {
				describe(gridName(grid), () => {
					it('loops with no seam', () => expectNone(day, `seam ${gridName(grid)}`, seamProblems(scene, grid)));
					it('holds each still', () => expectNone(day, `still ${gridName(grid)}`, stillProblems(scene, grid)));
					for (const loop of loopsOf(scene)) {
						it(`${loop.name}: fills the grid in Aurora tones, nothing blinks, dips, changes hue or pops in`, () => {
							const frames = sweep(loop, grid);
							const label = `${loop.name} ${gridName(grid)}`;
							const shape = frames.flatMap((f) => shapeProblems(f, grid));
							expectNone(day, label, [...shape.slice(0, 4), ...flickerProblems(frames, label), ...popProblems(frames, label)]);
						});
					}
				});
			}
		});
	}
});
