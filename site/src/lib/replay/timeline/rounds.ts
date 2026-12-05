/**
 * Round keys and shown rounds for a day's pace hints, so a day says what a round is (the step that
 * opens one, the steps that go on in it) instead of walking the steps with counters by hand.
 */
import type { Round } from './schedule';

/** A step's round: a key unique to it, and the group of the step that opened it (a loop, a kind of try). */
export interface RoundMark<G> {
	key: string;
	group: G;
}

export interface RoundRules<S, G> {
	/** The group of a round that opens on this step, or null (or false) when none does. */
	opens: (step: S, i: number) => G | null | undefined | false;
	/** Whether a step goes on in the open round of `group`; one that does not ends it. Every step by default. */
	inside?: (step: S, group: G, i: number) => boolean;
	/** A step left out of the open round, which goes on after it (a tally between two moves of one try). */
	skip?: (step: S, group: G, i: number) => boolean;
	/** A step no round carries over (a chapter start): the open round ends there. A new `part` always ends it. */
	breaks?: (step: S, i: number) => boolean;
}

/**
 * Each step's round, or undefined outside every round. A step that `opens` starts a new round (also
 * inside another); the round goes on over the steps `inside` it, leaves out the ones it `skip`s, and
 * ends on the first step outside it, at a `breaks` step or where the step's `part` changes.
 */
export function roundMarks<S extends { part?: unknown }, G>(steps: readonly S[], rules: RoundRules<S, G>): (RoundMark<G> | undefined)[] {
	let open: RoundMark<G> | null = null;
	let n = 0;
	return steps.map((step, i) => {
		if (i > 0 && (steps[i - 1].part !== step.part || rules.breaks?.(step, i))) open = null;
		const group = rules.opens(step, i);
		if (group !== null && group !== undefined && group !== false) open = { key: `${String(group)}:${n++}`, group };
		else if (open && rules.inside && !rules.inside(step, open.group, i)) open = null;
		if (!open || rules.skip?.(step, open.group, i)) return undefined;
		return open;
	});
}

/** The keys of `roundMarks`, as a pace hint's `round` takes them (`round: (_, i) => keys[i]`). */
export function roundKeys<S extends { part?: unknown }, G>(steps: readonly S[], rules: RoundRules<S, G>): (string | undefined)[] {
	return roundMarks(steps, rules).map((m) => m?.key);
}

/**
 * Rounds to play in full, for a pace hint's `show`: the first round of each repeat that `first` takes
 * (the first try of each part; every round by default) and every round `also` takes (one traced step
 * by step, a featured sweep), in order.
 */
export function firstRounds(
	rounds: readonly Round[],
	{ first = () => true, also = () => false }: { first?: (r: Round, i: number) => boolean; also?: (r: Round, i: number) => boolean } = {}
): number[] {
	const opened = new Set<string | number>();
	const out: number[] = [];
	rounds.forEach((r, i) => {
		const isFirst = !opened.has(r.repeat) && first(r, i);
		if (isFirst) opened.add(r.repeat);
		if (isFirst || also(r, i)) out.push(i);
	});
	return out;
}
