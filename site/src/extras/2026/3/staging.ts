import type { PaceHints } from '#lib/replay/timeline/schedule.js';
import { band, enter, fill, leave, phase, slot, staging, type StageStep, type Staging, type Watched } from '#lib/replay/stage/index.js';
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
/**
 * The fastest step in the middle of a ramp, and how many steps each end of a ramp eases over. A short
 * run has few steps to fly through, so its ramps fly less fast (`rampFloor`) and it still lasts about
 * 30 s.
 */
export const RAMP_SHAPE = { floor: 55, edge: 5 } as const;
export const rampFloor = (steps: number) => Math.round(Math.max(RAMP_SHAPE.floor, Math.min(300, 18_000 / Math.max(1, steps))));

/** One turn of a featured sweep of `turns` turns, in ms. */
export const featureTurn = (turns: number) => Math.max(FEATURE_MIN, Math.min(FEATURE_TURN, (FEATURE_MS * SWEEP_SPAN) / Math.max(1, turns)));

/**
 * Which stretch a step belongs to, for the speed ramps: the parse letter by letter, the trees lifting
 * out, the statements of a part's first trees, and from the part's first sweep on the run of trees.
 */
function stretch(step: StageStep, i: number, firstSweep: ReadonlyMap<number, number>): string | undefined {
	if ('sumOf { ... }' in step.data) return undefined;
	if ('grid' in step.data) return `parse${step.part}`;
	if ('grid.findAll(Place.Tree)' in step.data) return `find${step.part}`;
	const from = firstSweep.get(step.part);
	return from !== undefined && i >= from ? `trees${step.part}` : `work${step.part}`;
}

/**
 * The day's pace hint for the kit's schedule. Each long repetitive stretch is a speed ramp (kit
 * `ramp`): it starts slow, flies in the middle and slows down at its end, and a line running for the
 * first time inside it still plays slowly. Only a few sweeps per part play square by square
 * (`featured`); they hold and end the ramp around them, so the run slows down into each and speeds up
 * after it. Every other sweep skims past inside its ramp.
 */
export function pace(steps: readonly StageStep[]): PaceHints<StageStep> {
	const shown = featured(steps);
	const firstSweep = new Map<number, number>();
	steps.forEach((s, i) => 'sweep' in s.data && !firstSweep.has(s.part) && firstSweep.set(s.part, i));
	return {
		base: 520,
		first: 1.3,
		min: 40,
		budget: 56_000,
		rampShape: { ...RAMP_SHAPE, floor: rampFloor(steps.length) },
		ramp: (step, i) => stretch(step, i, firstSweep),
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

