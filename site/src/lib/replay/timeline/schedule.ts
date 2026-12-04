/**
 * The pace of a replay: how long each step stays on screen at 1x. Important steps linger, runs of
 * steps that change nothing visible speed up, and a long run is squeezed into a budget so it can be
 * watched in one sitting. With `kind`, the pace also follows familiarity: the first few times a kind
 * of step plays (a line of code) it plays slowly enough to follow, after that each repeat is a little
 * faster, and a kind never seen before slows the run down again. The run speeds up gradually and
 * slows down at once, so nothing new is ever rushed. Pure, so a replay can compute it once per run
 * and the player only reads it.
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
	/**
	 * The longest the whole run may take, in ms. Ordinary steps shrink to fit; holds do not. With `kind`,
	 * repeats shrink first, so the first times something happens keep their pace.
	 */
	budget?: number;
	/** What kind of thing a step shows, such as its line of code; turns on pacing by familiarity. */
	kind?: (step: S, index: number) => string | number;
	/** How many times a kind plays at the ordinary pace before it starts to speed up. */
	learn?: number;
	/** How much longer the very first time a kind plays takes, as a factor of the ordinary pace. */
	first?: number;
	/** Each repeat past `learn` takes this fraction of the one before. */
	fade?: number;
	/** The fastest a familiar step gets, as a fraction of the ordinary pace. */
	fast?: number;
	/** An ordinary step is at most this much shorter than the ordinary step before it: speeding up is gradual. */
	ease?: number;
}

export interface Schedule {
	/** How long each step shows at 1x, in ms. */
	durations: number[];
	/** When each step starts at 1x, in ms from the start. */
	starts: number[];
	/** The length of the whole run at 1x, in ms. */
	total: number;
}

export const PACE = { base: 420, min: 24, rush: 0.6, budget: 60_000, learn: 3, first: 1.4, fade: 0.8, fast: 0.2, ease: 0.85 } as const;

/** How a kind's `seen`-th showing (from 0) is paced, as a factor of the ordinary pace. */
export function familiarity(seen: number, hints: Pick<PaceHints<unknown>, 'learn' | 'first' | 'fade' | 'fast'> = {}): number {
	const learn = hints.learn ?? PACE.learn;
	if (seen === 0) return hints.first ?? PACE.first;
	if (seen < learn) return 1;
	return Math.max(hints.fast ?? PACE.fast, (hints.fade ?? PACE.fade) ** (seen - learn + 1));
}

export function schedule<S>(steps: readonly S[], hints: PaceHints<S>): Schedule {
	const base = hints.base ?? PACE.base;
	const min = Math.min(hints.min ?? PACE.min, base);
	const rush = hints.rush ?? PACE.rush;
	const budget = hints.budget ?? PACE.budget;

	const durations: number[] = [];
	const held: boolean[] = [];
	/** Whether a step repeats a kind already learned, so it may give up time before the others. */
	const repeat: boolean[] = [];
	const seen = new Map<string | number, number>();
	let run = 0;
	let last: number | null = null;
	steps.forEach((step, i) => {
		const kind = hints.kind?.(step, i);
		const times = kind === undefined ? 0 : (seen.get(kind) ?? 0);
		if (kind !== undefined) seen.set(kind, times + 1);
		const hold = hints.hold?.(step, i);
		repeat.push(kind !== undefined && times >= (hints.learn ?? PACE.learn));
		if (hold) {
			durations.push(Math.max(hold, min));
			held.push(true);
			run = 0;
			return;
		}
		run = i > 0 && hints.same?.(steps[i - 1], step) ? run + 1 : 0;
		let d = base * rush ** run * (kind === undefined ? 1 : familiarity(times, hints));
		if (hints.ease !== undefined && last !== null) d = Math.max(d, last * hints.ease);
		last = d;
		durations.push(Math.max(min, d));
		held.push(false);
	});

	// Squeeze into the budget, never below the floor: repeats first, then every ordinary step.
	const squeeze = (which: (i: number) => boolean) => {
		const total = durations.reduce((sum, d) => sum + d, 0);
		const part = durations.reduce((sum, d, i) => sum + (which(i) ? d : 0), 0);
		if (total <= budget || part === 0) return;
		const scale = Math.max(0, part - (total - budget)) / part;
		durations.forEach((d, i) => {
			if (which(i)) durations[i] = Math.max(min, d * scale);
		});
	};
	squeeze((i) => !held[i] && repeat[i]);
	squeeze((i) => !held[i]);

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
