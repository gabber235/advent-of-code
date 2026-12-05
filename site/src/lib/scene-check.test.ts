import { describe, expect, it } from 'vitest';
import type { Tone } from './replay/surface/ascii.js';
import { Canvas, type Grid, type PanelScene } from './scene.js';
import { captionProblems, fitProblems, flickerProblems, loopsOf, momentProblems, popProblems, seamProblems, shapeProblems, stillProblems, sweep, STEP } from './scene-check.js';

/** A one row scene drawn by `draw(t, canvas)`; hovering draws the same, so only idle matters. */
function scene(draw: (t: number, c: Canvas) => void, over: Partial<PanelScene> = {}): PanelScene {
	return {
		core: { cols: 12, rows: 3 },
		PERIOD: 1000,
		STILL: 100,
		HOVER: 1000,
		HOVER_STILL: 100,
		frame(t, grid) {
			const c = new Canvas(grid.cols, grid.rows);
			draw(t, c);
			return c.frame();
		},
		...over
	};
}
const grid: Grid = { cols: 12, rows: 3, core: { cols: 12, rows: 3 } };
const idle = (s: PanelScene) => sweep(loopsOf(s)[0], grid);
const rules = (problems: { rule: string }[]) => [...new Set(problems.map((p) => p.rule))];

describe('scene checks', () => {
	it('pass a scene whose lamp steps up in its own colour and whose crate slides over and back', () => {
		const s = scene((t, c) => {
			c.light(2, 1, 'o', Math.min(1, t / 600), 'red');
			c.sprite(Math.floor(Math.min(t, 1000 - t) / 62), 2, ['[3]'], 'ice');
		});
		expect([...flickerProblems(idle(s), 'idle'), ...popProblems(idle(s), 'idle')]).toEqual([]);
	});

	it('catch a loop whose end is not its start (the seam)', () => {
		const s = scene((t, c) => c.set(Math.floor(t / 100), 0, '*', 'warm'));
		expect(rules(seamProblems(s, grid))).toEqual(['seam']);
	});

	it('catch crates that blink off and on (2026 day 1)', () => {
		const s = scene((t, c) => {
			if (t < 400 || t >= 440) c.sprite(4, 1, ['[3]'], 'ice');
		});
		expect(rules(flickerProblems(idle(s), 'idle'))).toEqual(['vanish']);
	});

	it('let a crate that rocks a cell aside and back pass (anticipation)', () => {
		const s = scene((t, c) => c.sprite(t >= 400 && t < 440 ? 5 : 4, 1, ['[3]'], 'ice'));
		expect(flickerProblems(idle(s), 'idle')).toEqual([]);
	});

	it('catch a light that dims for a moment as the robot arrives (2026 day 2)', () => {
		const s = scene((t, c) => c.set(3, 1, 'o', t >= 400 && t < 520 ? 'mid' : 'hot'));
		expect(rules(flickerProblems(idle(s), 'idle'))).toEqual(['dip']);
	});

	it('catch a glow that changes hue: a violet waypoint flaring yellow (2026 day 2)', () => {
		const s = scene((t, c) => c.set(3, 1, 'v', t >= 400 && t < 700 ? 'warm' : 'violet'));
		expect(rules(flickerProblems(idle(s), 'idle'))).toEqual(['hue']);
	});

	it('catch a light that jumps from dim to its colour, and a crate that pops in', () => {
		const jump = scene((t, c) => c.set(3, 1, 'o', t >= 400 ? 'red' : 'dim'));
		expect(rules(popProblems(idle(jump), 'idle'))).toEqual(['jump']);
		const pop = scene((t, c) => {
			if (t >= 400) c.sprite(4, 1, ['[3]'], 'ice');
		});
		expect(popProblems(idle(pop), 'idle').map((p) => p.message)).toContain('idle: "[3]" pops in at (4, 1) at 400 ms');
	});

	it('let a beam that draws in a few cells a frame pass', () => {
		const s = scene((t, c) => {
			for (let x = 0; x < Math.min(12, Math.floor(t / STEP) * 3 - 60); x++) c.set(x, 0, '_', 'warm');
		});
		expect(popProblems(idle(s), 'idle').filter((p) => p.message.includes('pops in'))).toEqual([]);
	});

	it('catch a still that falls mid move (2026 day 4)', () => {
		const s = scene((t, c) => c.sprite(Math.floor(t / 40) % 9, 1, ['[3]'], 'ice'));
		expect(rules(stillProblems(s, grid))).toEqual(['still']);
	});

	it('catch bad moments, an unknown tone and a wrong size', () => {
		expect(rules(momentProblems(scene(() => {}, { STILL: 1000, HOVER: 0 })))).toEqual(['moments']);
		expect(rules(shapeProblems({ lines: ['ab'], tones: [['pink' as Tone]] }, { cols: 3, rows: 1, core: { cols: 3, rows: 1 } }))).toEqual(['shape', 'palette']);
	});

	it('measure the fit on a phone and the caption', () => {
		expect(fitProblems(scene(() => {}, { core: { cols: 21, rows: 14 } }), 'tall')).toEqual([]);
		expect(rules(fitProblems(scene(() => {}, { core: { cols: 30, rows: 14 } }), 'tall'))).toEqual(['fit']);
		expect(captionProblems('Perilous Pier', 'tall')).toEqual([]);
		expect(captionProblems('Fulminating Farmland', 'tall')).toEqual([]);
		expect(rules(captionProblems('The Fulminating Farmland', 'tall'))).toEqual(['caption']);
		expect(rules(captionProblems('Thunderstruck', 'tall'))).toEqual(['caption']);
		expect(captionProblems('Fulminating Farmland', 'wide')).toEqual([]);
	});
});
