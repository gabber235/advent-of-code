/**
 * Several runs in one call: every path, once per `--inputs` input and `--versions` version, one after
 * another, each into its own folder, and a `summary.txt` that says how each went. A long batch then
 * needs no polling: start it in the background, wait for it to exit, read the summary.
 */
import { join } from 'node:path';
import { slug, type Options } from './args.ts';
import type { Judged } from './judge.ts';
import { grouped, SEVERITIES } from './report.ts';

/** A page path with one query parameter set (`input`, `version`). */
export function withParam(path: string, name: string, value: string): string {
	const url = new URL(path, 'http://x');
	url.searchParams.set(name, value);
	return `${url.pathname}${url.search.replace(/=(&|$)/g, '$1')}${url.hash}`;
}

export const withInput = (path: string, input: string) => withParam(path, 'input', input);

/** Every page of the call, in order: each path, once per input, each of those once per version. */
export function targets(paths: readonly string[], inputs: readonly string[] | null, versions: readonly number[] | null = null): string[] {
	const byInput = paths.flatMap((path) => (inputs ? inputs.map((input) => withInput(path, input)) : [path]));
	return byInput.flatMap((path) => (versions ? versions.map((v) => withParam(path, 'version', String(v))) : [path]));
}

/** The folder of one run: the call's own for a single run, else one per page inside it. */
export function runOut(options: Pick<Options, 'out' | 'mode'>, target: string, count: number): string {
	return count === 1 ? options.out : join(options.out, `${slug(target)}-${options.mode}`);
}

export interface RunResult {
	target: string;
	out: string;
	ms: number;
	judged: Judged[];
	error: string | null;
}

const duration = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`);

/** One line per pass: its findings by severity and when the picture last changed. */
function passSummary(j: Judged): string {
	const lines = grouped(j.findings);
	const counts = SEVERITIES.map((s) => [s, lines.filter((f) => f.severity === s).length] as const).filter(([, n]) => n > 0);
	const findings = counts.length ? counts.map(([s, n]) => `${n} ${s}`).join(', ') : 'no findings';
	const still = j.stillMovingAt ? (j.stillMovingAt.length ? ', STILL MOVES under reduced motion' : ', still under reduced motion') : '';
	const end = j.motionEndsAt !== null && !j.stillMovingAt ? `, last change ${j.motionEndsAt} ms` : '';
	return `${j.pass}: ${findings}${end}${still}`;
}

export function summaryLines(mode: string, results: readonly RunResult[]): string[] {
	const failed = results.filter((r) => r.error);
	const total = results.reduce((s, r) => s + r.ms, 0);
	const lines = [`extras frames ${mode}: ${results.length} run${results.length === 1 ? '' : 's'}, ${results.length - failed.length} done, ${failed.length} failed, ${duration(total)}`, ''];
	for (const r of results) {
		lines.push(`${r.error ? 'FAILED' : 'done  '}  ${r.target}  (${duration(r.ms)})`);
		if (r.error) lines.push(`        ${r.error.split('\n')[0]}`);
		for (const j of r.judged) lines.push(`        ${passSummary(j)}`);
		if (!r.error) lines.push(`        ${join(r.out, 'report.txt')}`);
	}
	return lines;
}
