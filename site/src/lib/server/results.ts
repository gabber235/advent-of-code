import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export { formatDuration } from '#lib/format.js';

/**
 * Reads the benchmark results every year's harness writes to `results/<year>/dayNN.json` at the
 * repository root (see `aoc export` in 2026). The site knows nothing else about how a year runs.
 */

/** The newest results schema this site understands; a harness bumps it when a field changes meaning. */
const SCHEMA = 1;

export type PartNumber = 1 | 2;

export type PartResult = { part: PartNumber } & (
	| {
			status: 'timed';
			median_ns: number;
			p25_ns?: number;
			p75_ns?: number;
			min_ns?: number;
			max_ns?: number;
			runs?: number;
			alloc_bytes?: number | null;
			sections?: { name: string; share: number; calls_per_run: number }[];
			/** The 95% confidence interval of the median. */
			median_ci_ns?: [number, number];
			/** Run counts in equal buckets from the fastest run to the 99th percentile; `above` counts slower runs. */
			histogram?: { from_ns: number; to_ns: number; counts: number[]; above: number };
			/** Warm-up run times in order, averaged down to a few points. */
			warmup_ns?: number[];
	  }
	| { status: 'slow' }
	| { status: 'todo' }
	| { status: 'failed'; message: string }
);

export interface VersionResult {
	version: number;
	/** Path from the repository root. */
	source: string;
	parts: PartResult[];
}

interface SolutionResult {
	id: string;
	language: string;
	versions: VersionResult[];
}

interface DayResult {
	schema: number;
	year: number;
	day: number;
	run: { at: string; runtime: string };
	solutions: SolutionResult[];
}

export interface DaySummary {
	day: number;
	stars: number;
	/** Both parts of the fastest solution's newest version, or null unless both were timed. */
	totalNs: number | null;
	languages: string[];
}

export interface Year {
	year: number;
	days: DaySummary[];
}

export interface Version extends VersionResult {
	code: string;
}

export interface Solution {
	id: string;
	language: string;
	versions: Version[];
	/** Per part: how many times faster the newest version is than the first, when both were timed and differ. */
	speedup: Record<PartNumber, number | null>;
}

export interface Day {
	year: number;
	day: number;
	run: { at: string; runtime: string };
	solutions: Solution[];
	/** A stand-in page for the extras preview: the day has no results yet (`standin.ts`). */
	standin?: boolean;
}

const PARTS: PartNumber[] = [1, 2];

/** Puzzle days per year: 25 until 2024, 12 from 2025 on. */
export function daysIn(year: number): number {
	return year >= 2025 ? 12 : 25;
}

/** Every year with results under [root], newest first. */
export function years(root: string): number[] {
	const dir = join(root, 'results');
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((name) => /^\d{4}$/.test(name))
		.map(Number)
		.sort((a, b) => b - a);
}

export function loadYear(root: string, year: number): Year {
	const days = Array.from({ length: daysIn(year) }, (_, i) => summarize(i + 1, read(root, year, i + 1)));
	return { year, days };
}

export function loadDay(root: string, year: number, day: number): Day | null {
	const result = read(root, year, day);
	if (!result) return null;
	return {
		year,
		day,
		run: result.run,
		solutions: result.solutions.map((solution) => {
			const versions = [...solution.versions]
				.sort((a, b) => a.version - b.version)
				.map((v) => ({ ...v, code: readSource(root, v.source) }));
			return { id: solution.id, language: solution.language, versions, speedup: speedup(versions) };
		})
	};
}

function read(root: string, year: number, day: number): DayResult | null {
	const file = join(root, 'results', String(year), `day${String(day).padStart(2, '0')}.json`);
	if (!existsSync(file)) return null;
	const result = JSON.parse(readFileSync(file, 'utf8')) as DayResult;
	if (result.schema > SCHEMA) {
		throw new Error(`${file} uses results schema ${result.schema}; this site reads up to ${SCHEMA}. Update the site.`);
	}
	return result;
}

function readSource(root: string, source: string): string {
	const file = join(root, source);
	return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

function summarize(day: number, result: DayResult | null): DaySummary {
	if (!result) return { day, stars: 0, totalNs: null, languages: [] };
	const solved = new Set<PartNumber>();
	for (const solution of result.solutions)
		for (const version of solution.versions)
			for (const part of version.parts) if (part.status === 'timed' || part.status === 'slow') solved.add(part.part);
	const totals = result.solutions
		.map((solution) => total(newest(solution.versions)))
		.filter((t): t is number => t !== null);
	return {
		day,
		stars: solved.size,
		totalNs: totals.length ? Math.min(...totals) : null,
		languages: result.solutions.filter((s) => s.versions.some((v) => v.parts.some((p) => p.status === 'timed' || p.status === 'slow'))).map((s) => s.language)
	};
}

function newest(versions: VersionResult[]): VersionResult {
	return versions.reduce((a, b) => (b.version > a.version ? b : a));
}

export function median(version: VersionResult, part: PartNumber): number | null {
	const result = version.parts.find((p) => p.part === part);
	return result?.status === 'timed' ? result.median_ns : null;
}

function total(version: VersionResult): number | null {
	const medians = PARTS.map((part) => median(version, part));
	return medians.every((m) => m !== null) ? (medians as number[]).reduce((a, b) => a + b, 0) : null;
}

function speedup(versions: VersionResult[]): Record<PartNumber, number | null> {
	const first = versions[0];
	const last = versions[versions.length - 1];
	const of = (part: PartNumber) => {
		const before = median(first, part);
		const after = median(last, part);
		return first !== last && before !== null && after !== null ? before / after : null;
	};
	return { 1: of(1), 2: of(2) };
}
