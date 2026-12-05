import { band, enter, fill, leave, move, phase, slot, staging } from '#lib/replay/stage/index.js';

/**
 * Day 2 on stage. Part 1 maps the input, letter by letter, into a program of colour chips; a needle
 * walks the colour ring from `current` to each `color`, counting the places it passes. Part 2 maps
 * the input again, letter by letter into piles, one per colour; the farthest pile gives up a chip each
 * turn until none is left. Each part ends on its returned `distance`. The program list keeps to a
 * column at the side even on a phone, so the ring beside it stays large enough to read.
 */
export default staging({
	slots: [slot('source', band('top', 0.28, 48, 132)), slot('side', band('right', 0.3, 84, 280)), fill('main')],
	phases: [
		phase('parse', { part: 1, lines: [25] }, [enter('input', 'input', 'source'), enter('program', 'chips', 'main', { from: 'input' })], { watch: ['it', 'it.toColor()', 'program'] }),
		phase('walk', { part: 1, lines: [29, 30, 31] }, [leave('input'), move('program', 'side'), enter('ring', 'ring', 'main', { bind: null })], { watch: ['color', 'current', 'distance'] }),
		phase('return', { part: 1, lines: [33] }, [enter('result', 'result', 'source', { bind: 'distance' })], { watch: ['distance'] }),
		phase('count', { part: 2, lines: [37] }, [leave('result'), leave('ring'), leave('program'), enter('input', 'input', 'source'), enter('piles', 'piles', 'main', { bind: 'program', from: 'input' })], { watch: ['program'] }),
		phase('farthest', { part: 2, lines: [48, 49, 50, 51] }, [leave('input')], { watch: ['current', 'nextColor', 'distance'] }),
		phase('return', { part: 2, lines: [53] }, [enter('result', 'result', 'source', { bind: 'distance' })], { watch: ['distance'] })
	]
});
