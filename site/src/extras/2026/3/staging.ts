import type { PaceHints } from '#lib/replay/timeline/schedule.js';
import { band, enter, fill, leave, phase, slot, staging, type PaceRun, type StageStep, type Staging, type Watched } from '#lib/replay/stage/index.js';
import { LINES, featured, sweepTurns } from './survey';

/**
 * Day 3 on stage, one script per version (their phases open on different lines). Each part parses the
 * input into the tree map, letter by letter, lifts the trees out of it into a list, then pins a
 * surveyor's cord to each tree and tries squares on it: part 1 upright, part 2 tilted. Each part ends
 * on its returned sum. The map and the tree list keep the same places in both versions, so flipping
 * the version on one input shows only what the two algorithms do differently.
 */
/** On a phone the tree list keeps a narrow column, so the map takes most of the stage. */
const slots = [slot('source', band('top', 0.16, 52, 92)), slot('side', band('right', 0.28, 108, 250), band('right', 0.2, 64, 96)), fill('main')];

/**
 * Every variable the code changes in the chapter, by its name in the code. Where the watch row has no
 * room (a phone, v1's eleven names), the ones the stage also draws fold away first (`fold`).
 */
const folds = (name: string): Watched => ({ name, fold: true });
const SQUARES: Record<number, Watched[]> = {
	1: ['startPoint', folds('maxSize'), 'it', 'size', folds('places'), folds('isTree(it)')],
	2: ['startPoint', folds('maxSize'), 'it', 'size']
};
const TILTED: Record<number, Watched[]> = {
	1: ['startPoint', folds('maxSize'), 'count', 'size', 'main', folds('size - main'), folds('point2'), folds('point3'), folds('point4'), folds('places'), folds('isTree(it)')],
	2: ['startPoint', folds('maxSize'), 'count', 'size', folds('startRotation'), folds('endRotation'), 'rotation']
};

function script(version: number): Staging {
	const p1 = LINES[version][1];
	const p2 = LINES[version][2];
	const lines = (l: typeof p1) =>
		[l.tree, l.bound, l.zero, l.size, l.tilt, l.cross, l.tray, ...(l.adds ?? []), ...(l.points ?? []), ...(l.clamp ?? []), ...l.drive, l.inc, l.ret].filter(
			(n): n is number => n !== undefined
		);
	const map = `map${version}`;
	return staging({
		slots,
		phases: [
			phase('parse', { part: 1, lines: [p1.parse] }, [enter('input', 'input', 'side'), enter('grid', map, 'main', { from: 'input' })], { watch: ['ch', 'ch.toPlace()'] }),
			phase('find trees', { part: 1, lines: [p1.find] }, [leave('input'), enter('trees', 'trees', 'side', { from: 'grid', bind: 'grid.findAll(Place.Tree)' })], {
				watch: ['grid.findAll(Place.Tree)']
			}),
			phase('squares', { part: 1, lines: lines(p1) }, [], { watch: SQUARES[version] }),
			// The sum is the finish beat's to show: it prints in the result band as the counts land, never ahead in the watch.
			phase('return', { part: 1, lines: [p1.find] }, [enter('result', 'result', 'source', { bind: 'sumOf { ... }' })]),
			phase(
				'parse',
				{ part: 2, lines: [p2.parse] },
				[leave('result'), leave('trees'), leave('grid'), enter('input', 'input', 'side'), enter('grid2', map, 'main', { from: 'input', bind: 'grid' })],
				{ watch: ['ch', 'ch.toPlace()'] }
			),
			phase('find trees', { part: 2, lines: [p2.find] }, [leave('input'), enter('trees2', 'trees', 'side', { from: 'grid2', bind: 'grid.findAll(Place.Tree)' })], {
				watch: ['grid.findAll(Place.Tree)']
			}),
			phase('tilted squares', { part: 2, lines: lines(p2) }, [], { watch: TILTED[version] }),
			phase('return', { part: 2, lines: [p2.find] }, [enter('result2', 'result', 'source', { bind: 'sumOf { ... }' })])
		]
	});
}

export default { 1: script(1), 2: script(2) };

/**
 * The pace of a featured sweep (one of the few that play square by square, `featured`): each square it
 * tries gets one turn of at most `FEATURE_TURN` ms, shorter on a long sweep so it ends within
 * `FEATURE_MS`, never under `FEATURE_MIN`; a closed square takes `SWEEP_CLOSED` turns.
 */
export const FEATURE_TURN = 200;
export const FEATURE_MIN = 120;
export const FEATURE_MS = 3800;
/** A featured sweep on the developer's map: the frame grows and swings at block scale while each closed square sparks. */
export const BLOCK_SWEEP = 3200;
/** Any other sweep on the developer's map: the same move, quickly. */
export const BLOCK_SKIM = 1100;
/** The share of a sweep step the frame spends on its squares; the rest is its start and end. */
export const SWEEP_SPAN = 0.88;
/** One turn of a featured sweep of `turns` turns, in ms. */
export const featureTurn = (turns: number) => Math.max(FEATURE_MIN, Math.min(FEATURE_TURN, (FEATURE_MS * SWEEP_SPAN) / Math.max(1, turns)));

/**
 * Which try a step belongs to, for the kit's rounds: a round opens on each step that counts `tries`
 * (each square size tried, a whole sweep) and runs to the next; a tree's pin opens the round of its
 * first try. `undefined` outside
 * the squares (the parse, the tree list, the sum).
 */
export function tryRounds(steps: readonly StageStep[]): (number | undefined)[] {
	const out: (number | undefined)[] = [];
	let at: number | undefined;
	let n = 0;
	/** Right after a tree's pin: its first try (or its sweep) goes on in the pin's round. */
	let pinned = false;
	for (const { data } of steps) {
		if ('sumOf { ... }' in data || 'grid' in data || 'grid.findAll(Place.Tree)' in data) at = undefined;
		else if ('tries' in data) {
			if (!pinned) at = n++;
			pinned = !!data.startPoint && typeof data.count !== 'number';
		}
		out.push(at);
	}
	return out;
}

/**
 * An ordinary step per version, in ms. v1 traces more statements per try than v2 (eleven watched names
 * to v2's seven), so its step is a little shorter: its longest example then keeps every featured sweep
 * inside 60 s.
 */
export const BASE: Record<number, number> = { 1: 480, 2: 520 };

/**
 * The day's pace hint for the kit's schedule. Each try is a round. The first try of each part traced
 * statement by statement plays in full, and so do the few sweeps that play square by square (`featured`),
 * which hold; every other try skims past in the chapter's speed ramp, which the kit fits to the budget.
 */
export function pace(steps: readonly StageStep[], { version }: PaceRun): PaceHints<StageStep> {
	const shown = featured(steps);
	const tries = tryRounds(steps);
	return {
		base: BASE[version] ?? BASE[2],
		first: 1.3,
		round: (_, i) => tries[i],
		show: (rounds) => {
			const out = new Set<number>();
			const opened = new Set<string | number>();
			rounds.forEach((r, j) => {
				const sweeps = steps.slice(r.from, r.to).some((s) => 'sweep' in s.data);
				// The first try of each part traced statement by statement.
				if (!sweeps && !opened.has(r.repeat)) out.add(j), opened.add(r.repeat);
				if ([...shown].some((i) => i >= r.from && i < r.to)) out.add(j);
			});
			return out;
		},
		hold: (step, i) => {
			if (!('sweep' in step.data)) return false;
			const { order, sweep } = step.data;
			if (!Array.isArray(order)) return shown.has(i) ? BLOCK_SWEEP : BLOCK_SKIM;
			if (!shown.has(i)) return false;
			const turns = sweepTurns(order.length, Array.isArray(sweep) ? sweep.length : 0);
			return Math.round((turns * featureTurn(turns)) / SWEEP_SPAN);
		}
	};
}

/**
 * The runs allowed under 30 s, each with its reason (`extras/pace.test.ts` fails any other short run).
 */
export const short: Record<string, string> = {
	'example-2 v2': 'part 1 only, 60 steps: v2 sweeps a tree in one step, and every step plays at its own pace'
};
