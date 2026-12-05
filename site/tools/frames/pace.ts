/**
 * `extras-frames pace <year>/<day>`: how long each replay run lasts and how it is paced, per input and
 * version, chapter by chapter, with the kit's pace rules checked (the numbers `pace.test.ts` prints with
 * `PACE_REPORT=1`, for one day). Also the run length behind `--for run`.
 */
import { join } from 'node:path';
import type { PacedRun } from './pace-runs.ts';
import { SITE } from './serve.ts';

/**
 * A day's runs, from pace-runs.ts loaded through a short lived Vite server, which resolves `#lib` and
 * `import.meta.glob` as the site's build does. Cached per day for the life of the process.
 */
const cache = new Map<string, Promise<PacedRun[]>>();
export function runsOf(day: string): Promise<PacedRun[]> {
	let runs = cache.get(day);
	if (!runs) {
		runs = (async () => {
			const { createServer } = await import('vite');
			const server = await createServer({ root: SITE, configFile: join(SITE, 'vite.config.ts'), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
			try {
				const mod = (await server.ssrLoadModule(join(SITE, 'tools/frames/pace-runs.ts'))) as typeof import('./pace-runs.ts');
				return await mod.pacedRuns(day);
			} finally {
				await server.close();
			}
		})();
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

/** How long a page's replay plays at 1x, in ms: its `input` (default the first one), first version. */
export async function runLength(path: string): Promise<number> {
	const day = dayOf(path);
	if (!day) throw new Error(`--for run needs a day page such as /2026/3, got ${path}`);
	const input = new URL(path, 'http://x').searchParams.get('input');
	const runs = await runsOf(day);
	const run = runs.find((r) => input === null || r.input === input);
	if (!run) throw new Error(`no trace for input ${input} on ${day}; there are ${[...new Set(runs.map((r) => r.input))].join(', ')}`);
	return run.total;
}

const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const ms = (v: number | null) => (v === null ? '-' : String(Math.round(v)));

export function paceLines(day: string, runs: readonly PacedRun[]): string[] {
	const lines = [`${day}: ${runs.length} runs, 1x speed; the rules: at most 60 s, every step shown at least 50 ms, no jump to fast`, ''];
	for (const run of runs) {
		const fails = run.problems.filter((p) => p.level === 'fail');
		const notes = run.problems.filter((p) => p.level === 'note');
		const verdict = fails.length ? `FAILS: ${fails.map((p) => p.message).join('; ')}` : 'ok';
		lines.push(`${run.input} v${run.version}  ${sec(run.total)}  ${run.steps} steps, ${run.cut} cut  ${verdict}${notes.length ? `  (note: ${notes.map((p) => p.message).join('; ')})` : ''}`);
		const width = Math.max(7, ...run.chapters.map((c) => c.title.length));
		lines.push(`  ${'chapter'.padEnd(width)}  ${'step'.padStart(5)}  ${'starts'.padStart(7)}  ${'lasts'.padStart(7)}  ${'steps'.padStart(5)}  ${'cut'.padStart(4)}  ${'held'.padStart(4)}  ms per step (fastest, median, slowest)`);
		for (const c of run.chapters) {
			lines.push(`  ${c.title.padEnd(width)}  ${String(c.step).padStart(5)}  ${sec(c.at).padStart(7)}  ${sec(c.length).padStart(7)}  ${String(c.steps).padStart(5)}  ${String(c.cut).padStart(4)}  ${String(c.held).padStart(4)}  ${ms(c.fastest)}, ${ms(c.median)}, ${ms(c.slowest)}`);
		}
		lines.push('');
	}
	return lines;
}

export const PACE_USAGE = `extras-frames pace <year>/<day> [--input <name>] [--json]
  every replay run of the day (each traced input and version): its length, steps, cuts and the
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
