import { band, enter, fill, leave, move, phase, slot, staging, type StageStep, type Watched } from '#lib/replay/stage/index.js';
import { roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';

/**
 * Day 5 on stage: the break room microwave. Part 1 parses the input into the microwave's keypad, key
 * by key; then three rounds of presses send every value in `values` through the screen once per key,
 * each result dropping into `newValues` and `foundValues` (the tray), and `values = newValues` lifts
 * the new row up. Part 2 parses again; the microwave moves aside for a map of its four digit screen
 * (rows the first two digits, columns the last two), and a conveyor of numbers (`checking`) feeds it one
 * value at a time: each key's result lights its cell when it is new and rides back onto the belt, and a
 * result of five digits spills off the screen and is dropped. Each part ends on its returned sum.
 *
 * The slots: the input (and each result) on top, the microwave or the chip grids in a column on the
 * right (a column on a phone too, as day 2), a tray along the bottom of the rest for `foundValues` and
 * then the belt, so the belt's front meets the microwave's door; the rest is the microwave, then the map.
 */
export default staging({
	slots: [slot('source', band('top', 0.2, 64, 120), band('top', 0.18, 56, 84)), slot('side', band('right', 0.32, 100, 300)), slot('tray', band('bottom', 0.24, 70, 130), band('bottom', 0.26, 70, 110)), fill('main')],
	phases: [
		phase('parse', { part: 1, lines: [89] }, [enter('input', 'input', 'source'), enter('oven', 'oven', 'main', { bind: null, from: 'input' })], { watch: ['operations'] }),
		phase(
			'press',
			{ part: 1, lines: [91, 92, 93, 94, 95, 96, 97, 98, 99, 103] },
			[leave('input'), enter('found', 'found', 'tray', { bind: null, from: 'oven' }), enter('sets', 'sets', 'side', { bind: null, from: 'oven' })],
			{ watch: ['step', 'operation', watched('value'), watched('newValue'), watched('foundValues.size', true)] }
		),
		phase('return', { part: 1, lines: [106] }, [enter('result', 'result', 'source', { bind: 'foundValues.sum()', from: 'found' })], { watch: [watched('foundValues.sum()')] }),
		phase('parse', { part: 2, lines: [110] }, [leave('result'), leave('sets'), leave('found'), enter('input', 'input', 'source')], { watch: ['operations'] }),
		phase(
			'check',
			{ part: 2, lines: [112, 113, 114, 115, 116, 117, 118, 119, 120] },
			[leave('input'), move('oven', 'side'), enter('map', 'map', 'main', { bind: null }), enter('belt', 'belt', 'tray', { bind: null, from: 'oven' })],
			{ watch: [watched('value'), watched('operation'), watched('newValue'), watched('checking.size', true), watched('foundValues.size', true)] }
		),
		phase('return', { part: 2, lines: [125] }, [leave('belt'), enter('result', 'result', 'source', { bind: 'foundValues.sum()', from: 'map' })], { watch: [watched('foundValues.sum()')] })
	]
});

/**
 * When a step's change lands on stage, as a share of its move, so the watch shows a value as its
 * picture does (a count ticks as its chip lands, the sum as the finish prints it): a chip reaching the
 * screen, a trick settling, a copy landing in the tray, a chip dropping onto the belt, a cell struck.
 */
const LANDS: Partial<Record<Event, number>> = {
	fly: 0.8,
	trick: 0.75,
	copy: 0.85,
	sweep: 0.95,
	take: 0.8,
	fan: 0.95,
	strike: 0.3,
	push: 0.8,
	chunk: 0.9
};
/**
 * The sum shows once the finish has printed it (`Result`): the result's own beat starts after the
 * belt has left in part 2, so the step's move is all but over before its flare; the watch waits for
 * the move's end in both parts.
 */
export const landsAt = (step: StageStep) => (eventOf(step) === 'return' ? 0.97 : (LANDS[eventOf(step)] ?? 0));

/**
 * A watched variable. A count and a sum change on screen when their step lands them (`LANDS`): a count
 * ticks as its chip lands. `value`, `operation` and `newValue` show at once, as the screen does (and in
 * a merged beat at once on each step's own sub beat); they hold no one value while a chunk runs
 * hundreds of values at once, so the watch shows them unset there instead of the last value checked
 * line by line.
 */
function watched(name: string, fold = false): Watched {
	const single = name === 'value' || name === 'operation' || name === 'newValue';
	if (single) return { name, fold, unset: (step: StageStep) => eventOf(step) === 'chunk' };
	// Called while the script above is built, before `landsAt` is defined: read it when a step asks.
	return { name, fold, lands: (step) => landsAt(step) };
}

/** What a step does, for familiarity and for each move's length. */
export type Event =
	| 'key'
	| 'tray'
	| 'zero'
	| 'round'
	| 'open'
	| 'press'
	| 'sweep'
	| 'fly'
	| 'trick'
	| 'drop'
	| 'copy'
	| 'lift'
	| 'return'
	| 'parse'
	| 'map'
	| 'belt'
	| 'advance'
	| 'chunk'
	| 'take'
	| 'fan'
	| 'fits'
	| 'spill'
	| 'strike'
	| 'known'
	| 'push';

export function eventOf(step: StageStep): Event {
	const d = step.data ?? {};
	if (step.part === 1) {
		switch (step.line) {
			case 89:
				return 'key';
			case 91:
				return 'tray';
			case 92:
				return 'zero';
			case 93:
				return 'round';
			case 94:
				return 'open';
			case 95:
				return 'sweep' in d ? 'sweep' : 'press';
			case 96:
				return 'fly';
			case 97:
				return 'trick';
			case 98:
				return 'drop';
			case 99:
				return 'copy';
			case 103:
				return 'lift';
			default:
				return 'return';
		}
	}
	switch (step.line) {
		case 110:
			return 'parse';
		case 112:
			return 'map';
		case 113:
			return 'belt';
		case 114:
			return 'checked' in d ? 'chunk' : 'advance';
		case 115:
			return 'fan' in d ? 'fan' : 'take';
		case 116:
			return 'press';
		case 117:
			return 'trick';
		case 118:
			return d['newValue.digitCount() > 4'] === true ? 'spill' : 'fits';
		case 119:
			return d['foundValues.add(newValue)'] === true ? 'strike' : 'known';
		case 120:
			return 'push';
		default:
			return 'return';
	}
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the shortest its repeats
 * and the kit's ramps may take it to (`least`). A chip flying between the grids and the screen, a
 * screen trick and a spill keep time enough to follow; a key dip or a settled digit may tick by fast.
 */
const MOVES: Partial<Record<Event, { first: number; least: number }>> = {
	// A key rides a lane round the microwave's box, a trip across the stage: at least 340 ms (longer would
	// merge the rounds picked to show on the developer's input).
	key: { first: 700, least: 340 },
	press: { first: 480, least: 60 },
	fly: { first: 720, least: 100 },
	trick: { first: 860, least: 120 },
	drop: { first: 680, least: 100 },
	copy: { first: 680, least: 100 },
	lift: { first: 1100, least: 400 },
	sweep: { first: 1100, least: 450 },
	advance: { first: 560, least: 80 },
	take: { first: 720, least: 180 },
	fits: { first: 400, least: 60 },
	spill: { first: 1200, least: 500 },
	strike: { first: 600, least: 80 },
	known: { first: 440, least: 60 },
	push: { first: 660, least: 100 },
	fan: { first: 1100, least: 300 },
	// The map fills chunk by chunk; each chunk keeps time enough to see the frontier move.
	chunk: { first: 1000, least: 380 }
};

/**
 * Which round each step belongs to: in part 1 one key's pass over `values` (from its press, line 95,
 * through every value it sends to the screen); in part 2 one value checked (from the belt advancing,
 * line 114, through every key), one value checked in one step (115 with its fan of keys), or one chunk.
 * The round headers (93, 94) and `values = newValues` (103) are in no round, and a round never runs
 * across them.
 */
const roundsOf = (steps: readonly StageStep[]) =>
	roundKeys(steps, {
		opens: (step) => {
			const ev = eventOf(step);
			return ev === 'press' || ev === 'sweep' ? 'key' : ev === 'advance' ? 'value' : ev === 'fan' ? 'fan' : ev === 'chunk' ? 'chunk' : null;
		},
		breaks: (step) => step.part === 1 && [93, 94, 103, 106].includes(step.line)
	});

/**
 * The pace hints, for `StageReplay` and the pace check: familiarity keyed by what a step does (a fit
 * and a spill on line 118 are different things to learn), each move's length, and the rounds the kit
 * shows a few of in full while it skims the rest.
 */
export const pace = (steps: readonly StageStep[]) => {
	const keys = roundsOf(steps);
	return {
		kind: (step: StageStep) => `${step.part}:${step.line}:${eventOf(step)}`,
		same: (a: StageStep, b: StageStep) => a.part === b.part && a.line === b.line && eventOf(a) === eventOf(b),
		move: (step: StageStep) => MOVES[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => keys[i],
		show,
		budget: BUDGET
	};
};

/**
 * What a run aims at: 58 s, past the kit's 55 s default but inside its 60 s limit, since six chapter
 * holds take 14.4 s of every run and two parts each show a key's tricks in full.
 */
const BUDGET = 58_000;

/**
 * The kinds of round whose first one plays in full: the first key's pass and the first sweep in part 1;
 * in part 2 the first value line by line, the first spill, the first fan and the first chunk.
 */
const FEATURED = ['1:96:fly', '1:95:sweep', '2:116:press', '2:118:spill', '2:115:fan', '2:114:chunk'];

/**
 * The rounds that play at their own pace: the first round of each kind above. Every other round skims
 * in its chapter's ramp, so the method plays once in full and its repeats go by faster. Part 2's
 * chunks after the first skim too: the frontier spreading chunk by chunk is the method part 2 exists
 * to show, so no chunk is ever skipped or faded; where the run is too long to give each chunk its own
 * beat, the kit plays two or three neighbouring chunks as one beat, the map filling by all of them at
 * once.
 */
const show = (rounds: readonly Round[]) => {
	const out: number[] = [];
	const done = new Set<string>();
	rounds.forEach((r, i) => {
		if (!FEATURED.some((k) => r.kinds.has(k) && !done.has(k))) return;
		for (const k of FEATURED) if (r.kinds.has(k)) done.add(k);
		out.push(i);
	});
	return out;
};
