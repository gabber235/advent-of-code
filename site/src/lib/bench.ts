import type { PartNumber, PartResult, VersionResult } from './server/results.js';

/**
 * What the bench lab shows, computed from a day's results. Pure, so the page components only draw.
 */

type Timed = Extract<PartResult, { status: 'timed' }>;

export interface Strip {
	/** The fastest run. */
	from: number;
	/** Two middle halves past the third quartile, so one stray slow run does not squash the strip. */
	to: number;
	p25: number;
	median: number;
	p75: number;
}

export interface PartStats {
	part: PartNumber;
	median: number;
	/** Half the middle half of the runs, relative to the median (0.03 is ±3%). */
	spread: number | null;
	strip: Strip | null;
	runs: number | null;
	allocBytes: number | null;
	sections: { name: string; share: number; callsPerRun: number }[];
	histogram: { from: number; to: number; counts: number[]; above: number } | null;
	/** The 95% confidence interval of the median. */
	medianCi: [number, number] | null;
	/** Warm-up run times in order; empty when not recorded. */
	warmup: number[];
}

export function partStats(result: PartResult): PartStats | null {
	if (result.status !== 'timed') return null;
	return {
		part: result.part,
		median: result.median_ns,
		spread: quartiles(result) ? (result.p75_ns! - result.p25_ns!) / (2 * result.median_ns) : null,
		strip: strip(result),
		runs: result.runs ?? null,
		allocBytes: result.alloc_bytes ?? null,
		sections: (result.sections ?? []).map((s) => ({ name: s.name, share: s.share, callsPerRun: s.calls_per_run })),
		histogram: result.histogram
			? { from: result.histogram.from_ns, to: result.histogram.to_ns, counts: result.histogram.counts, above: result.histogram.above }
			: null,
		medianCi: result.median_ci_ns ?? null,
		warmup: result.warmup_ns ?? []
	};
}

function quartiles(result: Timed): boolean {
	return result.p25_ns !== undefined && result.p75_ns !== undefined;
}

function strip(result: Timed): Strip | null {
	if (!quartiles(result)) return null;
	const p25 = result.p25_ns!;
	const p75 = result.p75_ns!;
	const middle = p75 - p25;
	const tail = p75 + 2 * middle;
	return {
		from: result.min_ns ?? Math.max(0, p25 - middle),
		to: result.max_ns === undefined ? tail : Math.min(result.max_ns, tail),
		p25,
		median: result.median_ns,
		p75
	};
}

export interface RewritePart {
	part: PartNumber;
	median: number | null;
	/** How many times slower than the fastest version of this part; 1 for the fastest. */
	ratio: number | null;
	/** The 95% confidence interval of the median, when recorded. */
	ci: [number, number] | null;
	/** As fast as the fastest version within measuring noise: the intervals overlap. */
	tie: boolean;
}

export interface Rewrites {
	rows: { version: number; parts: RewritePart[] }[];
	/** The slowest timed median over every version and part, which fills a bar. */
	slowest: number;
}

const PARTS: PartNumber[] = [1, 2];

function medianOf(version: VersionResult, part: PartNumber): number | null {
	const result = version.parts.find((p) => p.part === part);
	return result?.status === 'timed' ? result.median_ns : null;
}

/** Every version against the fastest one, per part. Empty when there is only one version. */
export function rewrites(versions: VersionResult[]): Rewrites {
	if (versions.length < 2) return { rows: [], slowest: 0 };
	const ciOf = (v: VersionResult, part: PartNumber) => {
		const result = v.parts.find((p) => p.part === part);
		return result?.status === 'timed' ? (result.median_ci_ns ?? null) : null;
	};
	const fastest = Object.fromEntries(
		PARTS.map((part) => {
			let best: VersionResult | null = null;
			for (const v of versions) {
				const m = medianOf(v, part);
				if (m !== null && (best === null || m < medianOf(best, part)!)) best = v;
			}
			return [part, best];
		})
	) as Record<PartNumber, VersionResult | null>;
	const rows = versions.map((v) => ({
		version: v.version,
		parts: PARTS.map((part) => {
			const median = medianOf(v, part);
			const best = fastest[part];
			const bestMedian = best ? medianOf(best, part) : null;
			const ci = ciOf(v, part);
			const bestCi = best ? ciOf(best, part) : null;
			const ratio = median === null || bestMedian === null ? null : median / bestMedian;
			const tie = ratio !== null && (ci && bestCi ? ci[0] <= bestCi[1] && bestCi[0] <= ci[1] : ratio < 1.005);
			return { part, median, ratio, ci, tie };
		})
	}));
	const timed = rows.flatMap((r) => r.parts.map((p) => p.median)).filter((m): m is number => m !== null);
	return { rows, slowest: timed.length ? Math.max(...timed) : 0 };
}

const LIGHT_KM_PER_NS = 299_792.458 / 1e9;

/** How far light travels in that many nanoseconds, in kilometres: a sense of scale for tiny times. */
export function lightKm(ns: number): number {
	return ns * LIGHT_KM_PER_NS;
}

/**
 * The version a day page opens on: the lowest total over both parts. Without one that timed both
 * parts, the fastest part 1; without any timing, the newest version.
 */
export function fastestVersion(versions: VersionResult[]): number {
	const lowest = (score: (v: VersionResult) => number | null) => {
		let best: { version: number; score: number } | null = null;
		for (const v of versions) {
			const s = score(v);
			if (s !== null && (best === null || s < best.score)) best = { version: v.version, score: s };
		}
		return best?.version ?? null;
	};
	const total = (v: VersionResult) => {
		const [a, b] = PARTS.map((part) => medianOf(v, part));
		return a === null || b === null ? null : a + b;
	};
	return lowest(total) ?? lowest((v) => medianOf(v, 1)) ?? Math.max(...versions.map((v) => v.version));
}

/** Tick values at 1, 2 and 5 of each power of ten between [min] and [max], for a log axis. */
export function logTicks(min: number, max: number): number[] {
	const ticks: number[] = [];
	for (let power = 10 ** Math.floor(Math.log10(min)); power <= max; power *= 10) {
		for (const step of [1, 2, 5]) {
			const tick = step * power;
			if (tick >= min && tick <= max) ticks.push(tick);
		}
	}
	return ticks;
}
