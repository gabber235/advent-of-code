import { band, enter, fill, leave, phase, slot, staging, type StageStep, type Watched } from '#lib/replay/stage/index.js';
import { firstRounds, roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';

/**
 * Day 8 on stage: the word pass. The code never writes the string out, so the stage draws where its
 * letters would be: a paper ribbon, the seed's cells at its head and the rest of the tape on a log
 * scale. Each password letter puts a pointer down at its position; the copy that wrote it is bracketed
 * on the ribbon and opened in the copy lens below (the window over the tail, joined by crossed mirror
 * strands), and the pointer hops back to the window letter it was copied from, hop after shrinking hop,
 * until it lands in the seed and its letter drops into the password tray. Part 2 unspools the ribbon to
 * a hundred trillion letters first.
 *
 * The slots: the `Pass` card on top (`card`), one band under it (`source`) that holds the input while
 * the code parses, the password tray while it traces letters and the result as it returns (they take
 * turns, so the band never opens or closes once the ribbon is on stage and the ribbon keeps its size),
 * the lens along the bottom (`lens`) and the ribbon in the rest. The card stays where it is from the
 * first step to the last.
 */
export default staging({
	slots: [
		// A phone's stage is about 300 px tall: the bands there are as small as their actors allow, so
		// the ribbon keeps about 70 px (the lens stands its end labels beside its rows to fit).
		slot('card', band('top', 0.14, 50, 64), band('top', 0.1, 34, 36)),
		slot('source', band('top', 0.2, 84, 112), band('top', 0.18, 56, 58)),
		slot('lens', band('bottom', 0.26, 96, 150), band('bottom', 0.2, 70, 72)),
		fill('main')
	],
	phases: [
		phase('parse', { part: 1, lines: [31, 32] }, [enter('input', 'input', 'source', { bind: null }), enter('pass', 'pass', 'card', { bind: null, from: 'input' })], {
			watch: ['it', watched('seed'), 'start', 'length']
		}),
		// The tray is born from the input it replaces in the band (the input switches off as the tray's
		// slots rise), so no leave plays before the entrances and the step's own change starts early.
		phase('password', { part: 1, lines: [27, 18, 11, 12, 13, 21, 22, 19, 24] }, [leave('input'), enter('ribbon', 'ribbon', 'main', { bind: null, from: 'pass' }), enter('password', 'tray', 'source', { bind: null, from: 'input' }), enter('lens', 'lens', 'lens', { bind: null, from: 'ribbon' })], {
			watch: ['it', 'p', 'step', watched('lengthAfter(step - 1)', true), 'offset', watched('seed[(p - 1).toInt()]', true)]
		}),
		phase('return', { part: 1, lines: [35] }, [leave('password'), enter('result', 'result', 'source', { bind: 'result', from: 'password' })]),
		phase('parse', { part: 2, lines: [31, 32] }, [leave('result'), enter('input', 'input', 'source', { bind: null })], { watch: ['it', watched('seed'), 'start', 'length'] }),
		phase('shift', { part: 2, lines: [37] }, [leave('input'), enter('password', 'tray', 'source', { bind: null, from: 'input' })], { watch: ['shift'] }),
		phase('password', { part: 2, lines: [27, 18, 11, 12, 13, 21, 22, 19, 24] }, [], {
			watch: ['it', 'p', 'step', watched('lengthAfter(step - 1)', true), 'offset', watched('seed[(p - 1).toInt()]', true)]
		}),
		phase('return', { part: 2, lines: [37] }, [leave('password'), enter('result', 'result', 'source', { bind: 'result', from: 'password' })])
	]
});

/** A watched variable; `fold` lets the watch fold it away first on a narrow row. */
function watched(name: string, fold = false): Watched {
	return { name, fold };
}

/** What a step does, for familiarity and each move's length. */
export type Event = 'line' | 'stamp' | 'shift' | 'slot' | 'drop' | 'aim' | 'right' | 'left' | 'count' | 'hop' | 'land' | 'read' | 'join' | 'return';

export function eventOf(step: StageStep): Event {
	switch (step.line) {
		case 31:
			return 'line';
		case 32:
			return 'stamp';
		case 27:
			return 'password' in step.data ? 'join' : 'slot';
		case 18:
			return 'drop';
		case 11:
			return 'aim';
		case 12:
			return 'right';
		case 13:
			return 'left';
		case 21:
			return 'count';
		case 22:
			return 'hop';
		case 19:
			return 'land';
		case 24:
			return 'read';
		case 37:
			return 'shift' in step.data ? 'shift' : 'return';
		default:
			return 'return';
	}
}

/** The steps of one hop through a copy, which a merged beat plays as one move. */
const HOP: ReadonlySet<Event> = new Set(['aim', 'right', 'left', 'count', 'hop']);

/**
 * How long each kind of move needs the first time (`first`, ms) and the least its repeats may take
 * (`least`). The pointer's hop and the letter dropping into the tray keep time enough to follow; the
 * fences ticking may go fast.
 */
const MOVES: Partial<Record<Event, { first: number; least: number; beat?: number }>> = {
	line: { first: 650, least: 300 },
	stamp: { first: 1000, least: 600 },
	shift: { first: 3200, least: 2600 },
	slot: { first: 900, least: 60 },
	// The pointer flies most of the tape's width to its next position (part 2's are all near the far
	// end): even skimmed it keeps time enough to be seen travelling, never a leap in a frame or two.
	drop: { first: 750, least: 170, beat: 220 },
	// The lens slides and re-divides its rows on an aim, often across scales: even skimmed it takes
	// several frames, never three.
	aim: { first: 1000, least: 120 },
	right: { first: 420, least: 50 },
	left: { first: 420, least: 50 },
	count: { first: 800, least: 70 },
	hop: { first: 1000, least: 90, beat: 140 },
	land: { first: 650, least: 60 },
	read: { first: 1000, least: 100, beat: 140 },
	join: { first: 1000, least: 700 }
};

/** How long each finish holds, and the first landing of each part, ms. */
const FINISH = 1600;
const LANDING = 800;

/** Each step's round (one letter, from its slot on line 27 to its read on line 24) and hop. */
const marks = (steps: readonly StageStep[]) => {
	const rounds = roundKeys(steps, {
		opens: (step) => (eventOf(step) === 'slot' ? `letter${step.part}` : null),
		breaks: (step) => ['join', 'return', 'shift', 'line', 'stamp'].includes(eventOf(step))
	});
	// A hop's five steps are one group; the slot lighting and the pointer dropping are another, and the
	// landing and the read a third, so a merged letter still shows the pointer going down, each hop, and
	// the letter dropping into its slot.
	const hops: (string | undefined)[] = [];
	let hop = 0;
	steps.forEach((step, i) => {
		const ev = eventOf(step);
		if (ev === 'aim' || ev === 'slot' || ev === 'land') hop++;
		hops[i] = HOP.has(ev) || ev === 'slot' || ev === 'drop' || ev === 'land' || ev === 'read' ? `g${hop}` : undefined;
	});
	return { rounds, hops };
};

/** The pace hints: familiarity by what a step does, each move's length, letters as rounds and hops as groups. */
export const pace = (steps: readonly StageStep[]) => {
	const { rounds, hops } = marks(steps);
	const firstRead = new Set([1, 2].map((part) => steps.findIndex((s) => s.part === part && s.line === 24)));
	return {
		kind: (step: StageStep) => (step.line === 31 || step.line === 32 ? eventOf(step) : `${step.part}:${eventOf(step)}`),
		move: (step: StageStep) => MOVES[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => rounds[i],
		group: (_: StageStep, i: number) => hops[i],
		// The first letter of each part plays in full, every hop of it; the rest skim in the part's ramp.
		show: (all: readonly Round[]) => firstRounds(all),
		hold: (step: StageStep, i: number) => {
			const ev = eventOf(step);
			if (ev === 'return') return FINISH;
			if (ev === 'read' && firstRead.has(i)) return LANDING;
			return undefined;
		},
		learn: 2,
		fade: 0.75,
		budget: 56_000
	};
};
