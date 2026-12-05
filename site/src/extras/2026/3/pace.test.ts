import { describe, expect, it } from 'vitest';
import { stageSchedule } from '#lib/replay/stage/pace.js';
import { forVersion, type StageStep } from '#lib/replay/stage/stage.js';
import scripts, { FEATURE_MIN, RAMP_SHAPE, featureTurn, pace } from './staging';
import { FEATURES, featured, sweepTurns } from './survey';

/**
 * Every run as the kit's schedule plays it, with the day's pace hint: each lands at about 30 to 60 s
 * (the developer's budget, `example-16` included), long stretches run as speed ramps (slow in, fast
 * middle, slow out), and only a few sweeps per part play square by square, each turn readable.
 * `PACE_REPORT=1` prints each run's numbers for the plan's Pace table.
 */
interface Run {
	version: number;
	part: number;
	steps: { line: number; data: Record<string, unknown> }[];
}
const traces = import.meta.glob<{ input: string; runs: Run[] }>('./trace-*.json', { eager: true, import: 'default' });

const played = Object.values(traces).flatMap((t) =>
	[1, 2].flatMap((version) => {
		const runs = t.runs.filter((r) => r.version === version).sort((a, b) => a.part - b.part);
		if (!runs.length) return [];
		const steps: StageStep[] = runs.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data })));
		const plan = stageSchedule(forVersion(scripts, version), steps, pace);
		const hints = pace(steps);
		const shown = featured(steps);
		const ordinary = plan.durations.filter((_, i) => !hints.hold?.(steps[i], i) && plan.durations[i] < 2400);
		return [{ name: `${t.input} v${version}`, input: t.input, steps, plan, ordinary, shown }];
	})
);

describe('the pace of every run', () => {
	if (process.env.PACE_REPORT) {
		const rows = played.map(({ name, steps, plan, ordinary, shown }) => {
			const feat = [...shown].reduce((s, i) => s + plan.durations[i], 0);
			return `${name.padEnd(16)} ${String(steps.length).padStart(4)} steps  total ${(plan.total / 1000).toFixed(1).padStart(5)} s  fastest ${Math.round(Math.min(...ordinary))} ms  featured ${shown.size} ${(feat / 1000).toFixed(1)} s`;
		});
		console.log(rows.sort().join('\n'));
	}

	for (const { name, steps, plan, ordinary, shown } of played) {
		it(`${name}: lands at about 30 to 60 s, ramps no faster than their floor, featured sweeps readable`, () => {
			expect(plan.total).toBeLessThanOrEqual(60_000);
			expect(plan.total).toBeGreaterThanOrEqual(30_000);
			expect(Math.min(...ordinary)).toBeGreaterThanOrEqual(Math.min(RAMP_SHAPE.floor, 40) - 1e-9);
			for (const part of new Set(steps.map((s) => s.part))) expect([...shown].filter((i) => steps[i].part === part).length).toBeLessThanOrEqual(FEATURES);
			for (const i of shown) {
				const { order, sweep } = steps[i].data;
				if (!Array.isArray(order)) continue;
				const turns = sweepTurns(order.length, Array.isArray(sweep) ? sweep.length : 0);
				// The frame spends 88% of the step on its squares.
				expect((plan.durations[i] * 0.88) / turns).toBeGreaterThanOrEqual(FEATURE_MIN - 1);
			}
		});
	}

	it('a run with sweeps keeps at least one in full on each part that has them', () => {
		for (const { steps, shown } of played) {
			for (const part of new Set(steps.filter((s) => 'sweep' in s.data).map((s) => s.part))) {
				expect([...shown].some((i) => steps[i].part === part)).toBe(true);
			}
		}
	});

	it('a featured turn never drops under its floor, and a short sweep keeps its slowest turn', () => {
		expect(featureTurn(2)).toBe(200);
		expect(featureTurn(1000)).toBe(FEATURE_MIN);
	});

	it('a ramp slows down at both ends of a stretch: example-16 v1 parses slow, fast, slow', () => {
		const run = played.find((p) => p.name === 'example-16 v1')!;
		const parse = run.steps.map((s, i) => ({ s, i })).filter(({ s }) => 'grid' in s.data).map(({ i }) => run.plan.durations[i]);
		const middle = parse[Math.floor(parse.length / 2)];
		expect(middle).toBeCloseTo(RAMP_SHAPE.floor, 0);
		expect(parse[1]).toBeGreaterThan(middle * 3);
		expect(parse.at(-1)!).toBeGreaterThan(middle * 3);
	});
});
