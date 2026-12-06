/**
 * `extras pace <year>/<day>`: how long each replay run lasts and how it is paced, per input and
 * version, chapter by chapter, with the kit's pace rules checked (the numbers `pace.test.ts` prints with
 * `PACE_REPORT=1`, for one day). Also the run length behind `extras frames --for run`.
 */
import type { PacedRun } from './pace-runs.ts';
import { SITE } from './serve.ts';
import { withSiteModule } from './vite.ts';

/** A day's runs, from pace-runs.ts loaded through Vite; cached per day for the life of the process. */
const cache = new Map<string, Promise<PacedRun[]>>();
export function runsOf(day: string): Promise<PacedRun[]> {
	let runs = cache.get(day);
	if (!runs) {
		runs = withSiteModule<typeof import('./pace-runs.ts'), PacedRun[]>('tools/extras/pace-runs.ts', (mod) => mod.pacedRuns(day, SITE));
		cache.set(day, runs);
	}
	return runs;
}

/** `2026/3`, `/2026/3` or `/2026/3?input=mine` as `2026/3`, or null for a page that is not a day. */
export function dayOf(path: string): string | null {
	const match = /^\/?(\d{4})\/(\d{1,2})(?:[/?#]|$)/.exec(path);
	return match ? `${match[1]}/${Number(match[2])}` : null;
}

/** The inputs a day has traces for, in play order (`example-1`, ..., `mine`). */
export async function inputsOf(day: string): Promise<string[]> {
	return [...new Set((await runsOf(day)).map((r) => r.input))];
}

/** The versions a day has traces for, in order. */
export async function versionsOf(day: string): Promise<number[]> {
	return [...new Set((await runsOf(day)).map((r) => r.version))].sort((a, b) => a - b);
}

/**
 * The run a day page plays: its `input` (default the first traced one) at its `version`, or without
 * `version` the one the page opens on (the code panel's fastest version, or the newest traced one when
 * that was not traced), as the page picks it.
 */
export async function runOf(path: string): Promise<PacedRun> {
	const day = dayOf(path);
	if (!day) throw new Error(`--for run needs a day page such as /2026/3, got ${path}`);
	const params = new URL(path, 'http://x').searchParams;
	const input = params.get('input');
	const version = params.get('version');
	const runs = await runsOf(day);
	const ofInput = runs.filter((r) => input === null || r.input === input);
	if (!ofInput.length) throw new Error(`no trace for input ${input} on ${day}; there are ${[...new Set(runs.map((r) => r.input))].join(', ')}`);
	const first = ofInput.filter((r) => r.input === ofInput[0].input);
	const run = version === null ? (first.find((r) => r.opens) ?? first.at(-1)) : first.find((r) => r.version === Number(version));
	if (!run) throw new Error(`no traced version ${version} for ${first[0].input} on ${day}; there are ${first.map((r) => `v${r.version}`).join(', ')}`);
	return run;
}

/** How long a page's replay plays at 1x, in ms (see `runOf`). */
export const runLength = async (path: string): Promise<number> => (await runOf(path)).total;

const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const ms = (v: number | null) => (v === null ? '-' : String(Math.round(v)));

export function paceLines(day: string, runs: readonly PacedRun[]): string[] {
	const lines = [
		`${day}: ${runs.length} runs, 1x speed; the rules: at most 60 s, every step shown at least 50 ms, no jump to fast`,
		'(opens) marks the version the page plays without ?version=; open another with ?version=N',
		''
	];
	for (const run of runs) {
		const fails = run.problems.filter((p) => p.level === 'fail');
		const notes = run.problems.filter((p) => p.level === 'note');
		const verdict = fails.length ? `FAILS: ${fails.map((p) => p.message).join('; ')}` : 'ok';
		lines.push(`${run.input} v${run.version}${run.opens ? ' (opens)' : ''}  ${sec(run.total)}  ${run.steps} steps, ${run.merged} merged  ${verdict}${notes.length ? `  (note: ${notes.map((p) => p.message).join('; ')})` : ''}`);
		const width = Math.max(7, ...run.chapters.map((c) => c.title.length));
		lines.push(`  ${'chapter'.padEnd(width)}  ${'step'.padStart(5)}  ${'starts'.padStart(7)}  ${'lasts'.padStart(7)}  ${'steps'.padStart(5)}  ${'merged'.padStart(6)}  ${'held'.padStart(4)}  ms per step (fastest, median, slowest)`);
		for (const c of run.chapters) {
			lines.push(`  ${c.title.padEnd(width)}  ${String(c.step).padStart(5)}  ${sec(c.at).padStart(7)}  ${sec(c.length).padStart(7)}  ${String(c.steps).padStart(5)}  ${String(c.merged).padStart(6)}  ${String(c.held).padStart(4)}  ${ms(c.fastest)}, ${ms(c.median)}, ${ms(c.slowest)}`);
		}
		lines.push('');
	}
	return lines;
}

export const PACE_USAGE = `extras pace <year>/<day> [--input <name>] [--json]
  every replay run of the day (each traced input and version): its length, steps, merged steps and the
  pace rules, then each chapter's start, length and step times`;

export async function paceMain(argv: string[]): Promise<void> {
	const [target, ...rest] = argv;
	const day = target ? dayOf(target) : null;
	if (!day) throw new Error(`which day? such as 2026/3\n\n${PACE_USAGE}`);
	let input: string | null = null;
	let json = false;
	for (let i = 0; i < rest.length; i++) {
		if (rest[i] === '--json') json = true;
		else if (rest[i] === '--input') input = rest[++i] ?? null;
		else throw new Error(`unexpected ${rest[i]}\n\n${PACE_USAGE}`);
	}
	const runs = (await runsOf(day)).filter((r) => input === null || r.input === input);
	if (!runs.length) throw new Error(`no run of ${day}${input ? ` for input ${input}` : ''}`);
	process.stdout.write(json ? JSON.stringify(runs, null, '\t') + '\n' : paceLines(day, runs).join('\n'));
	if (runs.some((r) => r.problems.some((p) => p.level === 'fail'))) process.exitCode = 1;
}
