import { band, enter, fill, leave, phase, slot, staging, type StageStep, type Watched } from '#lib/replay/stage/index.js';
import { firstRounds, roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';
import { RETURNS } from './chain';

/** The names of the two returned values, as the code writes them. */
export const P1 = '"${point.x},${point.y}"';
export const P2 = '"$px,$py"';

/**
 * Day 7 on stage: the ash field at the foot of the volcano and the hat Elf's note. Part 1 writes the
 * note with `associate`, one clue card per name, a repeated name's new card shoving the old one onto a
 * pile; then a finger follows the clues back from `SHOVEL`, each call clipping a tag onto the chain
 * along the bottom, and as the calls return their spots land on the field: a stake driven in, an arrow
 * paced out from a known spot, a bead dropped halfway along a string. Part 2 lists every clue, repeats
 * kept, and writes each into the solver's ledger as two equations while its names knot into a slack
 * web beside the field; `solver.check()` pulls the web tight, the fixed knots glide onto their places,
 * and the X lands where its guides cross.
 *
 * The slots: the input on top (`deck`) and each result there too (`source`), the note in a column on
 * the right (a band under the input on a phone), the chain or the ledger along the bottom, the field in
 * the rest. The input gets its own slot because on a phone it needs a deeper band than a result: the
 * field is not on stage while the note parses, so the input takes that room and every line stays
 * readable instead of spilling over the note's title. On a wide stage both are the same band.
 */
export default staging({
	slots: [
		slot('deck', band('top', 0.18, 56, 110), band('top', 0.45, 130, 150)),
		slot('source', band('top', 0.18, 56, 110), band('top', 0.16, 52, 84)),
		slot('side', band('right', 0.3, 150, 280), band('top', 0.24, 96, 150)),
		slot('tray', band('bottom', 0.16, 70, 100), band('bottom', 0.16, 66, 90)),
		fill('main')
	],
	phases: [
		phase('parse', { part: 1, lines: [60] }, [enter('input', 'input', 'deck', { bind: null }), enter('note', 'note', 'side', { bind: null, from: 'input' })], {
			watch: [watched('it'), watched('instructions.size'), watched('pushed out', true)]
		}),
		phase('hunt', { part: 1, lines: [82, 62, 63, 65, 69, 73, 74, 75] }, [leave('input'), enter('field', 'field', 'main', { bind: null, from: 'note' }), enter('chain', 'chain', 'tray', { bind: null, from: 'note' })], {
			// `position(id)` is the value the call returns, so it shows only on a return line: while a new call is
			// clipped on and looked up, it has not returned yet.
			watch: [watched('id'), watched('instruction', true), watched('a', true), watched('b', true), { name: 'position(id)', unset: (s) => !RETURNS.includes(s.line) }, watched('point')]
		}),
		phase('return', { part: 1, lines: [83] }, [leave('chain'), enter('result', 'result', 'source', { bind: P1, from: 'field' })], { watch: [watched(P1)] }),
		phase('parse', { part: 2, lines: [87] }, [leave('result'), leave('note'), enter('input', 'input', 'deck', { bind: null }), enter('clues', 'clues', 'side', { bind: null, from: 'input' })], {
			watch: [watched('it'), watched('rawInstructions.size')]
		}),
		phase('constrain', { part: 2, lines: [89, 100, 102, 105, 106, 110, 111, 115, 116] }, [leave('input'), enter('solver', 'solver', 'tray', { bind: null, from: 'clues' })], {
			watch: [watched('id'), watched('instruction', true), watched('vars.size'), watched('solver')]
		}),
		phase('solve', { part: 2, lines: [121, 122, 123] }, [], { watch: [watched('solver.check()', true), watched('px'), watched('py')] }),
		phase('return', { part: 2, lines: [125] }, [leave('solver'), enter('result', 'result', 'source', { bind: P2, from: 'field' })], { watch: [watched(P2)] })
	]
});

/** What a step does, for familiarity and for each move's length. */
export type Event =
	| 'read'
	| 'chunk'
	| 'shove'
	| 'start'
	| 'call'
	| 'look'
	| 'stake'
	| 'arrow'
	| 'tie'
	| 'pull'
	| 'bead'
	| 'found'
	| 'list'
	| 'open'
	| 'title'
	| 'clue'
	| 'clues'
	| 'eqx'
	| 'eqy'
	| 'check'
	| 'px'
	| 'py'
	| 'return';

export function eventOf(step: StageStep): Event {
	const d = step.data ?? {};
	switch (step.line) {
		case 60:
			return Array.isArray(d.shoves) && d.shoves.length && !(Array.isArray(d.cards) && d.cards.length) ? 'shove' : Array.isArray(d.cards) && d.cards.length > 1 ? 'chunk' : 'read';
		case 82:
			return 'found' in d ? 'found' : 'start';
		case 62:
			return 'call';
		case 63:
			return 'look';
		case 65:
			return 'stake';
		case 69:
			return 'arrow';
		case 73:
			return 'tie';
		case 74:
			return 'pull';
		case 75:
			return 'bead';
		case 87:
			return Array.isArray(d.cards) && d.cards.length > 1 ? 'chunk' : 'list';
		case 89:
			return 'open';
		case 100:
			return 'title';
		case 102:
			return 'clues' in d ? 'clues' : 'clue';
		case 105:
		case 110:
		case 115:
			return 'eqx';
		case 106:
		case 111:
		case 116:
			return 'eqy';
		case 121:
			return 'check';
		case 122:
			return 'px';
		case 123:
			return 'py';
		default:
			return 'return';
	}
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the shortest its repeats
 * may take it to (`least`). An arrow paced out, a string pulled across and a bead dropping keep time
 * enough to follow; the finger's hop and a tag clipping on may go fast.
 */
const MOVES: Partial<Record<Event, { first: number; least: number }>> = {
	read: { first: 700, least: 120 },
	chunk: { first: 1400, least: 220 },
	shove: { first: 1500, least: 400 },
	start: { first: 900, least: 600 },
	call: { first: 650, least: 70 },
	look: { first: 650, least: 70 },
	stake: { first: 900, least: 90 },
	arrow: { first: 1000, least: 110 },
	tie: { first: 600, least: 70 },
	pull: { first: 800, least: 90 },
	bead: { first: 1000, least: 110 },
	found: { first: 1600, least: 1200 },
	list: { first: 600, least: 120 },
	open: { first: 700, least: 400 },
	title: { first: 600, least: 300 },
	clue: { first: 600, least: 120 },
	clues: { first: 1300, least: 240 },
	eqx: { first: 900, least: 140 },
	eqy: { first: 800, least: 120 },
	px: { first: 1100, least: 800 },
	py: { first: 1400, least: 1000 }
};

/**
 * The rounds: a line of the note (60, 87), one call of `position` (62 to its return; a call nests its
 * callees' rounds inside it, so each round is the stretch up to the next call), one clue of part 2's
 * loop (102 to 116). A call's group is the kind of its clue, so the first call of each kind plays in
 * full; a clue's group is its kind too.
 */
const roundsOf = (steps: readonly StageStep[]) =>
	roundKeys(steps, {
		opens: (step, i) => {
			const ev = eventOf(step);
			if (ev === 'read' || ev === 'chunk' || ev === 'list' || ev === 'shove') return `line${step.part}`;
			if (ev === 'call') return `call:${String(steps[i + 1]?.data?.kind ?? '')}`;
			if (ev === 'clue') return `clue:${String(step.data?.kind ?? '')}`;
			if (ev === 'clues') return 'clues';
			return null;
		},
		breaks: (step) => [82, 83, 89, 100, 121, 122, 123, 125].includes(step.line)
	});

/** How long the finish beats and the solve hold, ms. */
const FINISH = 1500;
const SOLVE = 2800;

/** The pace hints: familiarity keyed by what a step does, each move's length, and the rounds. */
export const pace = (steps: readonly StageStep[]) => {
	const keys = roundsOf(steps);
	return {
		kind: (step: StageStep) => `${step.part}:${step.line}:${eventOf(step)}`,
		move: (step: StageStep) => MOVES[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => keys[i],
		// The first round of each kind plays in full (the first stake, arrow and string of part 1, the
		// first clue of each kind in part 2); the rest skim in their chapter's ramp.
		show: (rounds: readonly Round[]) => firstRounds(rounds),
		// The shovel found, the web pulled tight and each finish hold so they read.
		hold: (step: StageStep) => {
			const ev = eventOf(step);
			if (ev === 'found') return FINISH;
			if (ev === 'check') return SOLVE;
			if (ev === 'py') return FINISH;
			return undefined;
		},
		learn: 2,
		fade: 0.7,
		budget: 56_000
	};
};

/** A watched variable; the names, numbers and answers are the input, kept out of the developer's trace. */
function watched(name: string, fold = false): Watched {
	return { name, fold };
}
