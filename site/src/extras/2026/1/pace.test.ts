import { describe, expect, it } from 'vitest';
import example from './trace-example-1.json';
import mine from './trace-mine.json';
import { phaseStarts, type StageStep } from '#lib/replay/stage/index.js';
import type { Trace } from '#lib/replay/index.js';
import { CHAPTER, FAST, paceOf, paceTable, RATIO, RULES, SLOW_OUT, stepsOf } from './pace';
import { scripts } from './staging';

const traces = { example: example as Trace<unknown>, mine: mine as Trace<unknown> };
const runs = Object.entries(traces).flatMap(([input, trace]) =>
	[1, 2, 3].map((version) => {
		const steps = stepsOf(trace, version);
		const script = scripts[version as 1 | 2 | 3];
		const carry = (input === 'mine' ? RULES[version].mine : RULES[version].carry) ?? {};
		return { name: `${input} v${version}`, version, steps, script, carry, d: paceOf(steps, script, RULES[version], input === 'mine') };
	})
);

/** Each chapter's steps after its first, with the phase it belongs to. */
function stretches(steps: StageStep[], script: (typeof scripts)[1]) {
	const opens = phaseStarts(script, steps)
		.map((s, p) => ({ s, p }))
		.filter((x): x is { s: number; p: number } => x.s !== null)
		.sort((a, b) => a.s - b.s);
	return opens.map(({ s, p }, k) => ({ title: script.phases[p].title, from: s + 1, to: (opens[k + 1]?.s ?? steps.length) - 1 }));
}

describe('paceOf', () => {
	it.each(runs)('$name: holds each chapter, and never jumps between neighbours inside one', ({ steps, script, d, version, carry }) => {
		const picks = RULES[version].picks;
		for (const { from, to, title } of stretches(steps, script)) {
			expect(d[from - 1]).toBe(CHAPTER);
			for (let k = from + 1; k <= to; k++) {
				// A pick or a part's finish is pinned; everything else ramps into and out of it.
				// A carry keeps its own floor while the steps beside it stay quick: a beat, not a change of speed.
				const pinned = (i: number) => (title === 'return' && picks.includes(steps[i].line)) || (title === 'return' && i === to) || steps[i].line in carry;
				if (pinned(k) || pinned(k - 1)) continue;
				expect(d[k] / d[k - 1], `${title} step ${k}`).toBeLessThanOrEqual(RATIO + 1e-9);
				expect(d[k - 1] / d[k], `${title} step ${k}`).toBeLessThanOrEqual(RATIO + 1e-9);
			}
		}
	});

	it.each(runs)('$name: a long stretch runs fast in its middle and slows down again by its end', ({ steps, script, d }) => {
		for (const { from, to, title } of stretches(steps, script)) {
			const n = to - from + 1;
			if (n < 40 || title === 'return') continue;
			const mid = d.slice(from + Math.floor(n * 0.4), from + Math.floor(n * 0.6));
			// A stretch still learning new lines (the example's first top 3 loop) need not reach the floor.
			expect(Math.min(...mid), title).toBeLessThan(Math.min(d[from], d[to]) * 0.7);
			expect(Math.min(...d.slice(from, to + 1)), title).toBeLessThan(FAST * 1.8);
			expect(d[to], title).toBeGreaterThanOrEqual(SLOW_OUT * 0.95);
			expect(d[from], title).toBeGreaterThan(FAST * 2);
		}
	});

	it.each(runs)('$name: each part ends on its finish beat, each pick has its whole trip', ({ steps, script, d, version }) => {
		for (const { to, title, from } of stretches(steps, script)) {
			if (title !== 'return') continue;
			expect(d[to]).toBe(RULES[version].finish);
			for (let k = from; k < to; k++) if (RULES[version].picks.includes(steps[k].line)) expect(d[k]).toBe(RULES[version].pick);
		}
	});

	it.each(runs)('$name: every carry keeps a carrier pace', ({ steps, d, carry }) => {
		steps.forEach((s, i) => {
			if (s.line in carry) expect(d[i]).toBeGreaterThanOrEqual(carry[s.line]);
		});
	});

	it('finds every step of every trace by its data', () => {
		const table = paceTable(Object.values(traces), scripts);
		for (const r of runs) r.steps.forEach((s, i) => expect(table.get(s.data as object)).toBe(r.d[i]));
	});
});
