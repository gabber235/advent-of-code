/**
 * State a replay builds up by folding over its steps, with fast seeking: a snapshot every `every`
 * steps, so any step is at most `every` folds away, and moving one step forward (playing) is one fold.
 */

export interface KeyframeOptions<T> {
	/** Steps between snapshots. */
	every?: number;
	/** Copies a state; needed only when `fold` changes its state in place instead of returning a new one. */
	clone?: (state: T) => T;
}

export interface Keyframes<T> {
	/** The state after steps 0 to `index` (inclusive); before any step for -1. Clamped to the run. */
	at(index: number): T;
	readonly count: number;
}

export function keyframes<S, T>(
	steps: readonly S[],
	initial: T,
	fold: (state: T, step: S, index: number) => T,
	options: KeyframeOptions<T> = {}
): Keyframes<T> {
	const every = Math.max(1, Math.floor(options.every ?? 64));
	const clone = options.clone ?? ((s: T) => s);
	// snapshots[k] is the state after step k * every - 1 (snapshots[0] is the initial state).
	const snapshots: T[] = [clone(initial)];
	let state = clone(initial);
	for (let i = 0; i < steps.length; i++) {
		state = fold(state, steps[i], i);
		if ((i + 1) % every === 0) snapshots.push(clone(state));
	}

	// The last state handed out, so playing forward costs one fold per step.
	let lastIndex = -1;
	let last: T = clone(initial);

	return {
		count: steps.length,
		at(index: number): T {
			const target = Math.max(-1, Math.min(steps.length - 1, Math.floor(index)));
			const k = Math.floor((target + 1) / every);
			const fromSnapshot = k * every - 1;
			let i: number;
			let s: T;
			if (lastIndex <= target && lastIndex >= fromSnapshot) {
				i = lastIndex;
				s = last;
			} else {
				i = fromSnapshot;
				s = clone(snapshots[k]);
			}
			while (i < target) {
				i++;
				s = fold(s, steps[i], i);
			}
			lastIndex = target;
			last = s;
			return clone(s);
		}
	};
}
