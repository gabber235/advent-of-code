import { band, enter, fill, leave, phase, slot, staging, type StageStep } from '#lib/replay/stage/index.js';
import { eventOf, type Event } from './deck';

/**
 * Day 4 on stage: the port's old printer learns each barcode. Part 1 reads the input a line at a time
 * (the sequence is lazy): the line rolls up on the quay as a container and its characters land on it
 * as bars; the barcode feeds into the printer and folds into rows `size` wide under a row of ink
 * cartridges; the carriage walks it bar by bar, filling empty cartridges, clicking on a match and
 * jamming on a clash, which refolds the paper one bar wider. `return size` snips the strip and its
 * tag drops onto the container; `sumOf` adds the tags. Part 2 joins the lines into one ribbon and
 * measures it the same way. The input is a band on top, its lines set in blocks side by side when
 * they are many, so its characters stay large enough to read and to see the line being read light.
 */
/**
 * Part 2's finish opens on `return size` (41), the one return its single barcode makes, and holds
 * through `.minPatternLength()` (53). It cannot open on 53: the join runs on that line too, and a
 * phase opens on the first step of a later phase's line.
 */
const MEASURE = [26, 27, 28, 29, 30, 31, 32, 33, 36, 37];

export default staging({
	slots: [slot('source', band('top', 0.24, 96, 140), band('top', 0.3, 84, 120)), slot('quay', band('bottom', 0.22, 64, 132), band('bottom', 0.2, 54, 70)), fill('main')],
	phases: [
		phase(
			'barcodes',
			{ part: 1, lines: [48] },
			[enter('input', 'input', 'source'), enter('yard', 'yard', 'quay', { bind: null, from: 'input' }), enter('printer', 'printer', 'main', { bind: null, from: 'input' })],
			{ watch: ['size', 'index', 'color', 'patternColor', 'sumOf'] }
		),
		phase('return', { part: 1, lines: [47] }, [leave('input'), enter('result', 'result', 'source', { bind: 'sumOf', from: 'yard' })], { watch: ['sumOf'] }),
		phase('join', { part: 2, lines: [53] }, [leave('result'), leave('yard'), enter('input', 'input', 'source')], { watch: ['it', 'it.toColor()'] }),
		phase('measure', { part: 2, lines: MEASURE }, [leave('input')], { watch: ['size', 'index', 'color', 'patternColor'] }),
		phase('return', { part: 2, lines: [41] }, [enter('result', 'result', 'source', { bind: 'minPatternLength()', from: 'printer' })], { watch: ['minPatternLength()'] })
	]
});

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the shortest its
 * repeats and the kit's ramps may take it to and still be read (`least`). The walk over the bars (29
 * to 32) is a print head ticking along, so its repeats may tick as fast as the kit allows; a flight
 * across the stage, a refold or a jam keeps time enough to follow.
 */
const MOVES: Partial<Record<Event, { first: number; least: number }>> = {
	roll: { first: 800, least: 380 },
	parse: { first: 460, least: 280 },
	feed: { first: 1100, least: 340 },
	refold: { first: 900, least: 320 },
	cartridges: { first: 520, least: 50 },
	feedline: { first: 420, least: 50 },
	sweep: { first: 900, least: 260 },
	carriage: { first: 360, least: 50 },
	skip: { first: 360, least: 50 },
	bright: { first: 280, least: 50 },
	look: { first: 300, least: 50 },
	empty: { first: 280, least: 50 },
	full: { first: 280, least: 50 },
	fill: { first: 520, least: 50 },
	match: { first: 380, least: 50 },
	clash: { first: 460, least: 60 },
	jam: { first: 1100, least: 320 },
	reach: { first: 1100, least: 450 },
	snip: { first: 1600, least: 900 },
	tag: { first: 800, least: 180 },
	progress: { first: 400, least: 50 },
	drop: { first: 520, least: 100 },
	map: { first: 440, least: 140 },
	join: { first: 600, least: 120 }
};

/**
 * A character's bar on the developer's input: its character is hidden, so the bar is typed onto the
 * container where it lands instead of flying down from the input, and needs no flight's time.
 */
const TYPED = { first: 300, least: 50 };

/**
 * Which round each step belongs to: in part 1 a barcode (its container rolling up, its bars, every
 * size it tries and its tag); in part 2 one size tried on the ribbon (from the refold on line 26, or
 * on the developer's input from one attempt's jam to the next). Part 2's join and each return are in
 * no round. Worked out once per run, since a key depends on the steps before it.
 */
function roundKeys(steps: readonly StageStep[]): (string | undefined)[] {
	let part = 0;
	let barcode = -1;
	let tries = -1;
	return steps.map((step) => {
		if (step.part !== part) [part, barcode, tries] = [step.part, -1, -1];
		const ev = eventOf(step);
		if (ev === 'roll') [barcode, tries] = [barcode + 1, -1];
		if (ev === 'feed' || ev === 'refold' || ev === 'reach') tries++;
		const outside = ['roll', 'parse', 'tag', 'progress', 'sum', 'drop', 'map', 'join', 'return'].includes(ev) || (step.part === 2 && ev === 'snip');
		return tries >= 0 && !outside ? `barcode ${barcode} size try ${tries}` : undefined;
	});
}

/**
 * The pace hints, for `StageReplay` and the pace check: familiarity keyed by what a step does (a fill
 * and a clash on line 36 are different things to learn), runs of sameness by the same, each move's
 * length, and the rounds the kit shows a few of in full while it skims the rest. A function of the
 * run, because a step's round depends on the steps before it.
 */
export const pace = (steps: readonly StageStep[]) => {
	const keys = roundKeys(steps);
	return {
		kind: (step: StageStep) => `${step.line}:${eventOf(step)}`,
		same: (a: StageStep, b: StageStep) => a.part === b.part && a.line === b.line && eventOf(a) === eventOf(b),
		move: (step: StageStep) => {
			const ev = eventOf(step);
			return ev === 'parse' && step.data?.it === null ? TYPED : (MOVES[ev] ?? false);
		},
		round: (_: StageStep, i: number) => keys[i]
	};
};
