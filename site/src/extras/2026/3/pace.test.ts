import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stageSchedule } from '#lib/replay/stage/pace.js';
import { phaseStarts, scriptFor, type StageStep } from '#lib/replay/stage/stage.js';
import type { Trace } from '#lib/replay/timeline/trace.js';
import { paceOf } from './pace';
import scripts from './staging';

const dir = import.meta.dirname;
const traces = readdirSync(dir)
	.filter((f) => /^trace-.+\.json$/.test(f))
	.map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Trace<Record<string, unknown>>);

/** Every traced version of every input, joined into one run as the replay plays it. */
const runs = traces.flatMap((trace) =>
	[...new Set(trace.runs.map((r) => r.version))].map((version) => ({
		name: `${trace.input} v${version}`,
		version,
		steps: trace.runs
			.filter((r) => r.version === version)
			.sort((a, b) => a.part - b.part)
			.flatMap((r) => r.steps.map((s): StageStep => ({ part: r.part, line: s.line, data: s.data })))
	}))
);

describe('the pace of every input', () => {
	it.each(runs.map((r) => [r.name, r] as const))('%s plays inside the minute', (_, run) => {
		const plan = stageSchedule(scriptFor(scripts, run.version), run.steps, paceOf);
		expect(plan.total).toBeLessThanOrEqual(60_000);
	});

	it.each(runs.map((r) => [r.name, r] as const))('%s gives every statement of a square a small part’s time', (_, run) => {
		const script = scriptFor(scripts, run.version);
		const plan = stageSchedule(script, run.steps, paceOf);
		const starts = phaseStarts(script, run.steps);
		const squares = script.phases.map((p, i) => (/squares/.test(p.title) ? i : -1)).filter((i) => i >= 0);
		// Inside a squares chapter only the trees counted one step each (a run of sameness) may rush.
		run.steps.forEach((s, i) => {
			const chapter = starts.findLastIndex((at) => at !== null && at <= i);
			if (!squares.includes(chapter) || s.data.batch === true) return;
			expect(plan.durations[i], `step ${i} on line ${s.line}`).toBeGreaterThanOrEqual(200);
		});
	});
});
