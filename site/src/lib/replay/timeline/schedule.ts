/**
 * The pace of a replay: how long each step stays on screen at 1x. Important steps linger, runs of
 * steps that change nothing visible speed up, and a long run is squeezed into a budget so it can be
 * watched in one sitting. Pure, so a replay can compute it once per run and the player only reads it.
 */

export interface PaceHints<S> {
	/** Time for an ordinary step, in ms. */
	base?: number;
	/** The shortest time any step gets, in ms, however much it is rushed or squeezed. */
	min?: number;
	/** How long an important step stays at least, in ms; `undefined` or `false` for an ordinary step. */
	hold?: (step: S, index: number) => number | undefined | false;
	/** True when `next` shows no visible change from `prev`; such runs speed up. */
	same?: (prev: S, next: S) => boolean;
	/** Each further step in a run of sameness takes this fraction of the one before. */
	rush?: number;
	/** The longest the whole run may take, in ms. Ordinary steps shrink to fit; holds do not. */
	budget?: number;
}

export interface Schedule {
	/** How long each step shows at 1x, in ms. */
	durations: number[];
	/** When each step starts at 1x, in ms from the start. */
	starts: number[];
	/** The length of the whole run at 1x, in ms. */
	total: number;
}

export const PACE = { base: 420, min: 24, rush: 0.6, budget: 60_000 } as const;

export function schedule<S>(steps: readonly S[], hints: PaceHints<S>): Schedule {
	const base = hints.base ?? PACE.base;
	const min = Math.min(hints.min ?? PACE.min, base);
	const rush = hints.rush ?? PACE.rush;
	const budget = hints.budget ?? PACE.budget;

	const durations: number[] = [];
	const held: boolean[] = [];
	let run = 0;
	steps.forEach((step, i) => {
		const hold = hints.hold?.(step, i);
		if (hold) {
			durations.push(Math.max(hold, min));
			held.push(true);
			run = 0;
			return;
		}
		run = i > 0 && hints.same?.(steps[i - 1], step) ? run + 1 : 0;
		durations.push(Math.max(min, base * rush ** run));
		held.push(false);
	});

	// Squeeze ordinary steps into what the budget leaves after the holds, never below the floor.
	const holds = durations.reduce((sum, d, i) => sum + (held[i] ? d : 0), 0);
	const ordinary = durations.reduce((sum, d, i) => sum + (held[i] ? 0 : d), 0);
	if (holds + ordinary > budget && ordinary > 0) {
		const scale = Math.max(0, budget - holds) / ordinary;
		durations.forEach((d, i) => {
			if (!held[i]) durations[i] = Math.max(min, d * scale);
		});
	}

	const starts: number[] = [];
	let total = 0;
	for (const d of durations) {
		starts.push(total);
		total += d;
	}
	return { durations, starts, total };
}

/** The step showing `ms` after the start, clamped to the run. */
export function indexAt(s: Schedule, ms: number): number {
	let lo = 0;
	let hi = s.starts.length - 1;
	if (hi < 0) return 0;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (s.starts[mid] <= ms) lo = mid;
		else hi = mid - 1;
	}
	return lo;
}
