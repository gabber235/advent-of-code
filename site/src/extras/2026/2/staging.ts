import { enter, leave, move, phase, staging } from '#lib/replay/stage/index.js';

/**
 * Day 2 on stage: the input lifts out into a program of colour chips; a needle walks the colour ring
 * clockwise from `current` to each `color`; then the chips fall into piles, one per colour, and the
 * farthest pile gives up a chip each turn until none is left.
 */
export default staging({
	phases: [
		phase('parse', { part: 1, lines: [22] }, [enter('input', 'input', 'source', { bind: 'program' }), enter('program', 'chips', 'main', { from: 'input' })], { watch: ['program'] }),
		phase('walk', { part: 1, lines: [27] }, [leave('input'), move('program', 'side'), enter('ring', 'ring', 'main', { bind: null })], { watch: ['current', 'color', 'distance'] }),
		phase('count', { part: 2, lines: [34] }, [leave('ring'), enter('piles', 'piles', 'main', { bind: 'program', from: 'program' }), leave('program')], { watch: ['program'] }),
		phase('farthest', { part: 2, lines: [40, 43] }, [], { watch: ['current', 'nextColor', 'distance'] })
	]
});
