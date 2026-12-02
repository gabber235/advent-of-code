import { describe, expect, it } from 'vitest';
import { fastestVersion, lightKm, logTicks, partStats, rewrites } from './bench';
import type { PartResult, VersionResult } from './server/results';

const timed = (part: 1 | 2, median: number, extra: Partial<Extract<PartResult, { status: 'timed' }>> = {}): PartResult => ({
	part,
	status: 'timed',
	median_ns: median,
	...extra
});

const version = (n: number, parts: PartResult[]): VersionResult => ({ version: n, source: `v${n}.kt`, parts });

describe('partStats', () => {
	it('gives the spread as half the middle half, relative to the median', () => {
		const stats = partStats(timed(1, 100, { p25_ns: 94, p75_ns: 106 }))!;
		expect(stats.spread).toBeCloseTo(0.06);
	});

	it('places min, quartiles and median on a strip from the fastest run to a short tail', () => {
		const stats = partStats(timed(1, 100, { min_ns: 80, p25_ns: 95, p75_ns: 110, max_ns: 9000 }))!;
		expect(stats.strip).toEqual({ from: 80, to: 140, p25: 95, median: 100, p75: 110 });
	});

	it('has no spread or strip without quartiles', () => {
		const stats = partStats(timed(2, 100))!;
		expect(stats.spread).toBeNull();
		expect(stats.strip).toBeNull();
	});

	it('carries the histogram, the interval of the median, and the warm-up when the harness recorded them', () => {
		const stats = partStats(
			timed(1, 100, { median_ci_ns: [98, 103], histogram: { from_ns: 80, to_ns: 160, counts: [1, 5, 2], above: 1 }, warmup_ns: [900, 300, 110] })
		)!;
		expect(stats.medianCi).toEqual([98, 103]);
		expect(stats.histogram).toEqual({ from: 80, to: 160, counts: [1, 5, 2], above: 1 });
		expect(stats.warmup).toEqual([900, 300, 110]);
	});

	it('is null for a part that was not timed', () => {
		expect(partStats({ part: 1, status: 'slow' })).toBeNull();
	});
});

describe('rewrites', () => {
	const versions = [
		version(1, [timed(1, 85), timed(2, 84)]),
		version(2, [timed(1, 80), timed(2, 78)]),
		version(3, [timed(1, 435), { part: 2, status: 'slow' }])
	];

	it('compares every version with the fastest of each part', () => {
		const rows = rewrites(versions).rows;
		expect(rows.map((r) => r.parts[0].ratio)).toEqual([85 / 80, 1, 435 / 80]);
		expect(rows[2].parts[1]).toEqual({ part: 2, median: null, ratio: null, ci: null, tie: false });
	});

	it('calls a version as fast as the fastest when their intervals overlap', () => {
		const rows = rewrites([
			version(1, [timed(1, 100, { median_ci_ns: [97, 104] })]),
			version(2, [timed(1, 98, { median_ci_ns: [95, 101] })]),
			version(3, [timed(1, 300, { median_ci_ns: [290, 310] })])
		]).rows;
		expect(rows.map((r) => r.parts[0].tie)).toEqual([true, true, false]);
		expect(rows[0].parts[0].ci).toEqual([97, 104]);
	});

	it('scales bars to the slowest median over both parts', () => {
		expect(rewrites(versions).slowest).toBe(435);
	});

	it('is empty with a single version, since there is nothing to compare', () => {
		expect(rewrites([versions[0]]).rows).toEqual([]);
	});
});

describe('lightKm', () => {
	it('is how far light travels in that time', () => {
		expect(lightKm(79_708)).toBeCloseTo(23.9, 1);
	});
});

describe('fastestVersion', () => {
	it('picks the lowest total over both parts', () => {
		const versions = [version(1, [timed(1, 85), timed(2, 84)]), version(2, [timed(1, 80), timed(2, 90)]), version(3, [timed(1, 435), timed(2, 422)])];
		expect(fastestVersion(versions)).toBe(1);
	});

	it('prefers a version with both parts timed over a faster one missing a part', () => {
		const versions = [version(1, [timed(1, 100), timed(2, 100)]), version(2, [timed(1, 10), { part: 2, status: 'slow' }])];
		expect(fastestVersion(versions)).toBe(1);
	});

	it('falls back to the fastest part 1, then to the newest version', () => {
		expect(fastestVersion([version(1, [timed(1, 50)]), version(2, [timed(1, 40)])])).toBe(2);
		expect(fastestVersion([version(1, [{ part: 1, status: 'todo' }]), version(2, [{ part: 1, status: 'todo' }])])).toBe(2);
	});
});

describe('logTicks', () => {
	it('puts ticks at 1, 2 and 5 of each power of ten inside the range', () => {
		expect(logTicks(60_000, 450_000)).toEqual([100_000, 200_000]);
		expect(logTicks(800, 12_000)).toEqual([1_000, 2_000, 5_000, 10_000]);
	});
});
