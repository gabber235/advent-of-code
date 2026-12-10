import { band, enter, fill, leave, phase, slot, staging, type StageStep, type Watched } from '#lib/replay/stage/index.js';
import { firstRounds, roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';

/**
 * Day 10 on stage: the frozen lake, its crystal mazes showing through the ice. Each part parses the
 * map row by row into `lake`, one pane of ice per region. Part 1 searches from each robot ring by ring
 * along the corridors until a ring touches a hatch, draws the beam back, and drops its length into the
 * robot's chip in `ledger`; each region's chips add up, and the sums multiply into the result. Part 2
 * floods every maze from its hatches, leaving each tile its distance home as heat, then searches
 * broadcasts: the first command is tried in full (every robot told the same way, some gliding, some
 * bumping a wall), then every popped state shows as a ghost, and at the stop the winning broadcast
 * plays back until every hatch lights.
 *
 * The slots: the input (and each result) on top, the ledger along the bottom, the lake in the rest.
 */
export default staging({
	// On a phone the input gets a deeper band (a few rows at a time at a size that reads) and the ledger
	// room for a row per region at 18 px type, five regions on the developer's input; the lake leans in
	// on one region there, so it keeps tiles that read in the room left.
	slots: [slot('source', band('top', 0.28, 64, 180), band('top', 0.42, 60, 150)), slot('tray', band('bottom', 0.2, 112, 140), band('bottom', 0.4, 100, 130)), fill('main')],
	phases: [
		phase('parse', { part: 1, lines: [23] }, [enter('input', 'input', 'source', { bind: null }), enter('lake', 'lake', 'main', { bind: null, from: 'input' })], { watch: ['block'] }),
		phase('search', { part: 1, lines: [25, 30, 31, 34] }, [leave('input'), enter('ledger', 'ledger', 'tray', { bind: null, from: 'lake' })], {
			watch: [point('robot'), 'stopDistance', { name: 'sumOf', fold: true }]
		}),
		// The ledger shuts off before the lake reflows into its room, and only then the result prints: a
		// result born from the ledger would keep it on screen through the reflow, under the lake.
		phase('return', { part: 1, lines: [36] }, [leave('ledger'), enter('result', 'result', 'source', { bind: 'result' })], { watch: ['result'] }),
		phase('parse', { part: 2, lines: [23] }, [leave('result'), enter('input', 'input', 'source', { bind: null })], { watch: ['block'] }),
		phase('flood', { part: 2, lines: [41, 42, 43, 50] }, [leave('input')], { watch: [point('shelter'), point('point'), 'distance'] }),
		phase('search', { part: 2, lines: [25, 53, 57, 70, 71, 73, 74, 78, 83, 84, 86, 87, 58] }, [enter('ledger', 'ledger', 'tray', { bind: null, from: 'lake' })], {
			// `move`'s locals show while the radio's first broadcast runs through it; the search's numbers
			// have the row to themselves after that, and `stopDistance` once the search has stopped.
			watch: [
				{ name: 'direction', shows: (s) => inMove(s) || (s.line === 58 && 'move' in s.data) },
				{ name: 'robot', shows: inMove },
				{ name: 'nextSpot', shows: inMove },
				{ name: 'changed', shows: inMove },
				{ name: 'fewestStillNeeded(state)', fold: true },
				{ name: 'stopDistance', shows: (s) => s.line === 58 }
			]
		}),
		phase('return', { part: 2, lines: [91] }, [leave('ledger'), enter('result', 'result', 'source', { bind: 'result' })], { watch: ['result'] })
	]
});

/** A step of the radio's first broadcast, tried in full inside `move` (line 57's command, then 70 to 87). */
function inMove(step: StageStep): boolean {
	return (step.line === 57 && !('popped' in step.data)) || (step.line >= 70 && step.line <= 87);
}

/** A watched point: it folds away first on a phone, where the counts matter more. */
function point(name: string): Watched {
	return { name, fold: true };
}

/** What a step does, for familiarity and for each move's length. */
export type Event =
	| 'row'
	| 'pane'
	| 'robots'
	| 'ring'
	| 'probe'
	| 'beam'
	| 'sum'
	| 'hatch'
	| 'crack'
	| 'merge'
	| 'merged'
	| 'heat'
	| 'start'
	| 'radio'
	| 'outline'
	| 'aim'
	| 'check'
	| 'bump'
	| 'glide'
	| 'changed'
	| 'fizzle'
	| 'ghost'
	| 'pop'
	| 'probe2'
	| 'herd'
	| 'stop'
	| 'return';

export function eventOf(step: StageStep): Event {
	const d = step.data ?? {};
	switch (step.line) {
		case 23:
			return 'row' in d ? 'row' : 'pane';
		case 25:
			return 'robots';
		case 30:
			return 'distance' in d ? 'ring' : 'probe';
		case 31:
			return 'beam';
		case 34:
			return 'sum';
		case 41:
			return 'hatch';
		case 42:
			return 'crack';
		case 43:
			return 'point' in d ? 'merge' : 'merged';
		case 50:
			return 'heat';
		case 53:
			return 'start';
		case 57:
			return 'popped' in d ? ('states' in d ? 'pop' : 'probe2') : 'radio';
		case 70:
		case 71:
			return 'outline';
		case 73:
			return 'aim';
		case 74:
			return 'check';
		case 78:
			return 'bump';
		case 83:
			return 'glide';
		case 84:
			return 'changed';
		case 86:
			return 'fizzle';
		case 87:
			return 'ghost';
		case 58:
			return 'move' in d ? 'herd' : 'stop';
		default:
			return 'return';
	}
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the least its repeats
 * may take it to (`least`). A ring spreading, the beam drawing back and a robot gliding keep time
 * enough to follow; a tile's number sinking into the ice may go fast.
 */
const MOVES: Partial<Record<Event, { first: number; least: number; beat?: number }>> = {
	row: { first: 600, least: 90 },
	pane: { first: 900, least: 250 },
	robots: { first: 900, least: 160 },
	ring: { first: 450, least: 55, beat: 130 },
	probe: { first: 800, least: 110 },
	beam: { first: 1000, least: 140, beat: 200 },
	sum: { first: 900, least: 220 },
	hatch: { first: 500, least: 80 },
	crack: { first: 1300, least: 220 },
	merge: { first: 400, least: 50, beat: 110 },
	merged: { first: 700, least: 120 },
	heat: { first: 800, least: 160 },
	// The start state's boxes close in over the whole move, so it may be short and never stands still.
	start: { first: 600, least: 160 },
	radio: { first: 700, least: 160 },
	outline: { first: 400, least: 60 },
	aim: { first: 500, least: 70 },
	check: { first: 350, least: 50 },
	bump: { first: 650, least: 120 },
	glide: { first: 650, least: 120 },
	changed: { first: 350, least: 50 },
	fizzle: { first: 700, least: 160 },
	ghost: { first: 700, least: 160 },
	pop: { first: 420, least: 55, beat: 130 },
	probe2: { first: 600, least: 70, beat: 130 },
	herd: { first: 600, least: 110, beat: 180 },
	stop: { first: 1200, least: 400 }
};

/**
 * The rounds: one robot's search (its rings and its beam), one hatch's flood (the hatch, its crack and
 * each tile merging), one command of the first broadcast tried in full, one region's stream of popped
 * states, and one region's playback.
 */
const roundsOf = (steps: readonly StageStep[]) =>
	roundKeys(steps, {
		opens: (step, i) => {
			const ev = eventOf(step);
			const prev = steps[i - 1];
			if ((ev === 'ring' || ev === 'probe') && !(prev && prev.line === 30 && eventOf(prev) === 'ring' && sameRobot(prev, step))) return 'robot';
			if (ev === 'hatch') return 'hatch';
			if (ev === 'radio') return 'command';
			if ((ev === 'pop' || ev === 'probe2') && !(prev && prev.line === 57 && 'popped' in prev.data && prev.data.region === step.data.region && prev.data.level === step.data.level && ev === 'pop')) return 'level';
			if (ev === 'herd') return 'move';
			return null;
		},
		breaks: (step) => [23, 25, 34, 36, 50, 53, 91].includes(step.line) || eventOf(step) === 'stop'
	});

const sameRobot = (a: StageStep, b: StageStep) => JSON.stringify(a.data.robot) === JSON.stringify(b.data.robot) && a.data.region === b.data.region;

/**
 * The groups a merged beat may play as one move: a few tiles merging into the heat, one "at least"
 * level of popped states, two moves of the playback.
 */
const groupsOf = (steps: readonly StageStep[]) => {
	let merges = 0;
	return steps.map((step, i) => {
		const ev = eventOf(step);
		if (ev === 'hatch') merges = 0;
		if (ev === 'merge') return `m${i - (merges++ % 6)}`;
		return undefined;
	});
};

/** How long each finish holds, and the first playback's last move, ms. */
const FINISH = 1500;
const HOME = 1200;

/** The pace hints: familiarity keyed by what a step does, each move's length, and the rounds. */
export const pace = (steps: readonly StageStep[]) => {
	const keys = roundsOf(steps);
	const groups = groupsOf(steps);
	const firstBeam = steps.findIndex((s) => s.line === 31);
	const firstHome = steps.findIndex((s) => s.line === 58 && (s.data.stopDistance != null || !('move' in s.data)));
	const firstBump = steps.findIndex((s) => s.line === 78);
	return {
		kind: (step: StageStep) => `${step.part}:${eventOf(step)}`,
		move: (step: StageStep) => MOVES[eventOf(step)] ?? false,
		round: (_: StageStep, i: number) => keys[i],
		group: (_: StageStep, i: number) => groups[i] ?? keys[i],
		// The first robot's search, the first hatch, the first command and the first region's states play
		// in full; the rest skim in their chapter's ramp.
		show: (rounds: readonly Round[]) => firstRounds(rounds),
		hold: (step: StageStep, i: number) => {
			if (eventOf(step) === 'return') return FINISH;
			if (i === firstHome) return HOME;
			if (i === firstBeam || i === firstBump) return 800;
			return undefined;
		},
		learn: 2,
		fade: 0.7,
		budget: 56_000
	};
};

/**
 * The runs allowed under 30 s, each with its reason (`extras/pace.test.ts` fails any other short run).
 * None: every input plays both parts and fills the budget.
 */
export const short: Record<string, string> = {};
