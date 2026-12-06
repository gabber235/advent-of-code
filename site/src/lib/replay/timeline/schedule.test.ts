import { describe, expect, it } from 'vitest';
import { BEAT, indexAt, JOIN, LIMIT, paceProblems, pickRounds, schedule, SEEN, SPEEDUP, type Round } from './schedule';

type S = { line: number; data: { v: number; key?: boolean; round?: number } };
const steps = (values: number[], key: number[] = []): S[] => values.map((v, i) => ({ line: 1, data: { v, key: key.includes(i) } }));
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** `rounds` rounds of `size` steps each, over lines 1 to `size`, with a round key. */
const loop = (rounds: number, size: number): S[] => range(rounds * size).map((i) => ({ line: (i % size) + 1, data: { v: i, round: Math.floor(i / size) } }));

/** No visible step is more than `SPEEDUP` times shorter than the visible one before it. */
const gradual = (d: number[], skip: (i: number) => boolean = () => false) => {
	let last = -1;
	for (let i = 0; i < d.length; i++) {
		if (skip(i)) continue;
		if (last >= 0) expect(d[i] * SPEEDUP).toBeGreaterThanOrEqual(d[last] - 1e-6);
		last = i;
	}
};

describe('schedule', () => {
	it('gives every ordinary step the base time', () => {
		const s = schedule(steps([1, 2, 3]), { base: 400 });
		expect(s.durations).toEqual([400, 400, 400]);
		expect(s.starts).toEqual([0, 400, 800]);
		expect(s.total).toBe(1200);
	});

	it('lets an important step linger for its hold', () => {
		const s = schedule(steps([1, 2, 3], [1]), { base: 400, hold: (step) => (step.data.key ? 1500 : undefined) });
		expect(s.durations).toEqual([400, 1500, 400]);
	});

	it('speeds through a run of steps with no visible change, and slows again on a change', () => {
		const s = schedule(steps([1, 1, 1, 1, 1, 1, 2, 3]), { base: 400, min: 40, rush: 0.75, ease: 0.5, same: (a, b) => a.data.v === b.data.v });
		// The ease never lets a step drop under 1 / SPEEDUP of the last, whatever `ease` asks.
		expect(s.durations).toEqual([400, 300, 225, 168.75, 126.5625, 94.921875, 400, 400]);
	});

	it('plays a kind slowly the first times, speeds up as it repeats, and slows again for something new', () => {
		const run = [1, 2, 1, 2, 1, 2, 1, 2, 3].map((line) => ({ line, data: { v: line } }));
		const s = schedule(run, { base: 400, min: 50, kind: (step) => step.line, learn: 2, first: 1.5, fade: 0.8, fast: 0.2 });
		[600, 600, 400, 400, 320, 320, 256, 256, 600].forEach((d, i) => expect(s.durations[i]).toBeCloseTo(d, 6));
	});

	it('never plays a step under SEEN, whatever its hints ask', () => {
		const s = schedule(steps(range(10)), { base: 10, min: 1 });
		expect(Math.min(...s.durations)).toBe(SEEN);
	});

	it('is empty for no steps', () => {
		expect(schedule([], {}).durations).toEqual([]);
		expect(schedule([], {}).total).toBe(0);
	});

	it('leaves a run that fits the budget at its own pace: no ramp, no cut', () => {
		const run = steps(range(20));
		const s = schedule(run, { base: 400 });
		expect(s.durations.every((d) => d === 400)).toBe(true);
	});

	it('fits a long run into its budget by construction, every step still visible and holds untouched', () => {
		const run = steps(range(500), [250]);
		const s = schedule(run, { base: 400, budget: 40_000, hold: (step) => (step.data.key ? 2000 : undefined) });
		expect(s.total).toBeLessThanOrEqual(40_000 + 1);
		expect(s.total).toBeGreaterThan(39_000);
		expect(s.durations[250]).toBe(2000);
		expect(Math.min(...s.durations)).toBeGreaterThanOrEqual(SEEN - 1e-9);
		gradual(s.durations, (i) => i === 250);
	});

	it('ramps a long stretch: slow in, fast middle, slow out, and a held step splits it', () => {
		const run = steps(range(400), [200]);
		const s = schedule(run, { base: 400, budget: 30_000, hold: (step) => (step.data.key ? 1000 : undefined) });
		const d = s.durations;
		for (const [a, b] of [
			[0, 199],
			[201, 399]
		]) {
			expect(d[a]).toBe(400);
			expect(d[b]).toBe(400);
			const middle = d[Math.floor((a + b) / 2)];
			expect(middle).toBeLessThan(100);
			// Down smoothly, then up smoothly.
			for (let i = a; i < a + 5; i++) expect(d[i + 1]).toBeLessThan(d[i]);
			for (let i = b; i > b - 5; i--) expect(d[i - 1]).toBeLessThan(d[i]);
		}
		gradual(d, (i) => i === 200);
	});

	it('keeps a kind playing for the first time slow inside a ramp, and eases back to fast after it', () => {
		const run: S[] = range(300).map((i) => ({ line: i === 150 ? 2 : 1, data: { v: i } }));
		const d = schedule(run, { base: 400, budget: 20_000, kind: (s) => s.line }).durations;
		expect(d[149]).toBeLessThan(100);
		expect(d[150]).toBeGreaterThan(400);
		expect(d[151]).toBeGreaterThanOrEqual(d[150] / SPEEDUP - 1e-6);
		gradual(d);
	});

	it('plays the shown rounds at their own pace and skims the rest in a ramp', () => {
		const run = loop(40, 10);
		const s = schedule(run, { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0, 20] });
		expect(s.shown).toEqual([0, 20]);
		for (const i of [...range(10), ...range(10).map((k) => 200 + k)]) expect(s.durations[i]).toBe(400);
		expect(s.durations[100]).toBeLessThan(400 / 3);
		expect(s.total).toBeLessThanOrEqual(30_000 + 1);
	});

	it('merges whole skimmed rounds into beats from the middle, never the last, when even SEEN does not fit', () => {
		const run = loop(200, 10);
		const s = schedule(run, { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0] });
		expect(s.total).toBeLessThanOrEqual(30_000 + 1);
		expect(Math.min(...s.durations.filter((_, i) => !s.merged[i]))).toBeGreaterThanOrEqual(SEEN - 1e-9);
		// A merged round plays as one beat on its last step: every other step of it takes no time.
		for (const r of s.rounds) {
			const merged = s.merged.slice(r.from, r.to - 1);
			expect(merged.every((m) => m === merged[0])).toBe(true);
			expect(s.merged[r.to - 1]).toBe(false);
			if (merged[0]) {
				expect(s.durations[r.to - 1]).toBeGreaterThanOrEqual(BEAT - 1e-9);
				for (let i = r.from; i < r.to; i++) expect(s.beat[i]).toBe(r.from);
			}
		}
		expect(s.merged[100 * 10]).toBe(true);
		expect(s.merged[1990]).toBe(false);
		expect(s.merged[10]).toBe(false);
		gradual(s.durations, (i) => s.merged[i]);
		// The player plays the beat, not the merged step: its start is the beat's.
		const first = s.merged.indexOf(true);
		expect(s.durations[first]).toBe(0);
		expect(indexAt(s, s.starts[first])).not.toBe(first);
		expect(paceProblems(s).filter((p) => p.level === 'fail')).toEqual([]);
	});

	it('never skips a step: every step plays on its own or lands in a beat that plays', () => {
		const s = schedule(loop(400, 10), { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0] });
		expect(s.merged.some(Boolean)).toBe(true);
		s.durations.forEach((d, i) => {
			if (s.merged[i]) {
				let end = i;
				while (s.merged[end]) end++;
				expect(s.beat[end]).toBeLessThanOrEqual(i);
				expect(s.durations[end]).toBeGreaterThanOrEqual(BEAT - 1e-9);
			} else expect(d).toBeGreaterThanOrEqual(SEEN - 1e-9);
		});
	});

	it('merges the groups a day marks instead of whole rounds, never across a round', () => {
		// Each round of 10 has two halves a day groups (steps 0 to 4, 5 to 9); halves alone fit the budget.
		const run = loop(60, 10);
		const s = schedule(run, { base: 400, budget: 25_000, round: (st) => st.data.round, group: (st) => Math.floor(st.data.v / 5), show: () => [0] });
		expect(s.merged.some(Boolean)).toBe(true);
		expect(s.fit.most).toBe(1);
		s.beat.forEach((b, i) => {
			expect(i - b).toBeLessThan(5);
			expect(run[b].data.round).toBe(run[i].data.round);
		});
	});

	it('joins neighbouring rounds into one beat when one beat a round does not fit, up to JOIN rounds', () => {
		// Each round's line has a long least time, so a beat costs as much as a round played.
		const run = loop(200, 3);
		const s = schedule(run, { base: 400, round: (st) => st.data.round, move: () => ({ first: 600, least: 400 }), show: () => [0] });
		expect(s.fit.most).toBeGreaterThan(1);
		expect(s.fit.most).toBeLessThanOrEqual(JOIN);
		s.beat.forEach((b, i) => expect(run[i].data.round! - run[b].data.round!).toBeLessThan(JOIN));
		expect(paceProblems(s).some((p) => p.level === 'note' && p.message.startsWith('joins up to'))).toBe(true);
	});

	it("lets a move play a short version inside a merged beat, at its `beat`, while on its own it keeps its least", () => {
		const run = loop(200, 3);
		const hints = { base: 400, round: (st: S) => st.data.round, show: () => [0] };
		const long = schedule(run, { ...hints, move: () => ({ first: 600, least: 400 }) });
		const short = schedule(run, { ...hints, move: () => ({ first: 600, least: 400, beat: 150 }) });
		expect(short.total).toBeLessThan(long.total);
		const beats = short.durations.filter((d, i) => d > 0 && short.beat[i] < i);
		expect(beats.length).toBeGreaterThan(0);
		expect(Math.min(...beats)).toBeGreaterThanOrEqual(150 - 1e-6);
		expect(Math.min(...beats)).toBeLessThan(400);
		// A step that plays on its own never goes under its least.
		short.durations.forEach((d, i) => {
			if (!short.merged[i] && short.beat[i] === i) expect(d).toBeGreaterThanOrEqual(400 - 1e-6);
		});
	});

	it('flags a merged step whose beat is missing or too short', () => {
		const s = schedule(loop(200, 10), { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0] });
		const end = s.merged.indexOf(true) + 9;
		const broken = { ...s, durations: s.durations.map((d, i) => (i === end ? 10 : d)) };
		expect(paceProblems(broken).some((p) => p.level === 'fail' && p.message.includes('into no beat'))).toBe(true);
	});

	it('skims a shown round too long for the budget, and never merges it', () => {
		// Round 0 is 300 steps long: shown in full, it alone would pass the budget.
		const run: S[] = [...range(300).map((v) => ({ line: 1, data: { v, round: 0 } })), ...loop(20, 10).map((s) => ({ ...s, data: { ...s.data, round: s.data.round! + 1 } }))];
		const s = schedule(run, { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0] });
		expect(s.shown).toEqual([]);
		expect(s.merged.slice(0, 300).some(Boolean)).toBe(false);
		expect(s.total).toBeLessThanOrEqual(30_000 + 1);
	});

	it('never merges a step that opens a chapter, and no round runs across one', () => {
		// One round key over the whole run: a chapter opens at step 1000, inside it.
		const run: S[] = range(2000).map((i) => ({ line: (i % 10) + 1, data: { v: i, round: Math.floor(i / 10) } }));
		const opens = (_: S, i: number) => i === 1000 || i === 1005;
		const s = schedule(run, { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0], opens });
		expect(s.merged[1000]).toBe(false);
		expect(s.merged[1005]).toBe(false);
		expect(s.beat[1000]).toBe(1000);
		for (const r of s.rounds) expect(r.from <= 1000 && r.to > 1000).toBe(false);
		// The round the chapter opened in is split: its steps after the chapter's first are a round of their own.
		expect(s.rounds.some((r) => r.from === 1001 && r.to === 1005)).toBe(true);
	});

	it('keeps the last round of each part step by step, its closing beat', () => {
		const run: S[] = loop(200, 10);
		const part = (_: S, i: number) => (i < 1000 ? 1 : 2);
		const s = schedule(run, { base: 400, budget: 30_000, round: (st) => st.data.round, show: () => [0], part });
		expect(s.closing).toEqual(expect.arrayContaining([99, 199]));
		expect(s.merged.slice(990, 1000).some(Boolean)).toBe(false);
		expect(s.merged.slice(1990, 2000).some(Boolean)).toBe(false);
		expect(s.merged[98 * 10]).toBe(true);
	});

	it('merges rounds picked to show before it lets a run pass LIMIT, and says so', () => {
		// Every round is picked; holds leave the rest of the run no room under 60 s.
		const run: S[] = loop(120, 10);
		// Held steps never merge (each is the day's own moment), so they only leave the rest less room.
		const hold = (st: S) => (st.data.v % 120 === 0 ? 900 : undefined);
		const all = range(120);
		const picked = schedule(run, { base: 400, round: (st) => st.data.round, show: () => all, hold });
		expect(picked.total).toBeLessThanOrEqual(LIMIT + 1);
		expect(picked.fit.picked).toBeGreaterThan(0);
		for (const r of picked.closing) expect(picked.merged.slice(picked.rounds[r].from, picked.rounds[r].to).some(Boolean)).toBe(false);
		expect(paceProblems(picked).some((p) => p.level === 'note' && p.message.includes('picked to show'))).toBe(true);
	});

	it('says why a run that cannot fit runs long: where its time goes', () => {
		const held = schedule(steps(range(40), range(40)), { hold: () => 2000 });
		expect(held.total).toBeGreaterThan(LIMIT);
		expect(held.fit.held).toBe(80_000);
		const [problem] = paceProblems(held);
		expect(problem.level).toBe('fail');
		expect(problem.message).toContain('held steps take 80.0 s');
	});

	it('says what breaks the pace rules, and passes a run the kit paced', () => {
		const ok = schedule(loop(200, 10), { base: 400, round: (st) => st.data.round });
		expect(paceProblems(ok).filter((p) => p.level === 'fail')).toEqual([]);
		const long = schedule(steps(range(2000)), { base: 400 });
		expect(long.total).toBeGreaterThan(LIMIT);
		expect(paceProblems(long).map((p) => p.message)).toEqual([expect.stringContaining('past 60.0 s')]);
		const merged = schedule(loop(200, 10), { base: 400, budget: 30_000, round: (st) => st.data.round });
		const lost = { ...merged, durations: merged.durations.map((d, i) => (merged.merged[i - 1] && !merged.merged[i] ? 0 : d)) };
		expect(paceProblems(lost).some((p) => p.message.includes('into no beat'))).toBe(true);
		const jump = { ...ok, durations: ok.durations.map((d, i) => (i === 5 ? d / 4 : d)) };
		expect(paceProblems(jump).some((p) => p.message.includes('jumps'))).toBe(true);
		expect(paceProblems(schedule(steps(range(3)), {}))).toEqual([{ level: 'note', message: expect.stringContaining('under 30.0 s') }]);
	});
});

describe('pickRounds', () => {
	const round = (key: number, size: number, kinds: (string | number)[], repeat = 'r'): Round => ({
		key,
		repeat,
		from: key * 100,
		to: key * 100 + size,
		kinds: new Map(kinds.map((k) => [k, 1]))
	});

	it('shows every round of a short repeat', () => {
		expect(pickRounds([round(0, 5, [1]), round(1, 5, [1]), round(2, 5, [1])])).toEqual([0, 1, 2]);
	});

	it('shows the first, then the most telling from the middle and from near the end', () => {
		const rounds = range(12).map((k) => round(k, 5, [1, 2]));
		// Round 5 does something no other round does; round 10 does a lot.
		rounds[5] = round(5, 5, [1, 2, 'branch']);
		rounds[10] = round(10, 20, [1, 2]);
		expect(pickRounds(rounds)).toEqual([0, 5, 10]);
	});

	it('picks per repeat', () => {
		const a = range(6).map((k) => round(k, 5, [1]));
		const b = range(6).map((k) => round(k + 6, 5, [1], 's'));
		expect(pickRounds([...a, ...b]).length).toBe(6);
	});

});

describe('indexAt', () => {
	const s = schedule(steps([1, 2, 3]), { base: 100 });

	it('finds the step showing at a time', () => {
		expect(indexAt(s, 0)).toBe(0);
		expect(indexAt(s, 99)).toBe(0);
		expect(indexAt(s, 100)).toBe(1);
		expect(indexAt(s, 250)).toBe(2);
	});

	it('clamps outside the run', () => {
		expect(indexAt(s, -5)).toBe(0);
		expect(indexAt(s, 10_000)).toBe(2);
	});
});
