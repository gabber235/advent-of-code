import { band, enter, fill, leave, phase, slot, staging, type StageStep } from '#lib/replay/stage/index.js';
import { firstRounds, roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';
import { eventOf, type Event } from './model';

/**
 * Day 11 on stage: the warehouse hall as one endless number line. Each part types the backup printout
 * in and parses it line by line into `program`, a row per instruction. Part 1 runs `fold(2026)`: a
 * needle starts on pi's item number, and each row's fixtures drop onto the line in turn (a gate post,
 * a slide arrow or a mirror); the needle meets the gate, then slides along or swings over the mirror,
 * or stays at a shut gate. Part 2 rolls the hall out to a hundred quadrillion shelves each way and
 * marches the whole band through the same fixtures: each segment lifts off the skyline, the gate cuts
 * it, the working piece slides or flips, and `flatten` drops each piece's two ticks onto the change
 * rail and sweeps along it, raising the new skyline block by block. At the end a needle drops on 2026
 * and the stack it hits lights up.
 *
 * The slots: the input (and each result) on top, the printout in a column on the right (a band under
 * the input on a phone), the hall in the rest.
 */
export default staging({
	// The input gets its own slot: on a phone it needs a deep band to keep its lines readable while the
	// hall is not on stage yet; a result needs only a short one. On a wide stage both are the same band.
	slots: [
		slot('deck', band('top', 0.22, 60, 120), band('top', 0.4, 120, 190)),
		slot('source', band('top', 0.22, 60, 120), band('top', 0.18, 60, 96)),
		slot('side', band('right', 0.28, 150, 250), band('top', 0.2, 66, 92)),
		fill('main')
	],
	phases: [
		phase('parse', { part: 1, lines: [155] }, [enter('input', 'input', 'deck', { bind: null }), enter('program', 'program', 'side', { bind: null, from: 'input' })], {
			watch: [{ name: 'it', fold: true }, 'instructions']
		}),
		phase('fold', { part: 1, lines: [63, 64, 65, 90, 91, 92] }, [leave('input'), enter('hall', 'hall', 'main', { bind: null, from: 'program' })], {
			watch: ['instruction', 'acc', { name: 'condition.check(acc)', fold: true, shows: (s) => s.line !== 63 && s.line !== 90 }]
		}),
		phase('return', { part: 1, lines: [157] }, [enter('result', 'result', 'source', { bind: 'answer' })]),
		phase('parse', { part: 2, lines: [164] }, [leave('result'), enter('input', 'input', 'deck', { bind: null })], { watch: [{ name: 'it', fold: true }, 'instructions'] }),
		phase('band', { part: 2, lines: [167, 169] }, [leave('input')], { watch: ['bound', 'segments'] }),
		phase('fold', { part: 2, lines: [170, 171, 69, 96, 25, 26, 28, 38, 39, 41, 48, 73, 77, 100, 104, 172, 186, 187, 194, 195, 198, 200, 203] }, [], {
			watch: [
				{ name: 'instruction', fold: true },
				'segments',
				{ name: 'segment.range', shows: inApply },
				{ name: 'segment.count', shows: inApply },
				{ name: 'applyingRange', fold: true, shows: (s) => inApply(s) && ![171, 69, 96].includes(s.line) },
				{ name: 'passiveRange', fold: true, shows: (s) => inApply(s) && ![171, 69, 96].includes(s.line) },
				{ name: 'range', shows: (s) => s.line === 186 || s.line === 187 },
				{ name: 'count', shows: (s) => s.line === 186 || s.line === 187 || inSweep(s) },
				{ name: 'start', fold: true, shows: inSweep },
				{ name: 'end', fold: true, shows: inSweep },
				{ name: 'result', shows: inSweep }
			]
		}),
		phase('filter', { part: 2, lines: [173] }, [], { watch: ['2026L in it.range'] }),
		phase('return', { part: 2, lines: [174] }, [enter('result', 'result', 'source', { bind: 'answer' })])
	]
});

/** A step inside `apply(range)`: from the segment lifting to the pieces it made. */
function inApply(step: StageStep): boolean {
	return (step.line === 171 && !('pieces' in step.data)) || [69, 96, 25, 26, 28, 38, 39, 41, 48, 73, 77, 100, 104].includes(step.line);
}
/** A step of `flatten`'s sweep along the change rail. */
function inSweep(step: StageStep): boolean {
	return [194, 195, 198, 200].includes(step.line);
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the least its repeats
 * may take it to (`least`). A needle sliding or flipping over its mirror, a cut and a piece swinging
 * over keep time enough to follow; a tick dropping on the rail and a sweep step may go fast.
 */
const MOVES: Partial<Record<Event, { first: number; least: number; beat?: number }>> = {
	parse: { first: 650, least: 60, beat: 110 },
	pointer: { first: 800, least: 100 },
	check: { first: 700, least: 100, beat: 100 },
	slide: { first: 900, least: 160, beat: 100 },
	flip: { first: 1100, least: 200, beat: 110 },
	open: { first: 1400, least: 600 },
	band: { first: 900, least: 500 },
	lift: { first: 300, least: 70 },
	reach: { first: 200, least: 50 },
	cut: { first: 650, least: 90 },
	side: { first: 260, least: 60 },
	whole: { first: 260, least: 60 },
	slide2: { first: 650, least: 100 },
	flip2: { first: 550, least: 120 },
	stay: { first: 220, least: 50 },
	hang: { first: 400, least: 80 },
	tickL: { first: 260, least: 50 },
	tickR: { first: 260, least: 50 },
	sweep: { first: 260, least: 50 },
	gap: { first: 300, least: 50 },
	stretch: { first: 380, least: 60 },
	rise: { first: 320, least: 60 },
	skyline: { first: 360, least: 100 },
	move: { first: 1400, least: 160, beat: 140 },
	settle: { first: 900, least: 120, beat: 110 },
	filter: { first: 1800, least: 1200 }
};

/**
 * On the example a pass traced in one step moves every piece at once and there are only nine such
 * passes: even skimmed, each keeps time to see its cuts, slides and flips land and its skyline settle.
 * On the developer's input all 169 passes are traced that way and skim at the floor above.
 */
const EXAMPLE_MOVES: Partial<Record<Event, { first: number; least: number; beat?: number }>> = {
	move: { first: 600, least: 240, beat: 240 },
	settle: { first: 800, least: 180, beat: 180 }
};

/** Lines of the parse a round carries: a dozen, so a long printout parses in a few beats. */
const LINES = 12;

/** The rounds: each dozen lines parsed, each pass of a fold. */
const roundsOf = (steps: readonly StageStep[]) =>
	roundKeys(steps, {
		opens: (step) => {
			const ev = eventOf(step);
			if (ev === 'parse') return (Number(step.data.instructions) - 1) % LINES === 0 ? 'lines' : null;
			if (ev === 'pointer') return `pass${step.part}`;
			return null;
		},
		breaks: (step) => [157, 167, 169, 173, 174].includes(step.line)
	});

/**
 * The groups a merged beat may play as one move: four lines of the parse; one segment of a pass (its
 * lift, gate, cut and move); one piece's two ticks; one point of the sweep and its block.
 */
const groupsOf = (steps: readonly StageStep[]) => {
	let seg = 0;
	return steps.map((step, i) => {
		const ev = eventOf(step);
		if (ev === 'parse') return `p${step.part}.${Math.floor((Number(step.data.instructions) - 1) / 4)}`;
		if (ev === 'lift') seg = i;
		if (inApply(step)) return `g${seg}`;
		if (ev === 'tickL') return `t${i}`;
		if (ev === 'tickR') return `t${i - 1}`;
		if (ev === 'sweep') seg = i;
		if (inSweep(step)) return `w${seg}`;
		return undefined;
	});
};

/** How long each finish holds, ms. */
const FINISH = 1300;

/** The pace hints: familiarity keyed by what a step does, each move's length, and the rounds. */
export const pace = (steps: readonly StageStep[]) => {
	const keys = roundsOf(steps);
	const groups = groupsOf(steps);
	// The first slide, the first flip, the first shut gate and the first cut hold a moment longer.
	const firsts = new Set<number>();
	const first = (f: (s: StageStep) => boolean) => {
		const i = steps.findIndex(f);
		if (i >= 0) firsts.add(i);
	};
	first((s) => s.line === 92);
	first((s) => (s.line === 64 || s.line === 91) && s.data['condition.check(acc)'] === false);
	first((s) => s.line === 28 || s.line === 41);
	// The developer's input traces no input text in its parse (`it` is null there).
	const example = steps.some((s) => s.line === 155 && typeof s.data.it === 'string');
	// On the example, pass 11's flatten piles everything into one stack of 40: it lands at its own pace.
	const pile = example ? settleOf(steps, 11) : -1;
	const moves = example ? { ...MOVES, ...EXAMPLE_MOVES } : MOVES;
	return {
		// Part 2's parse reads the same printout as part 1's, so it plays as a familiar repeat.
		kind: (step: StageStep) => (eventOf(step) === 'parse' ? 'parse' : `${step.part}:${eventOf(step)}`),
		move: (step: StageStep) => moves[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => keys[i],
		// On the example a pass traced in one step never merges: its pointer, its move and its settle each
		// keep their own beat. The developer's 169 such passes merge as their rounds.
		// Nor does pass 1's sweep along the change rail: it skims, but each tick and block keeps its own step.
		group: (step: StageStep, i: number) => (example && step.part === 2 && (coarse(steps, i) || swept(steps[i])) ? undefined : (groups[i] ?? keys[i])),
		// The first pass of each fold plays in full, except on the example's part 2: there pass 7 does, the
		// big fold traced item by item (its gate splits, its mirror flips, its passive pieces stay), and pass
		// 11, which piles everything into one stack of 40. Pass 1's sweep skims step by step, and the example's
		// other passes are traced as one step each for the apply and the flatten, beats of their own.
		show: (rounds: readonly Round[]) =>
			firstRounds(rounds, { first: (r) => (example ? r.key === 'pass1' : String(r.key).startsWith('pass')), also: (r) => example && featured(steps, r) }),
		hold: (step: StageStep, i: number) => {
			if (eventOf(step) === 'end') return FINISH;
			if (firsts.has(i)) return 700;
			if (i === pile) return PILE;
			return undefined;
		},
		learn: 2,
		fade: 0.7,
		// Eight chapters hold 2.4 s each: the run aims at the limit so pass 7 and the sweep play step by step
		// and no skimmed rounds join into one beat.
		budget: 59_800
	};
};

/** A step of a part 2 pass traced in one step each for its apply and its flatten: its pointer, its move or its settle. */
function coarse(steps: readonly StageStep[], i: number): boolean {
	const ev = eventOf(steps[i]);
	if (ev === 'move' || ev === 'settle') return true;
	return ev === 'pointer' && eventOf(steps[i + 1] ?? steps[i]) === 'move';
}

/** A step of a flatten traced point by point: the pieces hanging, their ticks, the sweep, the new skyline. */
function swept(step: StageStep): boolean {
	return ['hang', 'tickL', 'tickR', 'sweep', 'gap', 'stretch', 'rise', 'skyline'].includes(eventOf(step));
}

/** How long the pile of 40 takes to land, ms: its pieces drop into one stack over the whole hold. */
const PILE = 1200;

/** The step where part 2's pass `pass` settles its pieces into the new skyline, or -1. */
function settleOf(steps: readonly StageStep[], pass: number): number {
	let at = 0;
	return steps.findIndex((s) => {
		if (s.part === 2 && eventOf(s) === 'pointer') at = Number(s.data.pass);
		return s.part === 2 && at === pass && eventOf(s) === 'settle';
	});
}

/**
 * A pass on the example worth playing in full besides the first: 7 of part 2, the big fold, traced item
 * by item (its mirror folds the top end back onto itself), and 11, the pile of 40.
 */
function featured(steps: readonly StageStep[], r: Round): boolean {
	const s = steps[r.from];
	return !!s && s.part === 2 && eventOf(s) === 'pointer' && [7, 11].includes(Number(s.data.pass));
}

/**
 * The runs allowed under 30 s, each with its reason (`extras/pace.test.ts` fails any other short run).
 * None: both inputs play both parts.
 */
export const short: Record<string, string> = {};
