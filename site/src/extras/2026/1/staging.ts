import { band, enter, fill, leave, phase, slot, staging, type StageStep } from '#lib/replay/stage/index.js';
import type { PaceHints } from '#lib/replay/index.js';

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
 * the gold `j` mark bubbles each count forward; the engine multiplies the first (or last) three.
 */
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const v1 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.26, 66, 130)), fill('main')],
	phases: [
		phase('count', { part: 1, lines: range(6, 9) }, [enter('input', 'input', 'source'), enter('chain', 'chain', 'main', { bind: null })], { watch: ['it', 'it.toInt()'] }),
		phase('order', { part: 1, lines: range(10, 13) }, [leave('input'), enter('train', 'train1', 'track', { bind: null })], { watch: ['it.value', 'it.key'] }),
		phase('return', { part: 1, lines: [14] }, [], { watch: ['acc', 'i'] }),
		phase('count', { part: 2, lines: range(18, 21) }, [leave('train'), leave('chain'), enter('input', 'input', 'source'), enter('chain 2', 'chain', 'main', { bind: null })], { watch: ['it', 'it.toInt()'] }),
		phase('order', { part: 2, lines: range(22, 25) }, [leave('input'), enter('train', 'train1', 'track', { bind: null })], { watch: ['it.value', 'it.key'] }),
		phase('return', { part: 2, lines: [26] }, [], { watch: ['acc', 'i'] })
	]
});

const v2 = staging({
	slots: [slot('source', band('top', 0.2, 44, 110)), slot('track', band('bottom', 0.42, 112, 220)), fill('floor')],
	phases: [
		phase('count', { part: 1, lines: [10, 11, 12, 14] }, [enter('input', 'input', 'source'), enter('counts', 'floor', 'floor', { bind: null })], { watch: ['number', 'v'] }),
		phase('top 3', { part: 1, lines: range(17, 29) }, [leave('input'), enter('train', 'train2', 'track', { bind: null })], { watch: ['key', 'value', 'i'] }),
		phase('return', { part: 1, lines: [34] }, [], { watch: ['acc', 'i'] }),
		phase('count', { part: 2, lines: [10, 11, 12, 14] }, [leave('train'), leave('counts'), enter('input', 'input', 'source'), enter('counts 2', 'floor', 'floor', { bind: null })], { watch: ['number', 'v'] }),
		phase('top 3', { part: 2, lines: range(17, 29) }, [leave('input'), enter('train', 'train2', 'track', { bind: null })], { watch: ['key', 'value', 'i'] }),
		phase('return', { part: 2, lines: [34] }, [], { watch: ['acc', 'i'] })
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
export const TAKES: Record<number, readonly number[]> = { 1: [6, 18], 2: [11], 3: [17, 53] };

const between = (line: number, from: number, to: number) => line >= from && line <= to;
/** A scan pass in v3 (the lamp moving on, reading a plate, testing it) changes little; a run of them speeds up. */
const scan = (line: number) => [18, 19, 20, 25, 54, 55, 56, 61].includes(line);

/** The reduce's last fold: the finish of a part, so the product rolls in, the lamp warms and it holds. */
const last = (s: StageStep) => (s.data as Record<string, unknown> | undefined)?.last === true;

export const pace: Record<number, PaceHints<StageStep>> = {
	// Counting a code takes four steps on four lines; the slips speed up as they pass, but the crane's
	// carry (9) keeps its time so it never outruns a load. The sort (11) and the take (12) are one crane
	// trip each; the return's last fold holds its product to the end of the part.
	1: {
		hold: (s) => ([14, 26].includes(s.line) ? (last(s) ? 4800 : 2800) : [9, 21].includes(s.line) ? 820 : [11, 12, 23, 24].includes(s.line) && 1400),
		same: (a, b) => a.part === b.part && ((between(a.line, 6, 8) && between(b.line, 6, 9)) || (between(a.line, 18, 20) && between(b.line, 18, 21))),
		rush: 0.97,
		min: 340
	},
	// A stencil (25, 26, 28, 29) gives the crane time to come over, carry and press without leaps; so
	// does each carry onto the floor (12), one trip at a time.
	2: {
		hold: (s) => (s.line === 34 ? (last(s) ? 4800 : 2800) : [25, 26, 28, 29].includes(s.line) ? 1000 : s.line === 12 && 900),
		same: (a, b) => a.part === b.part && [11, 12].includes(a.line) && b.line === 11,
		rush: 0.95,
		min: 340
	},
	// Each bubble's swaps hold a little so the half turn reads; the whole run fits two and a half minutes.
	3: {
		// The crane's carry (21) and press (22) keep enough time for the hook to travel smoothly; the
		// cars roll in (13) at a heavy train's pace; each product trip (41, 79) is one crane trip.
		hold: (s) =>
			[43, 83].includes(s.line) ? 3200 : [41, 79].includes(s.line) ? 1500 : [13, 49].includes(s.line) ? 1400 : [31, 32, 67, 68].includes(s.line) ? 900 : [21, 22, 57, 58].includes(s.line) ? 750 : [11, 12, 47, 48].includes(s.line) && 1000,
		same: (a, b) => a.part === b.part && scan(a.line) && scan(b.line),
		rush: 0.82,
		min: 170,
		budget: 150_000
	}
};

/** The lines that only look at the input (v3): it counts the line breaks, then wraps the lazy `numbers` round them. */
export const SETUP: Record<number, { count: readonly number[]; lazy: readonly number[] }> = { 3: { count: [11, 47], lazy: [12, 48] } };
