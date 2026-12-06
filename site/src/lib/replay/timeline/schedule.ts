/**
 * The pace of a replay: how long each step stays on screen at 1x. Pure, so a replay computes it once
 * per run, the player only reads it, and a test can check every run.
 *
 * Every step first gets its own pace: important steps hold, the first times a kind of step plays (a
 * line of code) it plays slowly enough to follow, and each repeat after that is a little faster.
 * Repeats are first class: a day says which round of a repeat each step belongs to (a car load, a
 * tree, a barcode), and only a few rounds play at that pace (`show`). Everything else plays as speed
 * ramps: a stretch eases in, flies in the middle and eases out. The budget picks how fast the ramps
 * fly, so a run lands on it by construction; a run that already fits keeps its own pace.
 *
 * Nothing is ever skipped, faded or dimmed: every step's result lands on screen. No step plays under
 * `SEEN`; when ramps at that speed still do not fit, the kit merges groups of neighbouring steps into
 * one beat each (`group`, by default each round is a group): the beat plays the group's combined
 * change as one move, from the stage before its first step to the stage after its last, and takes at
 * least `BEAT`. Groups merge from the middle of each repeat outwards, as few as fit; when one beat per
 * group still does not fit, neighbouring skimmed rounds join into one beat, up to `JOIN` rounds a beat,
 * each round's result still landing in it. Two things never
 * merge: a step that opens a chapter (`opens`; no round or group runs across one) and a closing round
 * (the last round of each repeat and of each part). When merging every other skimmed group still runs
 * long, the groups in rounds picked to show merge too, before the run is let past the budget; `fit`
 * says where the time went. Speeding up is always gradual; slowing down may be at once, so anything
 * new gets its time.
 */

export interface PaceHints<S> {
	/** Time for an ordinary step, in ms. */
	base?: number;
	/** The shortest time an ordinary step gets outside a ramp, in ms. Ramps may go faster, never under `SEEN`. */
	min?: number;
	/**
	 * How long an important step stays, in ms, however often it comes and however long the run: a
	 * chapter mark or a finish beat. `undefined` or `false` for an ordinary step. A held step is outside
	 * familiarity, ramps and the budget, so a moment that only needs time to move uses `move` instead.
	 */
	hold?: (step: S, index: number) => number | undefined | false;
	/**
	 * How long a step's motion needs the first time it plays, in ms, in place of `base` (a jam's crunch,
	 * a flight across the stage). Familiarity and ramps still scale it, but never below its `least`: the
	 * shortest the move can still be read at, by default `move * fast`, and never under `SEEN`. `beat`
	 * is the least it takes inside a merged beat, where it may play a short version of its motion (a
	 * carry already under way, only its landing), by default `least`; never under `BEAT`.
	 */
	move?: (step: S, index: number) => number | { first: number; least: number; beat?: number } | undefined | false;
	/** True when `next` shows no visible change from `prev`; such runs speed up by `rush`. */
	same?: (prev: S, next: S) => boolean;
	/** Each further step in a run of sameness takes this fraction of the one before. */
	rush?: number;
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
	/** A step is at least this fraction of the step before it: speeding up is gradual. Never below `1 / SPEEDUP`. */
	ease?: number;
	/**
	 * Which round of a repeat a step belongs to (the car it loads, the tree it surveys); `undefined`
	 * outside any round. Neighbouring steps with one key are one round, and the rounds within one ramp
	 * stretch are one repeat. Only the rounds `show` picks play at their own pace; the rest skim inside
	 * the ramp, and are the ones whose groups merge into beats when even a ramp at `SEEN` does not fit.
	 */
	round?: (step: S, index: number) => string | number | undefined;
	/**
	 * Which group of neighbouring steps a step belongs to, that the kit may merge into one beat showing
	 * their combined change (the three pin checks of a tree as the frame moving once); `undefined`
	 * keeps a step out of every group. A group never runs across a round, a held step or a chapter's
	 * first step. By default each round is one group. Choose groups whose combined change still reads:
	 * the stage moves from the pose before the group to the pose after it.
	 */
	group?: (step: S, index: number) => string | number | undefined;
	/**
	 * Which rounds play in full, by their index in `rounds`. By default `pickRounds`: per repeat the
	 * first, and the most telling one from the middle and from near the end.
	 */
	show?: (rounds: readonly Round[]) => Iterable<number>;
	/**
	 * Which ramp stretch a step belongs to; `undefined` keeps a step out of every ramp. Neighbouring
	 * steps with one key ramp together; a held step or a shown round splits a stretch, so the run slows
	 * into it. By default every step is in one stretch (the stage keys it by chapter).
	 */
	ramp?: (step: S, index: number) => string | number | undefined;
	/**
	 * True for a step that opens a chapter (and so for a part's first step). It never merges, and no
	 * round or group runs across it (a round with steps on both sides is two rounds).
	 */
	opens?: (step: S, index: number) => boolean;
	/** Which part a step belongs to. The last round of each part is its closing beat and never merges. By default the run is one part. */
	part?: (step: S, index: number) => string | number;
	/** What the run aims at, in ms; it is never allowed past `LIMIT`. */
	budget?: number;
}

/**
 * How the run met its budget, and where its time went, so a run that cannot fit says why instead of
 * running long in silence. Every time is in ms at 1x.
 */
export interface Fit {
	/** The run the kit aimed at. */
	budget: number;
	/** How many groups were merged into beats, and how many of those lie in rounds the day picked to show (merged only once nothing else was left). */
	merges: number;
	picked: number;
	/** The most rounds one beat carries: 1 while each merged beat is one round; more once the kit had to join neighbouring rounds to fit. */
	most: number;
	/** Held steps (chapter marks, finish beats, a day's holds). */
	held: number;
	/** The closing rounds, which never merge. */
	closing: number;
	/** Every other step and beat, at the pace it plays. */
	rest: number;
}

/** One round of a repeat: steps `from` to `to` (exclusive). */
export interface Round {
	key: string | number;
	/** The ramp stretch it belongs to; the rounds of one stretch are one repeat. */
	repeat: string | number;
	from: number;
	to: number;
	/** How often each kind of step plays in it. */
	kinds: ReadonlyMap<string | number, number>;
}

/** What the player needs of a schedule. */
export interface Timing {
	/** How long each step shows at 1x, in ms; 0 for a step merged into a later step's beat. */
	durations: number[];
	/** When each step starts at 1x, in ms from the start. */
	starts: number[];
	/** The length of the whole run at 1x, in ms. */
	total: number;
}

export interface Schedule extends Timing {
	/** Which steps hold (outside the pace checks). */
	held: boolean[];
	/** Which steps are merged into the beat of a later step: they take no time of their own, and their result lands in that beat. */
	merged: boolean[];
	/**
	 * The first step of each step's beat: `i` for a step that plays on its own, and for every step of a
	 * merged group (the merged ones and the last, which plays the beat) the group's first step. The
	 * stage plays a beat as one move from the stage before `beat[i]` to the stage after `i`.
	 */
	beat: number[];
	/** The rounds found, and which of them play in full. */
	rounds: Round[];
	shown: number[];
	/** The closing rounds (each repeat's and each part's last), by index in `rounds`: they never merge. */
	closing: number[];
	/** How the run met its budget. */
	fit: Fit;
}

export const PACE = { base: 420, min: 24, rush: 0.6, budget: 55_000, learn: 3, first: 1.4, fade: 0.8, fast: 0.2 } as const;
/** No step plays shorter than this, in ms (three frames): every item stays visible. */
export const SEEN = 50;
/** The shortest a merged beat plays, in ms: long enough to read a combined change as one move. */
export const BEAT = 100;
/** No run plays longer than this, in ms. */
export const LIMIT = 60_000;
/** A run shorter than this, in ms, is short: the check notes it, but a short example may stay short. */
export const SHORT = 30_000;
/** No step is more than this many times shorter than the step before it. */
export const SPEEDUP = 1.5;
/** The steepest a ramp speeds up or slows down, per step. */
const RAMP_RATE = 1.35;
/**
 * The most rounds one merged beat may carry: a couple, never so many that a beat reads as a skip. A
 * run that still does not fit fails the check with where its time goes, for the day to change.
 */
export const JOIN = 3;
/** How many rounds per repeat `pickRounds` shows. */
export const SHOW = 3;

/** How a kind's `seen`-th showing (from 0) is paced, as a factor of the ordinary pace. */
export function familiarity(seen: number, hints: Pick<PaceHints<unknown>, 'learn' | 'first' | 'fade' | 'fast'> = {}): number {
	const learn = hints.learn ?? PACE.learn;
	if (seen === 0) return hints.first ?? PACE.first;
	if (seen < learn) return 1;
	return Math.max(hints.fast ?? PACE.fast, (hints.fade ?? PACE.fade) ** (seen - learn + 1));
}

/**
 * The default rounds to show, per repeat: the first (it introduces the method), then the most telling
 * one from the middle third and from the last third. A round tells more when it does a lot (more steps
 * than its repeat's average) and when it does something the others rarely do (a kind of step few other
 * rounds have, such as a branch or an unusual outcome). A repeat of `SHOW` rounds or fewer shows them all.
 */
export function pickRounds(rounds: readonly Round[]): number[] {
	const out: number[] = [];
	const repeats = new Map<string | number, number[]>();
	rounds.forEach((r, i) => repeats.set(r.repeat, [...(repeats.get(r.repeat) ?? []), i]));
	for (const members of repeats.values()) {
		if (members.length <= SHOW) {
			out.push(...members);
			continue;
		}
		const have = new Map<string | number, number>();
		for (const i of members) for (const k of rounds[i].kinds.keys()) have.set(k, (have.get(k) ?? 0) + 1);
		const mean = members.reduce((s, i) => s + rounds[i].to - rounds[i].from, 0) / members.length;
		const score = (i: number) => {
			const r = rounds[i];
			let rare = 0;
			for (const k of r.kinds.keys()) rare += 1 - (have.get(k)! - 1) / (members.length - 1);
			return (r.to - r.from) / mean + 2 * rare;
		};
		const best = (from: number, to: number) => {
			let pick = -1;
			for (let j = Math.max(1, from); j < to; j++) if (pick < 0 || score(members[j]) > score(members[pick])) pick = j;
			return pick;
		};
		const n = members.length;
		out.push(members[0]);
		const middle = best(Math.floor(n / 3), Math.ceil((2 * n) / 3));
		if (middle >= 0) out.push(members[middle]);
		const end = best(Math.max(middle + 1, Math.ceil((2 * n) / 3)), n);
		if (end >= 0) out.push(members[end]);
	}
	return out.sort((a, b) => a - b);
}

function findRounds<S>(
	steps: readonly S[],
	hints: PaceHints<S>,
	rampKey: (i: number) => string | number | undefined,
	kindOf: (i: number) => string | number | undefined,
	opens: (i: number) => boolean
): Round[] {
	const rounds: Round[] = [];
	if (!hints.round) return rounds;
	let i = 0;
	while (i < steps.length) {
		// A chapter's first step is in no round, so no cut ever takes it and no fold runs across it.
		const key = opens(i) ? undefined : hints.round(steps[i], i);
		if (key === undefined) {
			i++;
			continue;
		}
		let j = i + 1;
		while (j < steps.length && !opens(j) && hints.round(steps[j], j) === key) j++;
		// A round opening on a held step (a chapter's first) belongs to the stretch of its first ramp step.
		let open = i;
		while (open < j && rampKey(open) === undefined) open++;
		const repeat = open < j ? rampKey(open) : undefined;
		if (repeat !== undefined) {
			const kinds = new Map<string | number, number>();
			for (let s = i; s < j; s++) {
				const k = kindOf(s) ?? 0;
				kinds.set(k, (kinds.get(k) ?? 0) + 1);
			}
			rounds.push({ key, repeat, from: i, to: j, kinds });
		}
		i = j;
	}
	return rounds;
}

export function schedule<S>(steps: readonly S[], hints: PaceHints<S>): Schedule {
	const n = steps.length;
	const base = hints.base ?? PACE.base;
	const min = Math.max(SEEN, Math.min(hints.min ?? PACE.min, base));
	const rush = hints.rush ?? PACE.rush;
	const budget = Math.min(hints.budget ?? PACE.budget, LIMIT);
	const fast = hints.fast ?? PACE.fast;
	const ease = Math.max(1 / SPEEDUP, Math.min(1, hints.ease ?? 1 / SPEEDUP));

	// Each step's own pace, and the least a ramp may take it to.
	const kinds = steps.map((s, i) => hints.kind?.(s, i));
	const own: number[] = [];
	const least: number[] = [];
	/** The least each step takes inside a merged beat: a move's `beat`, else its `least`. */
	const inBeat: number[] = [];
	const held: boolean[] = [];
	const firsts: boolean[] = [];
	const seen = new Map<string | number, number>();
	let run = 0;
	steps.forEach((step, i) => {
		const kind = kinds[i];
		const times = kind === undefined ? 0 : (seen.get(kind) ?? 0);
		if (kind !== undefined) seen.set(kind, times + 1);
		firsts.push(kind !== undefined && times === 0);
		const hold = hints.hold?.(step, i);
		if (hold) {
			own.push(Math.max(hold, SEEN));
			least.push(Math.max(hold, SEEN));
			inBeat.push(Math.max(hold, SEEN));
			held.push(true);
			run = 0;
			return;
		}
		held.push(false);
		const move = hints.move?.(step, i);
		const length = !move ? base : typeof move === 'number' ? move : move.first;
		const floor = !move ? min : Math.max(SEEN, Math.min(length, typeof move === 'number' ? length * fast : move.least));
		run = i > 0 && hints.same?.(steps[i - 1], step) ? run + 1 : 0;
		own.push(Math.max(floor, length * rush ** run * (kind === undefined ? 1 : familiarity(times, hints))));
		least.push(move ? floor : SEEN);
		inBeat.push(move && typeof move !== 'number' && move.beat !== undefined ? Math.max(BEAT, Math.min(floor, move.beat)) : move ? floor : SEEN);
	});

	const rampOf = hints.ramp ?? (() => 0);
	const rampKey = (i: number) => (held[i] ? undefined : rampOf(steps[i], i));
	const opens = (i: number) => !!hints.opens?.(steps[i], i);
	const rounds = findRounds(steps, hints, rampKey, (i) => kinds[i], opens);
	const picked = [...new Set(hints.show ? hints.show(rounds) : pickRounds(rounds))].filter((r) => r >= 0 && r < rounds.length).sort((a, b) => a - b);

	// The closing rounds: the last of each repeat and of each part. They never merge, so every part
	// and every stretch ends on its own last round, played step by step.
	const closing = new Set<number>();
	const lastOf = (key: (r: Round) => string | number) => {
		const last = new Map<string | number, number>();
		rounds.forEach((r, i) => last.set(key(r), i));
		for (const i of last.values()) closing.add(i);
	};
	lastOf((r) => r.repeat);
	lastOf((r) => hints.part?.(steps[r.from], r.from) ?? 0);

	// Each step's round, by index in `rounds` (-1 outside any).
	const roundOf = new Array<number>(n).fill(-1);
	rounds.forEach((r, k) => {
		for (let s = r.from; s < r.to; s++) roundOf[s] = k;
	});

	/**
	 * The groups the kit may merge: neighbouring steps with one `group` key (by default one round each),
	 * never across a round, a held step or a chapter's first step. Each belongs to the repeat of its
	 * round, or to its ramp stretch outside any round. A group of one step has nothing to merge on its
	 * own, but can join its neighbours (see `joined`).
	 */
	interface Group {
		from: number;
		to: number;
		/** The rounds it holds steps of (one, until groups join). */
		rounds: number[];
		repeat: string | number | undefined;
	}
	const groupKey = (i: number) => (held[i] || opens(i) ? undefined : hints.group ? hints.group(steps[i], i) : roundOf[i] < 0 ? undefined : roundOf[i]);
	let groups: Group[] = [];
	for (let i = 0; i < n; ) {
		const key = groupKey(i);
		if (key === undefined) {
			i++;
			continue;
		}
		let j = i + 1;
		while (j < n && groupKey(j) === key && roundOf[j] === roundOf[i]) j++;
		groups.push({ from: i, to: j, rounds: roundOf[i] < 0 ? [] : [roundOf[i]], repeat: roundOf[i] >= 0 ? rounds[roundOf[i]].repeat : rampKey(i) });
		i = j;
	}

	/** The order to merge `members` in: from the middle outwards. */
	const fromMiddle = (members: readonly number[]) => {
		const mid = (members.length - 1) / 2;
		return members
			.map((g, j) => ({ g, d: Math.abs(j - mid) }))
			.sort((a, b) => a.d - b.d)
			.map((c) => c.g);
	};
	/** Takes turns between queues, so each repeat keeps its share. */
	const interleave = (queues: readonly number[][]) => {
		const out: number[] = [];
		for (let k = 0; queues.some((q) => k < q.length); k++) for (const q of queues) if (k < q.length) out.push(q[k]);
		return out;
	};
	const byRepeat = (members: readonly number[]) => {
		const repeats = new Map<string | number | undefined, number[]>();
		for (const g of members) repeats.set(groups[g].repeat, [...(repeats.get(groups[g].repeat) ?? []), g]);
		return [...repeats.values()];
	};
	const mergeable = (g: number) => !groups[g].rounds.some((r) => closing.has(r));
	const within = (g: number, set: readonly number[]) => groups[g].rounds.some((r) => set.includes(r));

	/**
	 * Which steps play in full, and the skimmed groups in the order they merge, for the rounds shown.
	 * From the middle of each repeat outwards, never in a closing round nor the last skimmed group of a
	 * repeat (so a stretch eases out step by step), and never in a round `kept` (picked to show, then
	 * skimmed for the budget) unless `more`: then the kept rounds' groups follow, once every other group
	 * is in the order.
	 */
	const layout = (shown: readonly number[], kept: readonly number[] = [], more = false) => {
		const inShown = new Array<boolean>(n).fill(false);
		for (const r of shown) for (let s = rounds[r].from; s < rounds[r].to; s++) inShown[s] = true;
		const skimmed = groups.map((_, g) => g).filter((g) => !within(g, shown) && mergeable(g));
		const first = byRepeat(skimmed).map((members) => fromMiddle(members.slice(0, -1).filter((g) => !within(g, kept))));
		const mergeOrder = interleave(first);
		if (more) mergeOrder.push(...interleave(byRepeat(groups.map((_, g) => g).filter((g) => within(g, kept) && !within(g, shown) && mergeable(g))).map(fromMiddle)));
		return { inShown, mergeOrder };
	};

	const plan = ({ inShown }: ReturnType<typeof layout>, floor: number, merges: readonly number[]) => {
		// A merged group plays as one beat on its last step: it takes the pace of its slowest step,
		// never under `BEAT`, and keeps a first run's pace when it holds one.
		const merged = new Array<boolean>(n).fill(false);
		const pace = own.slice();
		const leastOf = least.slice();
		const first = firsts.slice();
		for (const g of merges) {
			const { from, to } = groups[g];
			for (let s = from; s < to - 1; s++) merged[s] = true;
			const last = to - 1;
			pace[last] = Math.max(BEAT, ...own.slice(from, to));
			leastOf[last] = Math.max(BEAT, ...inBeat.slice(from, to));
			first[last] = firsts.slice(from, to).some(Boolean);
		}
		const d = pace.slice();
		const ramped = new Array<boolean>(n).fill(false);
		if (floor < Infinity) {
			// Ramps: each stretch of neighbouring skimmed steps with one key (merged steps left out) eases
			// from the pace of its first step down to `floor` and back up to the pace of its last, at
			// most `RAMP_RATE` per step and with a soft corner; a kind playing for the first time keeps
			// its own pace.
			let i = 0;
			while (i < n) {
				const key = merged[i] || inShown[i] ? undefined : rampKey(i);
				if (key === undefined) {
					i++;
					continue;
				}
				const members: number[] = [];
				let j = i;
				while (j < n && (merged[j] || (!inShown[j] && rampKey(j) === key))) {
					if (!merged[j]) members.push(j);
					j++;
				}
				const startPace = pace[members[0]];
				const endPace = pace[members[members.length - 1]];
				members.forEach((s, k) => {
					const g = Math.max(startPace / RAMP_RATE ** k, endPace / RAMP_RATE ** (members.length - 1 - k));
					const env = Math.max(leastOf[s], Math.sqrt(floor * floor + g * g));
					if (!first[s]) d[s] = Math.min(pace[s], env);
					ramped[s] = true;
				});
				i = j;
			}
		}
		// Speeding up is gradual: a step is at least `ease` of the visible step before it, or inside a
		// ramp `1 / RAMP_RATE` (a ramp is where a run makes up time).
		let last: number | null = null;
		for (let i = 0; i < n; i++) {
			if (merged[i]) {
				d[i] = 0;
				continue;
			}
			if (held[i]) continue;
			if (last !== null) d[i] = Math.max(d[i], last * (ramped[i] ? Math.min(ease, 1 / RAMP_RATE) : ease));
			last = d[i];
		}
		return { d, merged, total: d.reduce((a, b) => a + b, 0) };
	};

	/**
	 * The groups to merge so that ramps at `SEEN` fit: the shortest run among the prefixes of the merge
	 * order, up to the first that fits. A merge only counts once it makes the run shorter, so a short
	 * group (whose beat takes longer than its steps at `SEEN`) merges only with its neighbours.
	 */
	const chooseMerges = (lay: ReturnType<typeof layout>, target = budget) => {
		let best = { merges: [] as number[], total: plan(lay, 0, []).total };
		const tried: number[] = [];
		for (const g of lay.mergeOrder) {
			if (best.total <= target) break;
			tried.push(g);
			const total = plan(lay, 0, tried).total;
			if (total < best.total) best = { merges: tried.slice(), total };
		}
		return best;
	};

	/** The rounds shown, the layout and the merges chosen, for the groups as they stand. */
	const fitGroups = () => {
		// Shown rounds that alone leave no room for the budget (a first round of a hundred steps) skim
		// too, the longest first: a run never breaks the budget to show a round at its own pace.
		let shown = picked;
		let lay = layout(shown);
		let chosen = chooseMerges(lay);
		let best = { shown, lay, chosen };
		while (shown.length && chosen.total > budget) {
			const time = (r: number) => own.slice(rounds[r].from, rounds[r].to).reduce((a, b) => a + b, 0);
			const drop = shown.reduce((a, b) => (time(b) > time(a) ? b : a));
			shown = shown.filter((r) => r !== drop);
			lay = layout(shown, picked);
			chosen = chooseMerges(lay);
			if (chosen.total < best.chosen.total) best = { shown, lay, chosen };
		}
		// The step floor and the budget never fight in silence: when every other skimmed group is merged
		// and ramps at `SEEN` would still run past `LIMIT`, the groups of rounds picked to show merge too
		// (never a closing round), as few as bring the run under `LIMIT`. Between the budget and `LIMIT` a
		// day's picks stand: they are what the day chose to explain.
		if (best.chosen.total > LIMIT && picked.length) {
			const all = layout([], picked, true);
			const more = chooseMerges(all, LIMIT);
			if (more.total < best.chosen.total) best = { shown: [], lay: all, chosen: more };
		}
		// When even that does not fit, the shortest of them plays, and `fit` says where its time goes (the
		// check fails a run past `LIMIT` with that).
		return best;
	};

	/**
	 * The groups with neighbouring skimmed ones of one repeat joined, `size` rounds a beat (never a
	 * round picked to show or a closing round, and only groups that touch): for a run that does not fit
	 * even with one beat per round, such as rounds whose motion has a least time of its own.
	 */
	const single = groups;
	const joined = (size: number): Group[] => {
		const free = (g: Group) => g.rounds.length > 0 && !g.rounds.some((r) => closing.has(r) || picked.includes(r));
		const out: Group[] = [];
		for (let k = 0; k < single.length; ) {
			let run = single[k];
			let j = k + 1;
			while (free(run) && j < single.length && free(single[j]) && run.to === single[j].from && run.repeat === single[j].repeat && new Set([...run.rounds, ...single[j].rounds]).size <= size) {
				run = { from: run.from, to: single[j].to, rounds: [...new Set([...run.rounds, ...single[j].rounds])], repeat: run.repeat };
				j++;
			}
			out.push(run);
			k = j;
		}
		return out;
	};

	// One beat per group first; while that still runs past the budget, beats carry more rounds each, up to `JOIN`.
	let best = { groups, ...fitGroups() };
	for (let size = 2; size <= JOIN && best.chosen.total > budget; size++) {
		groups = joined(size);
		const tried = fitGroups();
		if (tried.chosen.total < best.chosen.total) best = { groups, ...tried };
	}
	groups = best.groups;
	let { shown, lay, chosen } = best;


	let result = plan(lay, Infinity, []);
	let applied: readonly number[] = [];
	if (result.total > budget) {
		// The slowest ramps that fit with the merges chosen.
		const { merges } = chosen;
		applied = merges;
		let lo = 0;
		let hi = Math.max(...own);
		for (let k = 0; k < 40; k++) {
			const mid = (lo + hi) / 2;
			if (plan(lay, mid, merges).total <= budget) lo = mid;
			else hi = mid;
		}
		result = plan(lay, lo, merges);
	}

	const starts: number[] = [];
	let total = 0;
	for (const d of result.d) {
		starts.push(total);
		total += d;
	}
	const beat = steps.map((_, i) => i);
	for (const g of applied) for (let s = groups[g].from; s < groups[g].to; s++) beat[s] = groups[g].from;
	const inClosing = new Array<boolean>(n).fill(false);
	for (const r of closing) for (let s = rounds[r].from; s < rounds[r].to; s++) inClosing[s] = true;
	const fit: Fit = { budget, merges: applied.length, picked: applied.filter((g) => within(g, picked)).length, most: Math.max(0, ...applied.map((g) => groups[g].rounds.length)), held: 0, closing: 0, rest: 0 };
	result.d.forEach((d, i) => {
		if (held[i]) fit.held += d;
		else if (inClosing[i]) fit.closing += d;
		else fit.rest += d;
	});
	return { durations: result.d, starts, total, held, merged: result.merged, beat, rounds, shown, closing: [...closing].sort((a, b) => a - b), fit };
}

export interface PaceProblem {
	/** `fail` breaks the pace rules; `note` is worth a look (a short run). */
	level: 'fail' | 'note';
	message: string;
}

/** What is wrong with a schedule's pace: a run past `LIMIT`, a step under `SEEN`, a beat under `BEAT`, a jump to fast. */
export function paceProblems(s: Schedule): PaceProblem[] {
	const out: PaceProblem[] = [];
	const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
	const f = s.fit;
	if (s.total > LIMIT + 1) {
		const where = f
			? `; with every group it may merge already merged (${f.merges}), held steps take ${sec(f.held)}, closing rounds ${sec(f.closing)}, every other step ${sec(f.rest)} at its fastest`
			: '';
		out.push({
			level: 'fail',
			message: `runs ${sec(s.total)}, past ${sec(LIMIT)}${where}: shorten the holds, mark its repeats with \`round\` (or its steps with \`group\`) so they can merge into beats, or record fewer steps`
		});
	}
	else if (f && s.total > f.budget + 1)
		out.push({
			level: 'note',
			message: `runs ${sec(s.total)}, past its ${sec(f.budget)} budget: with every skimmed group it may merge already merged (${f.merges}), held steps take ${sec(f.held)}, closing rounds ${sec(f.closing)} and the rounds picked to show stand`
		});
	if (f && f.most > 1) out.push({ level: 'note', message: `joins up to ${f.most} rounds into one beat: one beat per round still ran past its budget` });
	if (f && f.picked > 0)
		out.push({ level: 'note', message: `merges ${f.picked} groups in the rounds picked to show: with every other skimmed group merged, ramps at ${SEEN} ms still ran past ${sec(LIMIT)}` });
	const blur = s.durations.findIndex((d, i) => !s.merged[i] && d < SEEN - 1e-6);
	if (blur >= 0) out.push({ level: 'fail', message: `step ${blur} plays ${Math.round(s.durations[blur])} ms, under ${SEEN} ms` });
	// Nothing is skipped: every merged step lands in a beat that plays, and a beat is long enough to read.
	for (let i = 0; i < s.durations.length; i++) {
		if (!s.merged[i]) continue;
		let end = i;
		while (end < s.durations.length && s.merged[end]) end++;
		if (end >= s.durations.length || s.merged[end] || s.durations[end] < BEAT - 1e-6 || s.beat[end] > i) {
			out.push({ level: 'fail', message: `merges steps ${i} to ${end - 1} into no beat of at least ${BEAT} ms` });
			break;
		}
		i = end;
	}
	let last = -1;
	for (let i = 0; i < s.durations.length; i++) {
		if (s.merged[i] || s.held[i]) continue;
		if (last >= 0 && s.durations[i] * SPEEDUP < s.durations[last] - 1e-6) {
			out.push({ level: 'fail', message: `jumps from ${Math.round(s.durations[last])} ms to ${Math.round(s.durations[i])} ms at step ${i}, faster than ${SPEEDUP}x` });
			break;
		}
		last = i;
	}
	if (s.total > 0 && s.total < SHORT) out.push({ level: 'note', message: `runs ${sec(s.total)}, under ${sec(SHORT)}` });
	return out;
}

/** The step showing `ms` after the start, clamped to the run. A merged step takes no time, so while playing the beat after it shows instead. */
export function indexAt(s: Pick<Schedule, 'starts'>, ms: number): number {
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
