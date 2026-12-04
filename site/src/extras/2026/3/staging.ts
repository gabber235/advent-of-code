import { band, enter, fill, leave, phase, slot, staging, type Staging } from '#lib/replay/stage/index.js';
import { LINES } from './survey';

/**
 * Day 3 on stage, one script per version (their phases open on different lines). Each part parses the
 * input into the tree map, letter by letter, lifts the trees out of it into a list, then pins a
 * surveyor's cord to each tree and tries squares on it: part 1 upright, part 2 tilted. Each part ends
 * on its returned sum. The map and the tree list keep the same places in both versions, so flipping
 * the version on one input shows only what the two algorithms do differently.
 */
/** On a phone the tree list keeps a narrow column, so the map takes most of the stage. */
const slots = [slot('source', band('top', 0.16, 52, 92)), slot('side', band('right', 0.28, 108, 250), band('right', 0.2, 64, 96)), fill('main')];

/** Every variable the code changes in the chapter, by its name in the code. */
const SQUARES: Record<number, string[]> = {
	1: ['startPoint', 'maxSize', 'it', 'size', 'places', 'isTree(it)'],
	2: ['startPoint', 'maxSize', 'it', 'size']
};
const TILTED: Record<number, string[]> = {
	1: ['startPoint', 'maxSize', 'count', 'size', 'main', 'size - main', 'point2', 'point3', 'point4', 'places', 'isTree(it)'],
	2: ['startPoint', 'maxSize', 'count', 'size', 'startRotation', 'endRotation', 'rotation']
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
