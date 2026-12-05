/**
 * The colour of a code, the same in every view: its slip on the input, its crate, its column on the
 * counts floor, its card, its plate on a car. Equal codes always get the same tone; the codes run out
 * of tones on a long input, so tones repeat, and they are handed out so that codes standing next to
 * each other somewhere (one line after another on the input, neighbours in map order, neighbours once
 * sorted by count) differ where the four tones allow.
 *
 * The code tones are the four cool ones, `ice`, `cool`, `mid` and `deep`, so the other jobs keep their
 * colours: warm is the light on what the code reads (and part 1's picks), violet only part 2's picks,
 * red warnings. A number that is not a code (a count, a start value, the -1 of an empty car) is
 * written in `dim`, never in the text green, so `cool` only ever tells codes apart and no plain number
 * reads as one. `deep` is also the `j` mark's colour; that mark is a filled block with a letter, never a
 * box with a number, so the two do not meet.
 *
 * Tones come only from an input the trace records as text (an example). The developer's input is never
 * recorded, so there every code stays hidden and uncoloured: no colour on screen comes from it.
 */
import type { StageStep } from '#lib/replay/stage/index.js';
import { codesOf } from './world';

/** The code tones: ice, cool, mid, deep. */
export const TONES = ['var(--cool-b)', 'var(--cool-a)', 'var(--cool-mid)', 'var(--cool-c)'] as const;

/** The glow on a pick: warm in part 1, violet (the palette's second path) in part 2. */
export const pickLight = (part: number) => (part === 2 ? 'var(--violet-a)' : 'var(--warm-a)');

/** A code as the views write it: `"057"` on a slip and `57` on a crate are the same code. */
const norm = (code: string) => (/^-?\d+$/.test(code.trim()) ? String(Number(code)) : code.trim());

/** Each code's tone for an input given as its lines. */
export function toneMap(codes: readonly string[]): Map<string, string> {
	const lines = codes.map(norm).filter((c) => c !== '');
	const first: string[] = [];
	const count = new Map<string, number>();
	for (const c of lines) {
		if (!count.has(c)) first.push(c);
		count.set(c, (count.get(c) ?? 0) + 1);
	}
	// Who stands beside whom, and how much it matters that they differ. The views that hold still count
	// most: the input's lines in order, the map in first-seen order, and the sort both ways (a stable
	// sort keeps ties in map order, so each direction has its own neighbours).
	const near = new Map<string, Map<string, number>>(first.map((c) => [c, new Map<string, number>()]));
	const link = (order: readonly string[], weight: number) => {
		for (let k = 1; k < order.length; k++) {
			const a = order[k - 1];
			const b = order[k];
			if (a === b) continue;
			near.get(a)!.set(b, (near.get(a)!.get(b) ?? 0) + weight);
			near.get(b)!.set(a, (near.get(b)!.get(a) ?? 0) + weight);
		}
	};
	const STILL = 1000;
	link(lines, STILL);
	link(first, STILL);
	link([...first].sort((a, b) => count.get(b)! - count.get(a)!), STILL);
	link([...first].sort((a, b) => count.get(a)! - count.get(b)!), STILL);
	// The long train (version 3) holds the codes in first-seen order and bubbles each count forward past
	// smaller ones, so its neighbours change as it counts: replay that order from the input alone (so the
	// tones stay the same in every version), each moment it stands a little weight. Four tones cannot
	// keep every passing pair apart, so the pairs that stand side by side longest win.
	const train: [string, number][] = [];
	for (const c of lines) {
		let k = train.findIndex(([d]) => d === c);
		if (k < 0) k = train.push([c, 0]) - 1;
		train[k][1]++;
		link(train.map(([d]) => d), 1);
		while (k > 0 && train[k - 1][1] < train[k][1]) {
			[train[k - 1], train[k]] = [train[k], train[k - 1]];
			k--;
			link(train.map(([d]) => d), 1);
		}
	}
	// The tones with the least weight on neighbours that match: first fit in first-seen order (each code
	// takes the tone its placed neighbours weigh least on), then, for an example's handful of codes, a
	// search that keeps any better answer. A long input stops after a fixed number of tries.
	const clash = (c: string, tone: number, out: Map<string, number>) => {
		let w = 0;
		for (const [d, weight] of near.get(c)!) if (out.get(d) === tone) w += weight;
		return w;
	};
	let best = new Map<string, number>();
	let bestCost = 0;
	for (const c of first) {
		const costs = TONES.map((_, tone) => clash(c, tone, best));
		const tone = costs.indexOf(Math.min(...costs));
		bestCost += costs[tone];
		best.set(c, tone);
	}
	const out = new Map<string, number>();
	let tries = 50000;
	const search = (k: number, cost: number) => {
		if (cost >= bestCost || --tries < 0) return;
		if (k === first.length) {
			best = new Map(out);
			bestCost = cost;
			return;
		}
		const c = first[k];
		for (let tone = 0; tone < TONES.length; tone++) {
			out.set(c, tone);
			search(k + 1, cost + clash(c, tone, out));
			out.delete(c);
		}
	};
	if (first.length <= 40) search(0, 0);
	return new Map([...best].map(([c, k]) => [c, TONES[k]]));
}

const cache = new WeakMap<readonly StageStep[], Map<string, string>>();

/** The tones of the input a run's steps record, or none when the input is not recorded (the developer's). */
function tonesOf(steps: readonly StageStep[]): Map<string, string> {
	let map = cache.get(steps);
	if (!map) {
		const input = steps.map((s) => (s.data as Record<string, unknown> | undefined)?.input).find((v) => typeof v === 'string');
		map = toneMap(codesOf(input));
		cache.set(steps, map);
	}
	return map;
}

/** The tone of `code` in a run, or null (no code, or the developer's input). */
export function toneOf(steps: readonly StageStep[], code: unknown): string | null {
	if (code === null || code === undefined) return null;
	return tonesOf(steps).get(norm(String(code))) ?? null;
}
