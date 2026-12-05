/**
 * Colours instead of numbers, on the developer's input. There no value is written: a count is a
 * colour on a cool to hot scale, so the eye sees at once which counts are the highest and the lowest
 * and gets only a vague idea of how big they are, and a code (or a product, an answer) is one sealed
 * colour, `ice`, because its size means nothing and must not show.
 *
 * The scale has five buckets, `dim`, `mid`, `cool`, `warm`, `hot`. Violet stays free for part 2's
 * picks and `deep` for the `j` mark. A count's bucket comes from where it stands among the counts the
 * map ends with (its percentile rank), never from its value: the highest count is always `hot`, the
 * lowest always `dim`, and the counts between are split by rank into the three middle buckets, so a
 * colour never tells a number. A count still below the map's lowest final count (while it fills) is
 * `dim`. The same scale serves every view of a run (floor, cards, plates, cars, the watch), so one
 * count has one colour everywhere.
 */
import type { StageStep } from '#lib/replay/stage/index.js';
import type { Trace } from '#lib/replay/index.js';
import { numbers, spread } from './world';

/** The scale's tokens, coolest first. */
export const HEAT_TOKENS = ['--dim', '--cool-mid', '--cool-a', '--warm-a', '--warm-b'] as const;
export const HEAT = HEAT_TOKENS.map((t) => `var(${t})`);
/** The one colour of a code, a product or an answer: a sealed value whose size never shows. */
export const SEALED_TOKEN = '--cool-b';
export const SEALED = `var(${SEALED_TOKEN})`;

/** A count's bucket, 0 (coolest) to 4 (hottest), or null for no count (an empty car, a start value). */
export type Heat = (count: number | null | undefined) => number | null;

/** The scale of a map whose counts end as `final` (zeros, empty cars, are left out). */
export function heatScale(final: readonly number[]): Heat {
	const sorted = final.filter((v) => v > 0).sort((a, b) => a - b);
	if (!sorted.length) return () => null;
	const lo = sorted[0];
	const hi = sorted[sorted.length - 1];
	const inner = sorted.filter((v) => v > lo && v < hi);
	return (v) => {
		if (v === null || v === undefined || !(v > 0)) return null;
		if (lo === hi) return v >= hi ? 4 : 0;
		if (v >= hi) return 4;
		if (v <= lo) return 0;
		if (!inner.length) return 2;
		let below = 0;
		let equal = 0;
		for (const x of inner) {
			if (x < v) below++;
			else if (x === v) equal++;
		}
		return 1 + Math.min(2, Math.floor(((below + equal / 2) / inner.length) * 3));
	};
}

/** The counts a run's map ends with: v1's `entries`, v2's `counts`, or v3's last `targetCounts` (empty cars left out). */
export function finalCounts(steps: readonly StageStep[]): number[] {
	for (const name of ['entries', 'counts', 'targetCounts']) {
		for (let k = steps.length - 1; k >= 0; k--) {
			const data = steps[k].data as Record<string, unknown> | undefined;
			if (!data || !(name in data)) continue;
			const v = data[name];
			const out = name === 'targetCounts' ? spread(v) : numbers(v);
			if (out.length) return out.filter((x) => x > 0);
		}
	}
	return [];
}

const cache = new WeakMap<readonly StageStep[], Heat>();

/** The scale of a run: one per run, the same in every view. */
export function heatOf(steps: readonly StageStep[]): Heat {
	let h = cache.get(steps);
	if (!h) {
		h = heatScale(finalCounts(steps));
		cache.set(steps, h);
	}
	return h;
}

/** A count's colour on a run's scale, or null for no count. */
export const heatColour = (heat: Heat, count: number | null | undefined) => {
	const k = heat(count);
	return k === null ? null : HEAT[k];
};

/** The steps of one version as the replay joins them: its parts in order. */
export function stepsOf(trace: Trace<unknown>, version: number): StageStep[] {
	return trace.runs
		.filter((r) => r.version === version)
		.sort((a, b) => a.part - b.part)
		.flatMap((r) =>
			r.steps.map((s) => ({
				part: r.part,
				line: s.line,
				data: s.data as Record<string, unknown>
			}))
		);
}
