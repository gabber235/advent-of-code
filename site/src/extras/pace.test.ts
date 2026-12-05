import { describe, expect, it } from 'vitest';
import { stageSchedule, type StagePace } from '#lib/replay/stage/pace.js';
import { forVersion, type Scripts, type StageStep } from '#lib/replay/stage/stage.js';
import { paceProblems } from '#lib/replay/timeline/schedule.js';

/**
 * The pace rules, for every staged replay on every traced input and version: at most 60 s, every step
 * visible, and no jump from slow to fast (the kit's `paceProblems`). A day is found by its
 * `staging.ts`, which exports its script (or one per version) as `default` and its pace hints, if any,
 * as `pace`. A short run is only noted. `PACE_REPORT=1` prints every run's length.
 */
interface Run {
	version: number;
	part: number;
	steps: { line: number; data: Record<string, unknown> }[];
}
interface Staged {
	default?: Scripts;
	pace?: StagePace;
}

/** Days whose replay still paces itself the old way; each moves onto rounds in its own change. */
const PENDING = new Set<string>([]);

const stagings = import.meta.glob<Staged>('./*/*/staging.ts', { eager: true });
const traces = import.meta.glob<{ input: string; runs: Run[] }>('./*/*/trace-*.json', { eager: true, import: 'default' });

const days = Object.entries(stagings).map(([path, mod]) => {
	const day = path.split('/').slice(1, 3).join('/');
	const runs = Object.entries(traces)
		.filter(([p]) => p.startsWith(`./${day}/`))
		.flatMap(([, t]) =>
			[...new Set(t.runs.map((r) => r.version))].sort().map((version) => {
				const parts = t.runs.filter((r) => r.version === version).sort((a, b) => a.part - b.part);
				const steps: StageStep[] = parts.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data })));
				return { name: `${t.input} v${version}`, version, steps };
			})
		);
	return { day, mod, runs };
});

describe('the pace of every replay', () => {
	for (const { day, mod, runs } of days) {
		describe.skipIf(PENDING.has(day))(day, () => {
			it('exports its script as default', () => expect(mod.default).toBeTruthy());
			for (const { name, version, steps } of runs) {
				it(`${name}: within 60 s, every step visible, no jump to fast`, () => {
					const plan = stageSchedule(forVersion(mod.default!, version), steps, mod.pace);
					const problems = paceProblems(plan);
					if (process.env.PACE_REPORT) console.log(`${day} ${name.padEnd(14)} ${String(steps.length).padStart(5)} steps ${(plan.total / 1000).toFixed(1).padStart(5)} s  cut ${plan.cut.filter(Boolean).length}  ${problems.map((p) => p.message).join('; ')}`);
					expect(problems.filter((p) => p.level === 'fail').map((p) => p.message)).toEqual([]);
				});
			}
		});
	}
});
