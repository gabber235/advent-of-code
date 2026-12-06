/**
 * A day's replay runs as the kit schedules them, for `extras pace` and `extras frames --for run`: the
 * same grouping and schedule as `src/extras/pace.test.ts` (every traced input and version, the day's
 * `staging.ts` script and pace hints). Loaded through Vite (`import.meta.glob`, `#lib`), so only
 * `pace.ts` loads it, through `withSiteModule`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fastestVersion } from '#lib/bench.js';
import { stageSchedule, type StagePace } from '#lib/replay/stage/pace.js';
import { forVersion, phaseStarts, type Scripts, type StageStep } from '#lib/replay/stage/stage.js';
import { paceProblems, type PaceProblem } from '#lib/replay/timeline/schedule.js';
import { selectRun, type Trace } from '#lib/replay/timeline/trace.js';

interface TraceRun {
	version: number;
	part: number;
	steps: { line: number; data: Record<string, unknown> }[];
}
interface Staged {
	default?: Scripts;
	pace?: StagePace;
}

export interface Chapter {
	title: string;
	/** Its first step and when that step starts, in ms at 1x. */
	step: number;
	at: number;
	/** How long it plays, in ms at 1x. */
	length: number;
	steps: number;
	/** Steps merged into a later step's beat (their result lands in it), and held. */
	merged: number;
	held: number;
	/** The shortest, middle and longest step that plays in it, in ms; null when none plays. */
	fastest: number | null;
	median: number | null;
	slowest: number | null;
}

export interface PacedRun {
	input: string;
	version: number;
	/** True for the version the day page plays when the link names none (see `opensOn`). */
	opens: boolean;
	steps: number;
	/** The whole run at 1x, in ms. */
	total: number;
	merged: number;
	problems: PaceProblem[];
	chapters: Chapter[];
}

const stagings = import.meta.glob<Staged>('/src/extras/*/*/staging.ts');
const traces = import.meta.glob<{ input: string; runs: TraceRun[] }>('/src/extras/*/*/trace-*.json', { import: 'default' });

/** Every `<year>/<day>` with a staged replay. */
export const stagedDays = () => Object.keys(stagings).map((p) => p.split('/').slice(3, 5).join('/'));

/**
 * The version the day page's code panel opens on: its first solution's fastest version, from the
 * benchmark results (`results/<year>/dayNN.json`), or null without results. The replay plays the
 * traces of that version, or the newest traced one when that version was not traced (`selectRun`).
 */
function opensOn(day: string, site: string): number | null {
	const [year, d] = day.split('/');
	try {
		const result = JSON.parse(readFileSync(join(site, '..', 'results', year, `day${d.padStart(2, '0')}.json`), 'utf8'));
		return fastestVersion(result.solutions[0].versions);
	} catch {
		return null;
	}
}

/** Every run of `day`; `site` is the site folder, for the results file. */
export async function pacedRuns(day: string, site: string): Promise<PacedRun[]> {
	const shown = opensOn(day, site);
	const load = stagings[`/src/extras/${day}/staging.ts`];
	if (!load) throw new Error(`no src/extras/${day}/staging.ts; staged replays: ${stagedDays().join(', ') || 'none'}`);
	const mod = await load();
	if (!mod.default) throw new Error(`src/extras/${day}/staging.ts exports no default script`);
	const files = Object.entries(traces).filter(([p]) => p.startsWith(`/src/extras/${day}/`));
	const runs: PacedRun[] = [];
	for (const [, read] of files) {
		const trace = await read();
		// The page plays the runs of the version its first part's `selectRun` picks for the shown version.
		const firstPart = Math.min(...trace.runs.map((r) => r.part));
		const played = selectRun(trace as unknown as Trace<unknown>, { part: firstPart, version: shown })?.version;
		for (const version of [...new Set(trace.runs.map((r) => r.version))].sort((a, b) => a - b)) {
			const parts = trace.runs.filter((r) => r.version === version).sort((a, b) => a.part - b.part);
			const steps: StageStep[] = parts.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data })));
			const script = forVersion(mod.default, version);
			const plan = stageSchedule(script, steps, mod.pace ?? {}, { version });
			const starts = phaseStarts(script, steps);
			const opened = starts.map((step, i) => ({ step, title: script.phases[i].title })).filter((c): c is { step: number; title: string } => c.step !== null).sort((a, b) => a.step - b.step);
			const chapters = opened.map(({ step, title }, k) => {
				const end = opened[k + 1]?.step ?? steps.length;
				const plays: number[] = [];
				let merged = 0;
				let held = 0;
				for (let i = step; i < end; i++) {
					if (plan.merged[i]) merged++;
					else if (plan.held[i]) held++;
					else plays.push(plan.durations[i]);
				}
				plays.sort((a, b) => a - b);
				const at = plan.starts[step] ?? 0;
				const next = end < steps.length ? plan.starts[end] : plan.total;
				return { title, step, at, length: next - at, steps: end - step, merged, held, fastest: plays[0] ?? null, median: plays.length ? plays[Math.floor(plays.length / 2)] : null, slowest: plays.at(-1) ?? null };
			});
			runs.push({ input: trace.input, version, opens: version === played, steps: steps.length, total: plan.total, merged: plan.merged.filter(Boolean).length, problems: paceProblems(plan), chapters });
		}
	}
	const order = (input: string) => (input === 'mine' ? Infinity : Number(input.replace(/\D/g, '')) || 0);
	return runs.sort((a, b) => order(a.input) - order(b.input) || a.version - b.version);
}
