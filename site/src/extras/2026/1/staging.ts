import { band, enter, fill, leave, phase, slot, staging } from '#lib/replay/stage/index.js';

/**
 * Day 1 on stage, one script per version, because each version builds different things. The input
 * (the shed's code list) hangs along the top; the Christmas train stands on the track at the bottom.
 *
 * v1 runs one chain: each code goes through the lazy sequence's stations onto the `eachCount()`
 * floor, the floor's tags become entry cards, the sort lays them out again, and the train takes the
 * first three and multiplies their keys into the engine's plate.
 *
 * v2 counts into a map on the shed floor, then keeps the top three in two fixed arrays on three flat
 * cars, stencilling values from car to car.
 *
 * v3 keeps two arrays as long as the input on one long train: a lamp scans for each number's car and
 * the deep blue `j` mark bubbles each count forward; the engine multiplies the first (or last) three.
 */
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const v1 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.26, 66, 130)), fill('main')],
	phases: [
		phase('count', { part: 1, lines: range(7, 10) }, [enter('input', 'input', 'source'), enter('chain', 'chain', 'main', { bind: null })], { watch: ['it', 'it.toInt()'] }),
		phase('order', { part: 1, lines: range(11, 14) }, [leave('input'), enter('train', 'train1', 'track', { bind: null })], { watch: ['it.value', 'it.key'] }),
		phase('return', { part: 1, lines: [15] }, [], { watch: ['acc', 'i'] }),
		phase('count', { part: 2, lines: range(19, 22) }, [leave('train'), leave('chain'), enter('input', 'input', 'source'), enter('chain 2', 'chain', 'main', { bind: null })], { watch: ['it', 'it.toInt()'] }),
		phase('order', { part: 2, lines: range(23, 26) }, [leave('input'), enter('train', 'train1', 'track', { bind: null })], { watch: ['it.value', 'it.key'] }),
		phase('return', { part: 2, lines: [27] }, [], { watch: ['acc', 'i'] })
	]
});

const v2 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.42, 112, 220)), fill('floor')],
	phases: [
		phase('count', { part: 1, lines: [15, 16, 17, 19] }, [enter('input', 'input', 'source'), enter('counts', 'floor', 'floor', { bind: null })], { watch: ['number', 'v'] }),
		phase('top 3', { part: 1, lines: range(22, 34) }, [leave('input'), enter('train', 'train2', 'track', { bind: null })], { watch: ['key', 'value', 'i'] }),
		phase('return', { part: 1, lines: [39] }, [], { watch: ['acc', 'i'] }),
		phase('count', { part: 2, lines: [15, 16, 17, 19] }, [leave('train'), leave('counts'), enter('input', 'input', 'source'), enter('counts 2', 'floor', 'floor', { bind: null })], { watch: ['number', 'v'] }),
		phase('top 3', { part: 2, lines: range(22, 34) }, [leave('input'), enter('train', 'train2', 'track', { bind: null })], { watch: ['key', 'value', 'i'] }),
		phase('return', { part: 2, lines: [39] }, [], { watch: ['acc', 'i'] })
	]
});

const v3 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.18, 56, 96)), fill('main')],
	phases: [
		phase('setup', { part: 1, lines: range(11, 14) }, [enter('input', 'input', 'source'), enter('cars', 'cars', 'main', { bind: null })], { watch: ['lines'] }),
		phase('count + order', { part: 1, lines: range(17, 32) }, [], { watch: ['number', 'i', 'target', 'j'] }),
		phase('return', { part: 1, lines: range(39, 43) }, [leave('input'), enter('engine', 'engine3', 'track', { bind: null, from: 'input' })], { watch: ['i', 'result'] }),
		phase('setup', { part: 2, lines: range(47, 50) }, [leave('engine'), leave('cars'), enter('input', 'input', 'source'), enter('cars 2', 'cars', 'main', { bind: null })], { watch: ['lines'] }),
		phase('count + order', { part: 2, lines: range(53, 68) }, [], { watch: ['number', 'i', 'target', 'j'] }),
		phase('return', { part: 2, lines: range(75, 83) }, [leave('input'), enter('engine', 'engine3', 'track', { bind: null, from: 'input' })], { watch: ['i', 'j', 'result'] })
	]
});

export const scripts = { 1: v1, 2: v2, 3: v3 };

/** The lines each version reads a code on: the input tears off a slip for each. */
export const TAKES: Record<number, readonly number[]> = { 1: [7, 19], 2: [16], 3: [17, 53] };

/** The lines that only look at the input (v3): it counts the line breaks, then wraps the lazy `numbers` round them. */
export const SETUP: Record<number, { count: readonly number[]; lazy: readonly number[] }> = { 3: { count: [11, 47], lazy: [12, 48] } };
