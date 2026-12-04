import { describe, expect, it } from 'vitest';
import type { StageStep } from '#lib/replay/stage/stage.js';
import { LINES, survey, type Frame, type Lines } from './survey';

/**
 * Checks over the committed traces: what a viewer sees on every run, not only on hand made steps.
 * Every storyboard line lights on every example run, and the frame only ever rests on, or turns
 * between, squares the code tries.
 */
interface Run {
	version: number;
	part: number;
	steps: { line: number; data: Record<string, unknown> }[];
}
const traces = import.meta.glob<{ input: string; runs: Run[] }>('./trace-example-*.json', { eager: true, import: 'default' });

const storyboard = (l: Lines) =>
	[l.parse, l.find, l.tree, l.bound, l.zero, l.size, l.tilt, l.cross, l.tray, ...(l.adds ?? []), ...(l.points ?? []), ...(l.clamp ?? []), ...l.drive, l.inc, l.ret].filter(
		(n): n is number => n !== undefined
	);

/** One version of an input as the replay plays it: its parts joined. */
const played = Object.values(traces).flatMap((t) =>
	[1, 2].flatMap((version) => {
		const runs = t.runs.filter((r) => r.version === version).sort((a, b) => a.part - b.part);
		if (!runs.length) return [];
		const steps: StageStep[] = runs.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data })));
		return [{ name: `${t.input} v${version}`, version, runs, steps }];
	})
);

describe('the committed traces', () => {
	it('cover every example and version', () => {
		expect(played.length).toBeGreaterThanOrEqual(30);
	});

	for (const { name, version, runs } of played) {
		it(`${name}: every storyboard line lights on every part`, () => {
			for (const run of runs) {
				const lit = new Set(run.steps.map((s) => s.line));
				expect(storyboard(LINES[version][run.part]).filter((l) => !lit.has(l))).toEqual([]);
			}
		});
	}

	for (const { name, version, steps } of played) {
		if (!steps.some((s) => s.part === 2)) continue;
		it(`${name}: part 2's frame rests only on squares the code tries, and turns only between neighbouring tries of one size`, () => {
			const key = (f: Frame) => `${f.main},${f.cross}`;
			let before: ReturnType<typeof survey> | null = null;
			for (let i = 0; i < steps.length; i++) {
				if (steps[i].part !== 2) continue;
				const at = survey(steps, i, version);
				const was = before && before.tree === at.tree ? before : null;
				before = at;
				if (at.sweep !== null || at.done || !at.frame || !at.pin) continue;
				const size = at.frame.main + at.frame.cross;
				// The tries of this size on this tree: v1 every tilt, v2 its clamped fan.
				const tried = new Set<string>();
				if (version === 1) for (let m = 1; m <= size; m++) tried.add(key({ main: m, cross: size - m }));
				else if (at.fan && at.fan.lo !== null && at.fan.hi !== null) for (let r = at.fan.lo; r <= at.fan.hi; r++) tried.add(key({ main: size - r, cross: r }));
				else throw new Error(`step ${i}: v2 shows a frame before its fan is clamped`);
				expect(tried.has(key(at.frame)), `step ${i} rests on ${key(at.frame)}`).toBe(true);
				const from = was?.frame && !was.done && was.sweep === null ? was.frame : null;
				if (!from || key(from) === key(at.frame)) continue;
				// A turn from the last pose: the same size (v1 may swing over its own tries), or a v1 frame growing along its tilt.
				const fromSize = from.main + from.cross;
				if (fromSize === size) {
					const lo = Math.min(Math.atan2(from.cross, from.main), Math.atan2(at.frame.cross, at.frame.main));
					const hi = Math.max(Math.atan2(from.cross, from.main), Math.atan2(at.frame.cross, at.frame.main));
					for (let m = 0; m <= size; m++) {
						const f = version === 1 ? { main: m, cross: size - m } : { main: size - m, cross: m };
						const a = Math.atan2(f.cross, f.main);
						if (a > lo + 1e-9 && a < hi - 1e-9) expect(tried.has(key(f)), `step ${i} turns past ${key(f)}`).toBe(true);
					}
				} else {
					expect(Math.atan2(from.cross, from.main), `step ${i} changes size and tilt at once`).toBeCloseTo(Math.atan2(at.frame.cross, at.frame.main), 9);
				}
			}
		});
	}
});
