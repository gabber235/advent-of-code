import { band, enter, fill, forVersion, leave, phase, phaseStarts, slot, STAGE_PACE, staging, type PaceRun, type StageStep } from '#lib/replay/stage/index.js';
import { SHOW, type PaceHints, type Round } from '#lib/replay/timeline/schedule.js';
import { roundMarks } from '#lib/replay/timeline/rounds.js';

/**
 * Day 1 on stage, one script per version, because each version builds different things. The input
 * (the shed's code list) hangs along the top; the Christmas train stands on the track at the bottom.
 *
 * v1 runs one chain: each code goes through the lazy sequence's stations onto the `eachCount()`
 * floor, the floor's tags become entry cards, the sort lays them out again, and the train takes the
 * first three and multiplies their keys into the engine's plate.
 *
 * v2 counts into a map on the shed floor, then keeps the top three in two fixed arrays on three flat
 * cars, stencilling values from car to car.
 *
 * v3 keeps two arrays as long as the input on one long train: a lamp scans for each number's car and
 * the deep blue `j` mark bubbles each count forward; the engine multiplies the first (or last) three.
 */
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const v1 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.26, 66, 130)), fill('main')],
	phases: [
		phase('count', { part: 1, lines: range(7, 10) }, [enter('input', 'input', 'source'), enter('chain', 'chain', 'main', { bind: null })], { watch: ['it', 'it.toInt()'] }),
		phase('order', { part: 1, lines: range(11, 14) }, [leave('input'), enter('train', 'train1', 'track', { bind: null })], { watch: ['it.value', 'it.key'] }),
		phase('return', { part: 1, lines: [15] }, [], { watch: ['acc', 'i'] }),
		phase('count', { part: 2, lines: range(19, 22) }, [leave('train'), leave('chain'), enter('input', 'input', 'source'), enter('chain 2', 'chain', 'main', { bind: null })], { watch: ['it', 'it.toInt()'] }),
		phase('order', { part: 2, lines: range(23, 26) }, [leave('input'), enter('train', 'train1', 'track', { bind: null })], { watch: ['it.value', 'it.key'] }),
		phase('return', { part: 2, lines: [27] }, [], { watch: ['acc', 'i'] })
	]
});

const v2 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.42, 112, 220)), fill('floor')],
	phases: [
		phase('count', { part: 1, lines: [15, 16, 17, 19] }, [enter('input', 'input', 'source'), enter('counts', 'floor', 'floor', { bind: null })], { watch: ['number', 'v'] }),
		phase('top 3', { part: 1, lines: range(22, 34) }, [leave('input'), enter('train', 'train2', 'track', { bind: null })], { watch: ['key', 'value', 'i'] }),
		phase('return', { part: 1, lines: [39] }, [], { watch: ['acc', 'i'] }),
		phase('count', { part: 2, lines: [15, 16, 17, 19] }, [leave('train'), leave('counts'), enter('input', 'input', 'source'), enter('counts 2', 'floor', 'floor', { bind: null })], { watch: ['number', 'v'] }),
		phase('top 3', { part: 2, lines: range(22, 34) }, [leave('input'), enter('train', 'train2', 'track', { bind: null })], { watch: ['key', 'value', 'i'] }),
		phase('return', { part: 2, lines: [39] }, [], { watch: ['acc', 'i'] })
	]
});

const v3 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.18, 56, 96)), fill('main')],
	phases: [
		phase('setup', { part: 1, lines: range(11, 14) }, [enter('input', 'input', 'source'), enter('cars', 'cars', 'main', { bind: null })], { watch: ['lines'] }),
		phase('count + order', { part: 1, lines: range(17, 32) }, [], { watch: ['number', 'i', 'target', 'j'] }),
		phase('return', { part: 1, lines: range(39, 43) }, [leave('input'), enter('engine', 'engine3', 'track', { bind: null, from: 'input' })], { watch: ['i', 'result'] }),
		phase('setup', { part: 2, lines: range(47, 50) }, [leave('engine'), leave('cars'), enter('input', 'input', 'source'), enter('cars 2', 'cars', 'main', { bind: null })], { watch: ['lines'] }),
		phase('count + order', { part: 2, lines: range(53, 68) }, [], { watch: ['number', 'i', 'target', 'j'] }),
		phase('return', { part: 2, lines: range(75, 83) }, [leave('input'), enter('engine', 'engine3', 'track', { bind: null, from: 'input' })], { watch: ['i', 'j', 'result'] })
	]
});

const scripts = { 1: v1, 2: v2, 3: v3 };
export default scripts;

/** The lines each version reads a code on: the input tears off a slip for each. */
export const TAKES: Record<number, readonly number[]> = { 1: [7, 19], 2: [16], 3: [17, 53] };

/** The lines that only look at the input (v3): it counts the line breaks, then wraps the lazy `numbers` round them. */
export const SETUP: Record<number, { count: readonly number[]; lazy: readonly number[] }> = { 3: { count: [11, 47], lazy: [12, 48] } };

/**
 * Each version's repeats, for the kit's rounds: a round opens on each step of an `open` line and goes on
 * over its loop's `body` lines. A crate (v1's chain, v2's count, v3's scan and bubble for one code), one
 * entry through v1's sort, take or map, one car v2 offers an entry to, one car v3's part 2 return
 * checks for a count. The picks into a product are no round: each is held and never merges.
 */
interface Loop {
	open: readonly number[];
	body: readonly number[];
}
const LOOPS: Record<number, readonly Loop[]> = {
	1: [
		{ open: [7, 19], body: [8, 9, 10, 20, 21, 22] },
		{ open: [12, 24], body: [] },
		{ open: [13, 25], body: [] },
		{ open: [14, 26], body: [] }
	],
	2: [
		{ open: [16], body: [17] },
		// Each car the loop offers an entry to is a round (`i`, 27): a car load. The entry's read (26) is a round of its own.
		{ open: [26, 27], body: [28, 30, 31, 33, 34] }
	],
	3: [
		{ open: [17, 53], body: [...range(18, 32), ...range(54, 68)] },
		{ open: [76], body: [77] }
	]
};

/**
 * A carry inside a merged beat plays its short version: on Chain, Floor and Train2 the crane rides once
 * to where the beat leaves it and each load the beat moved drops or is pressed in place, so the beat
 * needs no carrier's trip per load (Cars shows a beat's end state, as before). Only so do the runs with the most carries fit 60 s; a carry that plays on
 * its own keeps its whole trip and its least time.
 */
const BEAT_CARRY = 300;
/** A crane carrying a crate or card across the floor in about half its step, so it keeps a carrier's pace (craft guide: nothing faster than about 3 px a ms). */
const ACROSS = { first: 680, least: 560, beat: BEAT_CARRY };
/** A stencil or a plate carried to the next car. */
const CAR = { first: 620, least: 380, beat: BEAT_CARRY };
/** v2's stencil from the cradle over the engine to car `i`, across the train. */
const LONG = { first: 1000, least: 1000, beat: BEAT_CARRY };
/** v2's crate carried onto the shed floor. */
const DROP = { first: 760, least: 760, beat: BEAT_CARRY };
/** v2's shift of a stencil down a car: the crane comes over from where it last pressed, then carries. */
const SHIFT = { first: 680, least: 600, beat: BEAT_CARRY };
/** v1's order: a card lifted from the sorted row and carried along the train to its car, the whole floor wide. */
const ORDER = { first: 760, least: 760, beat: BEAT_CARRY };
const CARRIES: Record<number, Record<number, { first: number; least: number }>> = {
	1: { 10: ACROSS, 22: ACROSS, 12: ORDER, 13: ORDER, 14: ORDER, 24: ORDER, 25: ORDER, 26: ORDER },
	2: { 17: DROP, 33: LONG, 34: LONG, 30: SHIFT, 31: SHIFT },
	// 78: part 2's `j` mark walks back a car to each pick.
	3: { 21: ACROSS, 57: ACROSS, 31: CAR, 32: CAR, 67: CAR, 68: CAR, 78: { first: 700, least: 700 } }
};
/** A part's last step, its finish beat (on v1 and v2 it also carries the third pick, as long as each of the first two trips). */
const FINISH: Record<number, number> = {
	1: STAGE_PACE.chapter,
	// Its trip takes a larger share of the step (Train2), so it is still as long as each of the first two.
	2: 2100,
	3: 1400
};
/**
 * Part 2's copy of part 1's lines (v1's chain, v3's setup and scan; v2 shares one `solve`): the same
 * statement was already seen in part 1, so it plays as familiar, not as a line running for the first time.
 */
const KIN: Record<number, { from: number; to: number; shift: number }> = {
	1: { from: 19, to: 26, shift: 12 },
	3: { from: 47, to: 68, shift: 36 }
};
/** v3's product lines: each carries one code to the engine on a whole lit trip (to 94% of the step, see Engine3). */
const PICKS: Record<number, Record<number, number>> = {
	// Part 2 picks the last three codes, from cars further down the train than part 1's first three.
	3: { 41: 1150, 79: 1300 }
};

/**
 * The day's pace for the kit's schedule. Each repeat is a round (`LOOPS`) and each loop is its own ramp
 * stretch: its rounds that run a line for the first time play (`cover`), the rest skim, and the kit
 * fits the ramps to the budget, merges rounds into beats where it must and eases each stretch out on
 * its last round.
 * Held: a part's finish and v3's picks. A crane's carry has a least time (`move`), so the trolley keeps
 * a carrier's pace however fast the stretch around it skims; inside a merged beat it plays its short
 * version (`BEAT_CARRY`).
 */
export function pace(steps: readonly StageStep[], { version }: PaceRun): PaceHints<StageStep> {
	const loops = LOOPS[version];
	const starts = phaseStarts(forVersion(scripts, version), steps).filter((s): s is number => s !== null);
	const chapter: number[] = [];
	let c = -1;
	steps.forEach((_, i) => chapter.push((c = starts.includes(i) ? i : c)));
	const marks = roundMarks(steps, {
		opens: (step) => {
			const loop = loops.findIndex((l) => l.open.includes(step.line));
			return loop >= 0 ? loop : null;
		},
		inside: (step, loop) => loops[loop].body.includes(step.line),
		breaks: (_, i) => starts.includes(i)
	});
	const round = marks.map((m) => m?.key);
	const loopOf = marks.map((m) => m?.group);
	const last = (i: number) => i === steps.length - 1 || steps[i + 1].part !== steps[i].part;
	const carries = CARRIES[version];
	const picks = PICKS[version] ?? {};
	const kin = KIN[version];
	return {
		// A line's first run plays at the ordinary pace, not 1.4 times it, and a line speeds up after
		// its second run, not its third: v3's first pass through its scan runs sixteen new lines beside
		// eight held beats and carries kept at a carrier's pace, and only so does its run fit in 60 s.
		first: 1,
		learn: 2,
		kind: (step) => (kin && step.part === 2 && step.line >= kin.from && step.line <= kin.to ? step.line - kin.shift : step.line),
		round: (_, i) => round[i],
		ramp: (_, i) => (loopOf[i] === undefined ? chapter[i] : `${chapter[i]}:${loopOf[i]}`),
		hold: (step, i) => (last(i) ? FINISH[version] : picks[step.line]),
		move: (step) => carries[step.line],
		// A carry's line never plays under its least time, so it needs no round in full to be seen.
		show: (rounds) => cover(rounds, new Set(Object.keys(carries).map(Number)))
	};
}

/** v1's sorts (`sortedByDescending`, `sortedBy`, by their part 1 `kind`) and the most entries a sort plays every card of. */
const SORTS = new Set<string | number>([12]);
const SORT_ALL = 6;

/**
 * Which rounds play in full: per repeat its first round, then each round that runs a line for the first
 * time (v3's first car to count up, its first swap); a line part 1 ran (its `kind`) has run in part 2.
 * So each line's first run is in a round that plays (the kit keeps a first run at its own pace), and a
 * viewer sees every line slowly before it skims; everything else skims, and the last round of each
 * repeat (which the kit never merges) eases the stretch out. Lines in `seen` (a carry, which keeps its
 * least time even skimmed) never call for a round of their own.
 */
export function cover(rounds: readonly Round[], seen: ReadonlySet<string | number> = new Set()): number[] {
	const repeats = new Map<string | number, number[]>();
	rounds.forEach((r, i) => repeats.set(r.repeat, [...(repeats.get(r.repeat) ?? []), i]));
	const out: number[] = [];
	const have = new Set<string | number>();
	for (const members of repeats.values()) {
		// A short repeat plays every round (v1's three loads onto the train), and so does a sort short
		// enough to watch card by card (the example's six entries), so its row fills one card per step.
		const sorting = members.every((i) => [...rounds[i].kinds.keys()].every((k) => SORTS.has(k)));
		if (members.length <= SHOW || (sorting && members.length <= SORT_ALL)) {
			out.push(...members);
			continue;
		}
		members.forEach((i, at) => {
			const kinds = [...rounds[i].kinds.keys()].filter((k) => !seen.has(k));
			if (at > 0 && kinds.every((k) => have.has(k))) return;
			for (const k of kinds) have.add(k);
			out.push(i);
		});
	}
	return out.sort((a, b) => a - b);
}
