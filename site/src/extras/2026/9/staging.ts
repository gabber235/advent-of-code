import { band, enter, fill, leave, phase, slot, staging, type StageStep, type Watched } from '#lib/replay/stage/index.js';
import { roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';
import { single, snapshots, type Snap } from './board';

/**
 * Day 9 on stage: the soft serve machine's burnt mainboard. Each part parses the sketch into the board,
 * row by row, each burnt tile holding its six possible shapes as ghosts. `deduce` walks `todo`, a queue
 * along the bottom, from the rim and the surviving traces inward: each tile it pops tells its four
 * neighbours which shapes they may still take, ghosts drop off, and a tile down to one shape clicks in.
 * Part 1 then prints the board row by row into the sum. Part 2 counts the traces the loop must reach,
 * then guesses: a chip per guess on the stack at the side, every tile the guess forces in violet, a small
 * closed loop ringing red and the try rolling back, until the board is full and one current runs the
 * whole loop. On the developer's input the board is sealed and only the trays of each kind's share move.
 *
 * The slots: the sketch in a column at the left, in the board's shape so its rows sit beside the rows
 * they become; each result in a band on top; the queue along the bottom, the stack of guesses at the
 * right, the board in the rest. On a phone the stage is taller than wide and the board is held by its
 * height, so the stack keeps a narrow column at the right (not a band under the board) and the queue a
 * thinner band: the board gets the height.
 */
export default staging({
	slots: [
		slot('source', band('left', 0.3, 120, 260), band('left', 0.44, 110, 130)),
		slot('sum', band('top', 0.2, 56, 120), band('top', 0.18, 52, 96)),
		slot('tray', band('bottom', 0.16, 64, 92), band('bottom', 0.12, 56, 64)),
		slot('side', band('right', 0.2, 120, 190), band('right', 0.3, 90, 104)),
		fill('main')
	],
	phases: [
		phase('parse', { part: 1, lines: [105] }, [enter('input', 'input', 'source', { bind: null }), enter('board', 'board', 'main', { bind: null, from: 'input' })], {
			watch: [w('char', notChar), w('Placement.of(char)', notChar)]
		}),
		phase('deduce', { part: 1, lines: [109, 110, 120, 126, 128, 133, 136, 139] }, [leave('input'), enter('todo', 'todo', 'tray', { bind: null, from: 'board' })], {
			watch: [w('point', notPoint), w('direction', notDetail), w('possible', notDetail), w('newPlacement', notDetail), f('todo.size'), f('newlyPlaced.size')]
		}),
		phase('print', { part: 1, lines: [228] }, [leave('todo'), enter('result', 'result', 'sum', { bind: null, from: 'board' })], {
			watch: [w('point', notCell), w('placement.trace?.time', notCell), w('point.positionFactor', notCell)]
		}),
		phase('return', { part: 1, lines: [231] }, [], { watch: ['result'] }),
		phase('parse', { part: 2, lines: [105] }, [leave('result'), enter('input', 'input', 'source', { bind: null })], {
			watch: [w('char', notChar), w('Placement.of(char)', notChar)]
		}),
		phase('deduce', { part: 2, lines: [109, 110, 120, 126, 128, 133, 136, 139] }, [leave('input'), enter('todo', 'todo', 'tray', { bind: null, from: 'board' })], {
			watch: [w('point', notPoint), w('direction', notDetail), w('possible', notDetail), w('newPlacement', notDetail), f('todo.size'), f('newlyPlaced.size')]
		}),
		// The count opens `solve`: the number the final loop must reach is the first thing the search holds.
		phase('solve', { part: 2, lines: [235, 209, 211, 214, 215, 216, 217, 218, 223] }, [enter('stack', 'stack', 'side', { bind: null, from: 'board' })], {
			// `totalTraces` never folds away, so the row keeps the same five columns on every step of the search.
		watch: [w('totalTraces'), w('point', (s) => s.line === 235 || notPoint(s)), w('possibility', (s) => s.line === 235), w('placed.size', (s) => s.line === 235), w('loopSize', (s) => s.line === 235)]
		}),
		phase('print', { part: 2, lines: [228] }, [leave('todo'), leave('stack'), enter('result', 'result', 'sum', { bind: null, from: 'board' })], {
			watch: [w('point', notCell), w('placement.trace?.time', notCell), w('point.positionFactor', notCell)]
		}),
		phase('return', { part: 2, lines: [237] }, [], { watch: ['result'] })
	]
});

function w(name: string, unset?: (step: StageStep) => boolean): Watched {
	return unset ? { name, unset } : name;
}
function f(name: string): Watched {
	return { name, fold: true };
}
function has(step: StageStep, key: string) {
	return key in (step.data ?? {});
}
/** A parse step that reads a whole row holds no one `char`. */
function notChar(step: StageStep) {
	return !has(step, 'char');
}
/** A chunk of pops holds no one `point`. */
function notPoint(step: StageStep) {
	return step.line === 126 && step.data?.point === null && has(step, 'changed');
}
/** A pop that runs its four directions in one step holds no one direction, shape set or placement. */
function notDetail(step: StageStep) {
	return ![133, 136, 139, 128].includes(step.line);
}
/** A printer step over a whole row holds no one cell's time or factor. */
function notCell(step: StageStep) {
	return !has(step, 'placement.trace?.time');
}

/** What a step does, for familiarity and for each move's length. */
export type Event =
	| 'char'
	| 'row'
	| 'placed'
	| 'rim'
	| 'queue'
	| 'pop'
	| 'look'
	| 'arrow'
	| 'collapse'
	| 'narrow'
	| 'pass'
	| 'chunk'
	| 'count'
	| 'branch'
	| 'final'
	| 'guess'
	| 'probe'
	| 'clash'
	| 'loop'
	| 'giveup'
	| 'descend'
	| 'tries'
	| 'cell'
	| 'line'
	| 'return';

export function eventOf(step: StageStep): Event {
	const d = step.data ?? {};
	switch (step.line) {
		case 105:
			return 'char' in d ? 'char' : 'row';
		case 109:
			return 'placed';
		case 110:
			return 'rim';
		case 120:
			return 'queue';
		case 126:
			if (!('changed' in d)) return 'pop';
			return d.point === null ? 'chunk' : 'pass';
		case 128:
			return 'look';
		case 133:
			return 'arrow';
		case 136:
			return 'collapse';
		case 139:
			return 'narrow';
		case 235:
			return 'count';
		case 209:
			return d.final === true ? 'final' : 'branch';
		case 211:
			return 'tries';
		case 214:
			return 'guess';
		case 216:
			return 'probe';
		case 215:
			return 'clash';
		case 217:
			return 'loop';
		case 223:
			return 'giveup';
		case 218:
			return 'descend';
		case 228:
			return 'placement.trace?.time' in d ? 'cell' : 'line';
		default:
			return 'return';
	}
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the shortest its repeats
 * may take it to (`least`). Ghosts dropping off a neighbour, a rollback undoing its tiles one by one and
 * the printer's row of tags keep time enough to follow; a single pop may go fast once it is known.
 */
const MOVES: Partial<Record<Event, { first: number; least: number }>> = {
	char: { first: 650, least: 100 },
	row: { first: 900, least: 160 },
	placed: { first: 900, least: 600 },
	rim: { first: 1000, least: 600 },
	queue: { first: 1000, least: 600 },
	pop: { first: 650, least: 250 },
	look: { first: 550, least: 250 },
	arrow: { first: 650, least: 250 },
	collapse: { first: 800, least: 300 },
	narrow: { first: 650, least: 250 },
	pass: { first: 700, least: 70 },
	chunk: { first: 700, least: 120 },
	count: { first: 1400, least: 900 },
	branch: { first: 1000, least: 140 },
	guess: { first: 900, least: 120 },
	probe: { first: 1000, least: 140 },
	clash: { first: 1200, least: 300 },
	loop: { first: 1500, least: 350 },
	giveup: { first: 1200, least: 300 },
	descend: { first: 500, least: 80 },
	tries: { first: 900, least: 100 },
	cell: { first: 650, least: 120 },
	line: { first: 1000, least: 160 }
};

/** The final check (the current runs the whole loop) and each part's finish hold, ms. */
const FINAL = 3200;
const FINISH = 1500;

/** The steps no round carries over: the setup steps, the count, the final check and each return. */
const BREAKS = new Set<Event>(['placed', 'rim', 'queue', 'count', 'final', 'return']);

/** Whether each step comes after its part's count, inside `solve`, where a pop belongs to its try. */
function solveSteps(steps: readonly StageStep[]): boolean[] {
	let after = false;
	let part = -1;
	return steps.map((s) => {
		if (s.part !== part) {
			part = s.part;
			after = false;
		}
		if (s.line === 235) after = true;
		return after;
	});
}

/** The rounds: a pop of `deduce` (or a chunk of pops), a char or row of the parse, a cell or row printed, a try of `solve` with its pops. */
const roundsOf = (steps: readonly StageStep[], inSolve: readonly boolean[]) =>
	roundKeys(steps, {
		opens: (step, i) => {
			const ev = eventOf(step);
			if (ev === 'pop' || ev === 'pass' || ev === 'chunk') return inSolve[i] ? null : 'pop';
			if (ev === 'row' || ev === 'char') return 'parse';
			if (ev === 'cell' || ev === 'line') return 'print';
			if (ev === 'guess' || ev === 'tries') return 'try';
			return null;
		},
		breaks: (step) => BREAKS.has(eventOf(step))
	});

/** The pace hints: familiarity keyed by what a step does, each move's length, the rounds and the holds. */
export const pace = (steps: readonly StageStep[]) => {
	const inSolve = solveSteps(steps);
	const keys = roundsOf(steps, inSolve);
	const snaps = snapshots(steps);
	const firstCollapse = steps.findIndex((s, i) => s.line === 126 && i > 0 && collapses(snaps[i - 1], snaps[i]));
	const firstLoop = steps.findIndex((s) => s.line === 217);
	const lastTry = steps.findLastIndex((s) => s.line === 214 || s.line === 211);
	const featured = [firstCollapse, firstLoop, lastTry].filter((i) => i >= 0);
	return {
		// Keyed without the part: part 2's parse, deduction and print are the ones part 1 just showed. A pop
		// inside a try is its own kind (it paints violet and belongs to a guess).
		kind: (step: StageStep, i: number) => `${inSolve[i] && step.line === 126 ? 's:' : ''}${eventOf(step)}`,
		move: (step: StageStep) => MOVES[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => keys[i],
		// The first round of each repeat plays in full (the first char, the first pop, the first try), and
		// so do the first pop that clicks a tile in, the first try a small loop rolls back, and the last try.
		show: (rounds: readonly Round[]) => {
			const seen = new Set<string | number>();
			const out: number[] = [];
			rounds.forEach((r, k) => {
				const first = !seen.has(r.repeat);
				seen.add(r.repeat);
				if (first || featured.some((i) => i >= r.from && i < r.to)) out.push(k);
			});
			return out;
		},
		hold: (step: StageStep) => {
			const ev = eventOf(step);
			if (ev === 'final') return FINAL;
			if (ev === 'return') return FINISH;
			return undefined;
		},
		learn: 2,
		fade: 0.72,
		budget: 57_000
	};
};

/** Whether a step clicked some burnt tile in to a single shape. */
function collapses(a: Snap | null, b: Snap | null): boolean {
	if (!a || !b || a.w !== b.w) return false;
	for (let c = 0; c < b.masks.length; c++) if (b.masks[c] !== a.masks[c] && single(b.masks[c]) && !single(a.masks[c])) return true;
	return false;
}

/**
 * The runs allowed under 30 s, each with its reason (`extras/pace.test.ts` fails any other short run).
 */
export const short: Record<string, string> = {};
