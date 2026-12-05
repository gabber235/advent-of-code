/**
 * Day 1's pace: how long each step of a run shows. A long stretch of repeated steps (crates loading,
 * the scan, the bubble, a map over every entry) eases in, runs fast through its middle and eases out
 * again before its chapter ends, so the speed never jumps from slow to fast. A line of code running
 * for the first time still slows the run, but the steps around it ease into and out of it. Each pick
 * on a return line gets a full, lit trip and the last step of each part holds for its finish beat.
 *
 * Workaround: the kit's `schedule` only eases one way (it speeds a run up step by step but cannot see
 * the end of a run coming, so it never slows down before a stretch ends), and its pace hints see one
 * step at a time. So this day computes every step's time itself from the whole run and hands it to
 * `StageReplay` through `pace.hold`, keyed by each step's `data` object (the replay passes the
 * trace's step data through unchanged). Remove this once the kit's schedule can ease out before a run
 * ends, or gives its hints the whole run.
 */
import { phaseStarts, type Staging, type StageStep } from '#lib/replay/stage/index.js';
import { familiarity } from '#lib/replay/timeline/schedule.js';
import type { Trace } from '#lib/replay/index.js';

/** The kit's stage replay pace (`StageReplay`): an ordinary step, the floor every move needs, a chapter's hold. */
export const BASE = 620;
export const FAST = 180;
export const CHAPTER = 2400;
/** How slow a stretch gets again by its last step. */
export const SLOW_OUT = 520;
/** Neighbouring steps differ by at most this factor, both ways: a change of speed always ramps. */
export const RATIO = 1 / 0.82;

/** What a version's run needs: which lines repeat part 1's, the lines that carry a pick to the engine, and how long a part's last step holds. */
export interface ReturnRules {
	/** The line as part 1 has it: part 2's copy of a line was already seen there, so it rushes. */
	kind: (line: number, part: number) => number;
	picks: readonly number[];
	/** How long a pick step takes: its whole trip, lit, at a carrier's pace. */
	pick: number;
	/** How long the last step of a part takes (its finish beat; on v1 and v2 also the third pick). */
	finish: number;
	/**
	 * The least time of a step on which a crane carries something across the stage, by line, so the trip
	 * keeps a carrier's pace (craft guide: a trip takes 200 to 400 ms, nothing faster than about 3 px a
	 * ms) even in a stretch's fast middle; the steps beside it stay fast. On the developer's input only
	 * the carries it still draws (`mine`).
	 */
	carry: Record<number, number>;
	mine?: Record<number, number>;
}

/** A crane carrying a crate or card across the floor in about half its step. */
const ACROSS = 560;
/** A stencil or a plate swap carried to the next car (v2's stencils from the cradle over the engine cross the train: `ACROSS`). */
const CAR = 380;
const each = (lines: readonly number[], ms: number) => Object.fromEntries(lines.map((l) => [l, ms]));

export const RULES: Record<number, ReturnRules> = {
	// The last fold carries the third key in the first 46% of the step, as long as each of the first two
	// trips in the chapter's first step, then the product rolls in and the lamp warms.
	1: { kind: (line, part) => (part === 2 && line >= 19 && line <= 26 ? line - 12 : line), picks: [], pick: BASE, finish: CHAPTER, carry: each([10, 22], ACROSS) },
	2: { kind: (line) => line, picks: [], pick: BASE, finish: CHAPTER, carry: { ...each([17, 33, 34], ACROSS), ...each([30, 31], CAR) }, mine: { ...each([33, 34], ACROSS), ...each([30, 31], CAR) } },
	// Each product step carries one code (to 75% of the step), then the lamp warms on the return line.
	3: { kind: (line, part) => (part === 2 && line >= 47 && line <= 68 ? line - 36 : line), picks: [41, 79], pick: 1500, finish: 2000, carry: { ...each([21, 57], ACROSS), ...each([31, 32, 67, 68], CAR) } }
};

const smooth = (x: number) => x * x * (3 - 2 * x);
/** From `slow` at x = 0 to `fast` at x = 1, evenly in how fast it feels (by ratio), soft at both ends. */
const glide = (slow: number, fast: number, x: number) => slow * (fast / slow) ** smooth(Math.max(0, Math.min(1, x)));

/**
 * The ramp of a stretch of `n` repeated steps: step `k`'s time before familiarity. It eases in from
 * `slowIn` over its first part, holds `FAST` and eases out to `SLOW_OUT` over its last part, both
 * parts longer on a longer stretch.
 */
export function envelope(k: number, n: number, slowIn: number): number {
	let lin = Math.max(2, Math.min(40, Math.round(n * 0.3)));
	let lout = Math.max(2, Math.min(24, Math.round(n * 0.2)));
	if (lin + lout > n) {
		const s = n / (lin + lout);
		lin = Math.max(1, lin * s);
		lout = Math.max(1, lout * s);
	}
	const into = k < lin ? glide(slowIn, FAST, k / lin) : FAST;
	const left = n - 1 - k;
	const out = left < lout ? glide(SLOW_OUT, FAST, left / lout) : FAST;
	return Math.max(into, out);
}

/** Every step's time, in ms at 1x, for one version's run (its parts joined, as the replay plays them). */
export function paceOf(steps: readonly StageStep[], script: Staging, rules: ReturnRules, mine = false): number[] {
	const n = steps.length;
	const d = new Array<number>(n).fill(BASE);
	const starts = phaseStarts(script, steps);
	const opens = starts.map((s, p) => ({ s, p })).filter((x): x is { s: number; p: number } => x.s !== null).sort((a, b) => a.s - b.s);
	const seen = new Map<number, number>();
	const kindOf = (s: StageStep) => rules.kind(s.line, s.part);
	const times = (s: StageStep) => {
		const kind = kindOf(s);
		const k = seen.get(kind) ?? 0;
		seen.set(kind, k + 1);
		return k;
	};
	opens.forEach(({ s, p }, at) => {
		const end = (opens[at + 1]?.s ?? n) - 1;
		d[s] = CHAPTER;
		times(steps[s]);
		const body = end - s;
		if (body <= 0) return;
		const ret = script.phases[p].title === 'return';
		const first = s + 1;
		// A stretch the run has seen before (part 2 repeats part 1's lines) starts less slowly.
		const slowIn = BASE * Math.max(0.7, Math.min(1, familiarity(seen.get(kindOf(steps[first])) ?? 0)));
		const pinned: boolean[] = [];
		for (let k = first; k <= end; k++) {
			const fam = BASE * familiarity(times(steps[k]));
			let v = Math.max(fam, envelope(k - first, body, slowIn));
			let pin = false;
			if (ret && rules.picks.includes(steps[k].line)) {
				v = rules.pick;
				pin = true;
			}
			if (ret && k === end) {
				v = rules.finish;
				pin = true;
			}
			d[k] = Math.max(FAST, v);
			pinned.push(pin);
		}
		// No two neighbours differ by more than RATIO: slow steps (a new line, a pick, the stretch's
		// ends) slow the steps either side of them a little, so the speed always ramps. Only ever slower.
		for (let k = first + 1; k <= end; k++) if (!pinned[k - first]) d[k] = Math.max(d[k], d[k - 1] / RATIO);
		for (let k = end - 1; k >= first; k--) if (!pinned[k - first]) d[k] = Math.max(d[k], d[k + 1] / RATIO);
		// A carry keeps its carrier's pace; the steps around it keep theirs (a quick drop, then the carry).
		const carry = mine ? (rules.mine ?? {}) : rules.carry;
		for (let k = first; k <= end; k++) if (!pinned[k - first]) d[k] = Math.max(d[k], carry[steps[k].line] ?? 0);
	});
	return d;
}

/** The steps of one version as the replay joins them: its parts in order. */
export function stepsOf(trace: Trace<unknown>, version: number): StageStep[] {
	return trace.runs
		.filter((r) => r.version === version)
		.sort((a, b) => a.part - b.part)
		.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data as Record<string, unknown> })));
}

/** Each step's time in every version of every trace, by the step's `data` object. */
export function paceTable(all: readonly Trace<unknown>[], scripts: Record<number, Staging>): WeakMap<object, number> {
	const table = new WeakMap<object, number>();
	for (const trace of all) {
		for (const version of new Set(trace.runs.map((r) => r.version))) {
			const script = scripts[version];
			if (!script) continue;
			const steps = stepsOf(trace, version);
			const d = paceOf(steps, script, RULES[version] ?? RULES[1], trace.input === 'mine');
			steps.forEach((s, i) => {
				if (s.data && typeof s.data === 'object') table.set(s.data, d[i]);
			});
		}
	}
	return table;
}
