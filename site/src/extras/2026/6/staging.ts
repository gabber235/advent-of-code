import { band, enter, fill, leave, phase, slot, staging, type StageStep, type Watched } from '#lib/replay/stage/index.js';
import { firstRounds, roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';

/**
 * Day 6 on stage: the airfield in the fog. Each part parses the manual line by line into `links`, the
 * lamps dropping into a tangle on the tarmac with their wires. Part 1 finds every lamp with under four
 * wires (the edge) and walks `todo`, a queue along the bottom, pulling each lamp it reaches out of the
 * heap onto the nested band of its `depth`, until the deepest lamp lights alone in the middle. Part 2
 * strikes the three marker pads, parses again, and builds the grid socket by socket: the corner, the
 * edge column, then each lamp found where its left and upper neighbours' wires meet. The finished grid
 * then turns and flips over the field, one orientation card at a time, until lamps 1, 2 and 3 sit on
 * their pads, and the target lamp says where it landed.
 *
 * The slots: the manual (and each result) on top, the queue or the cards along the bottom, the field
 * in the rest.
 */
export default staging({
	slots: [slot('source', band('top', 0.2, 56, 120), band('top', 0.2, 52, 96)), slot('tray', band('bottom', 0.18, 84, 110)), fill('main')],
	phases: [
		phase('parse', { part: 1, lines: [29, 30, 31] }, [enter('input', 'input', 'source', { bind: null }), enter('airfield', 'field', 'main', { bind: null, from: 'input' })], {
			watch: [watched('source'), watched('targets'), watched('links.size')]
		}),
		phase('edge', { part: 1, lines: [40] }, [leave('input')], { watch: [watched('it'), watched('links.getValue(it).size'), watched('depth.size')] }),
		phase('depth', { part: 1, lines: [41, 43, 44, 45, 46, 47] }, [enter('todo', 'todo', 'tray', { bind: null, from: 'airfield' })], {
			watch: [watched('current'), watched('next'), watched('depth[next]'), watched('todo.size', true), watched('depth.size', true)]
		}),
		phase('return', { part: 1, lines: [50] }, [leave('todo'), enter('result', 'result', 'source', { bind: 'depth.maxBy { it.value }.key', from: 'airfield' })], {
			watch: [watched('depth.maxBy { it.value }.key')]
		}),
		phase('pads', { part: 2, lines: [83, 84] }, [leave('result')], { watch: ['anchors', 'target'] }),
		phase('parse', { part: 2, lines: [29, 30, 31] }, [enter('input', 'input', 'source', { bind: null })], { watch: [watched('source'), watched('targets'), watched('links.size')] }),
		phase('grid', { part: 2, lines: [54, 55, 60, 61, 62, 65, 67, 68, 69, 70, 73] }, [leave('input')], {
			watch: [watched('size'), watched('here'), watched('left', true), watched('above', true), watched('grid[here]')]
		}),
		phase('orient', { part: 2, lines: [91, 93, 94] }, [enter('tries', 'tries', 'tray', { bind: null, from: 'airfield' })], {
			watch: [watched('firstPosition', true), 'orientation', 'transform']
		}),
		// The return opens on line 103 (the grid swings back to the winning pose and the rulers find the
		// target, the chapter's held step); the result's frame waits empty until line 104 prints into it.
		phase('return', { part: 2, lines: [103, 104] }, [leave('tries'), enter('result', 'result', 'source', { bind: '"${point.x},${point.y}"', from: 'airfield' })], {
			watch: ['orientation', watched('point')]
		})
	]
});

/** What a step does, for familiarity and for each move's length. */
export type Event =
	| 'read'
	| 'drop'
	| 'clip'
	| 'chunk'
	| 'edge'
	| 'wave'
	| 'queue'
	| 'pop'
	| 'pops'
	| 'wire'
	| 'seen'
	| 'pull'
	| 'push'
	| 'centre'
	| 'pads'
	| 'size'
	| 'frame'
	| 'try'
	| 'corner'
	| 'down'
	| 'place'
	| 'column'
	| 'here'
	| 'left'
	| 'above'
	| 'meet'
	| 'cells'
	| 'done'
	| 'aim'
	| 'deal'
	| 'turn'
	| 'find'
	| 'return';

export function eventOf(step: StageStep): Event {
	const d = step.data ?? {};
	switch (step.line) {
		case 29:
			return 'edges' in d ? 'chunk' : 'links.size' in d ? 'drop' : 'read';
		case 30:
			return 'drop';
		case 31:
			return 'clip';
		case 40:
			return 'edge' in d ? 'wave' : 'edge';
		case 41:
			return 'queue';
		case 43:
			return 'added' in d ? 'pops' : 'pop';
		case 44:
			return 'wire';
		case 45:
			return 'seen';
		case 46:
			return 'pull';
		case 47:
			return 'push';
		case 50:
			return 'centre';
		case 83:
		case 84:
			return 'pads';
		case 54:
			return 'size';
		case 55:
			return 'frame';
		case 60:
			return 'grid[0, 0]' in d ? 'corner' : 'try';
		case 61:
			return 'down';
		case 62:
			return 'cells' in d ? 'cells' : 'place';
		case 65:
			return 'cells' in d ? 'cells' : 'column';
		case 67:
			return 'here';
		case 68:
			return 'left';
		case 69:
			return 'above';
		case 70:
			return 'cells' in d ? 'cells' : 'meet';
		case 73:
			return 'done';
		case 91:
			return 'aim';
		case 93:
			return 'deal';
		case 94:
			return 'turn';
		case 103:
			return 'find';
		default:
			return 'return';
	}
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the shortest its repeats
 * may take it to (`least`). A lamp pulled out of the heap on its wire, a chunk of lamps falling into
 * place and the grid turning over the field keep time enough to follow; a cursor's hop may go fast.
 */
const MOVES: Partial<Record<Event, { first: number; least: number }>> = {
	read: { first: 500, least: 60 },
	drop: { first: 800, least: 90 },
	clip: { first: 450, least: 60 },
	chunk: { first: 1100, least: 200 },
	edge: { first: 1000, least: 140 },
	wave: { first: 2200, least: 1200 },
	queue: { first: 900, least: 300 },
	pop: { first: 700, least: 70 },
	pops: { first: 900, least: 150 },
	wire: { first: 700, least: 70 },
	seen: { first: 450, least: 60 },
	pull: { first: 900, least: 110 },
	push: { first: 500, least: 60 },
	size: { first: 800, least: 300 },
	frame: { first: 900, least: 400 },
	try: { first: 900, least: 120 },
	corner: { first: 900, least: 300 },
	down: { first: 400, least: 60 },
	place: { first: 900, least: 120 },
	cells: { first: 1100, least: 180 },
	column: { first: 450, least: 70 },
	here: { first: 400, least: 60 },
	left: { first: 650, least: 90 },
	above: { first: 650, least: 90 },
	meet: { first: 850, least: 120 },
	done: { first: 900, least: 500 },
	aim: { first: 1500, least: 1000 },
	deal: { first: 600, least: 110 },
	turn: { first: 1500, least: 420 }
};

/**
 * The rounds: one manual line (29 to 31), one lamp asked at the edge (40), one pop of the queue with
 * its wires (43 to 47), one chunk on the developer's input, one edge socket (61, 62), one cell (67 to
 * 70), one column jump (65), one card dealt or tried.
 */
const roundsOf = (steps: readonly StageStep[]) =>
	roundKeys(steps, {
		opens: (step) => {
			const ev = eventOf(step);
			if (ev === 'read' || ev === 'chunk') return 'line';
			if (ev === 'edge') return 'edge';
			if (ev === 'pop' || ev === 'pops') return 'pop';
			if (ev === 'try') return 'try';
			if (ev === 'down') return 'down';
			if (ev === 'here') return 'cell';
			if (ev === 'cells' || ev === 'column') return 'column';
			if (ev === 'deal') return 'deal';
			if (ev === 'turn') return 'turn';
			return null;
		},
		breaks: (step) => [41, 50, 54, 55, 73, 91, 103, 104].includes(step.line) || (step.line === 60 && 'grid[0, 0]' in (step.data ?? {}))
	});

/** How long part 2's finish holds, ms. */
const FINISH = 1500;

/** The pace hints: familiarity keyed by what a step does, each move's length, and the rounds. */
export const pace = (steps: readonly StageStep[]) => {
	const keys = roundsOf(steps);
	return {
		kind: (step: StageStep) => `${step.part}:${step.line}:${eventOf(step)}`,
		move: (step: StageStep) => MOVES[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => keys[i],
		// One round of each repeat plays in full (the first line read, the first pop, the first cell);
		// the rest skim in their chapter's ramp. Ten chapter holds take 24 s of every run.
		show: (rounds: readonly Round[]) => firstRounds(rounds),
		// Part 2's finish (line 104) follows the return's held step: it holds too, so the answer lands,
		// flares and stays before the run ends.
		hold: (step: StageStep) => (step.part === 2 && step.line === 104 ? FINISH : undefined),
		// Each line is learnt in two plays and speeds up quicker after, as most of this day's loops are short.
		learn: 2,
		fade: 0.7,
		budget: 57_000
	};
};

/**
 * A watched variable. The lamp numbers are the input: on the developer's input the trace keeps them
 * out (null), and the watch shows them hidden. A count ticks as the step's lamps land.
 */
function watched(name: string, fold = false): Watched {
	return { name, fold };
}
