import { describe, expect, it } from 'vitest';
import { advance, BEAT, EMPTY, enter, forVersion, leave, move, phase, phaseStarts, stageAt, staging, watchOf, wave, type StageStep } from './stage';
import { band, DEFAULT_SLOTS, fill, slot, slotRects, NARROW } from './layout';

const script = staging({
	phases: [
		phase('parse', { part: 1, lines: [2] }, [enter('input', 'text', 'source', { bind: null }), enter('list', 'chips', 'main', { from: 'input' })]),
		phase('loop', { part: 1, lines: [5, 6] }, [leave('input'), move('list', 'side'), enter('ring', 'ring', 'main', { bind: 'x' })], { watch: ['x', 'sum'] }),
		phase('regroup', { part: 2, lines: [9] }, [enter('piles', 'piles', 'main', { bind: 'list', from: 'list' }), leave('list'), leave('ring')], { watch: ['list'] })
	]
});

const steps: StageStep[] = [
	{ part: 1, line: 2, data: { list: [1, 2, 3] } },
	{ part: 1, line: 5, data: { x: 1, sum: 0 } },
	{ part: 1, line: 5, data: { x: 2, sum: 1 } },
	{ part: 1, line: 6, data: { x: 3, sum: 3 } },
	{ part: 2, line: 9, data: { list: { a: 2, b: 1 } } },
	{ part: 2, line: 12, data: { list: { a: 1, b: 1 } } }
];

const ids = (i: number) => stageAt(script, steps, i).actors.map((a) => `${a.id}@${a.slot}`);

describe('stage', () => {
	it('starts empty', () => {
		expect(stageAt(script, steps, -1)).toEqual(EMPTY);
	});

	it('enters actors when their phase begins, in order', () => {
		expect(ids(0)).toEqual(['input@source', 'list@main']);
		expect(stageAt(script, steps, 0).phase).toBe(0);
	});

	it('gives a born actor its origin, as that one stood', () => {
		const list = stageAt(script, steps, 0).actors.find((a) => a.id === 'list')!;
		expect(list.from).toEqual({ id: 'input', kind: 'text', slot: 'source', value: undefined });
		expect(list.value).toEqual([1, 2, 3]);
		expect(list.since).toBe(0);
	});

	it('leaves and moves on the next phase, keeping actors that stay', () => {
		expect(ids(1)).toEqual(['list@side', 'ring@main']);
		expect(stageAt(script, steps, 1).left.map((a) => a.id)).toEqual(['input']);
		// The left list holds only what left on this very step.
		expect(stageAt(script, steps, 2).left).toEqual([]);
	});

	it('keeps an actor on stage across steps of a phase, its value following its variable', () => {
		expect(ids(3)).toEqual(['list@side', 'ring@main']);
		expect(stageAt(script, steps, 3).actors.find((a) => a.id === 'ring')!.value).toBe(3);
		// A step that does not trace an actor's variable keeps its last value.
		expect(stageAt(script, steps, 3).actors.find((a) => a.id === 'list')!.value).toEqual([1, 2, 3]);
	});

	it('lets an actor be born from one that leaves on the same step, and the leaver keeps its last value', () => {
		const at = stageAt(script, steps, 4);
		expect(at.actors.map((a) => a.id)).toEqual(['piles']);
		expect(at.left.map((a) => a.id)).toEqual(['list', 'ring']);
		expect(at.left.find((a) => a.id === 'list')!.value).toEqual([1, 2, 3]);
		const piles = at.actors[0];
		expect(piles.from).toEqual({ id: 'list', kind: 'chips', slot: 'side', value: [1, 2, 3] });
		expect(piles.value).toEqual({ a: 2, b: 1 });
	});

	it('stays in a phase on lines it does not name', () => {
		expect(stageAt(script, steps, 5).phase).toBe(2);
		expect(stageAt(script, steps, 5).actors[0].value).toEqual({ a: 1, b: 1 });
	});

	it('watches the phase variables, each holding its value until the trace gives a new one', () => {
		expect(watchOf(script, stageAt(script, steps, 2))).toEqual([
			{ name: 'x', value: 2 },
			{ name: 'sum', value: 1 }
		]);
		expect(stageAt(script, steps, 4).vars).toEqual({ x: 3, sum: 3, list: { a: 2, b: 1 } });
	});

	it('watches only what the current part traced, as each part is a new call', () => {
		const two = staging({ phases: [phase('one', { part: 1, lines: [1] }, [], { watch: ['a', 'b'] }), phase('two', { part: 2, lines: [1] }, [], { watch: ['a', 'b'] })] });
		const run: StageStep[] = [
			{ part: 1, line: 1, data: { a: 1, b: 2 } },
			{ part: 2, line: 1, data: { a: 5 } }
		];
		expect(watchOf(two, stageAt(two, run, 1))).toEqual([
			{ name: 'a', value: 5 },
			{ name: 'b', value: undefined }
		]);
		expect(stageAt(two, run, 1).vars).toEqual({ a: 5, b: 2 });
	});

	it('shows a watched value when its step lands it, and unset on a step that holds no one value', () => {
		const lands = staging({
			phases: [phase('one', { part: 1, lines: [1, 2] }, [], { watch: [{ name: 'n', lands: (s) => (s.line === 1 ? 0.75 : 0) }, { name: 'v', unset: (s) => s.line === 2 }] })]
		});
		const run: StageStep[] = [
			{ part: 1, line: 1, data: { n: 1, v: 9 } },
			{ part: 1, line: 1, data: { n: 2, v: 8 } },
			{ part: 1, line: 2, data: { n: 3 } }
		];
		const at = (i: number, t: number) => watchOf(lands, stageAt(lands, run, i), { steps: run, before: stageAt(lands, run, i - 1), t });
		expect(at(1, 0.5)).toEqual([
			{ name: 'n', value: 1 },
			{ name: 'v', value: 8 }
		]);
		expect(at(1, 0.75)[0]).toEqual({ name: 'n', value: 2 });
		expect(at(2, 0)).toEqual([
			{ name: 'n', value: 3 },
			{ name: 'v', value: undefined }
		]);
	});

	it('leaves a watched variable out on the steps where it is out of scope', () => {
		const scoped = staging({
			phases: [phase('one', { part: 1, lines: [1, 2] }, [], { watch: ['n', { name: 'v', shows: (s) => s.line === 2 }] })]
		});
		const run: StageStep[] = [
			{ part: 1, line: 1, data: { n: 1, v: 9 } },
			{ part: 1, line: 2, data: { n: 2 } }
		];
		const at = (i: number) => watchOf(scoped, stageAt(scoped, run, i), { steps: run, before: stageAt(scoped, run, i - 1), t: 1 });
		expect(at(0)).toEqual([{ name: 'n', value: 1 }]);
		expect(at(1)).toEqual([
			{ name: 'n', value: 2 },
			{ name: 'v', value: 9 }
		]);
	});

	it('lands each step of a merged beat at its own sub beat', () => {
		const script = staging({
			phases: [phase('one', { part: 1, lines: [1, 2] }, [], { watch: ['v', { name: 'n', lands: () => 0.5 }] })]
		});
		const run: StageStep[] = [
			{ part: 1, line: 1, data: { v: 0, n: 0 } },
			{ part: 1, line: 2, data: { v: 10, n: 1 } },
			{ part: 1, line: 2, data: { v: 20, n: 2 } },
			{ part: 1, line: 2, data: { v: 30, n: 3 } },
			{ part: 1, line: 2, data: { v: 40, n: 4 } }
		];
		// Steps 1 to 4 play as one beat from the stage after step 0: four sub beats of a quarter each.
		const beat = { first: 1, at: (i: number) => stageAt(script, run, i) };
		const at = (t: number) => Object.fromEntries(watchOf(script, stageAt(script, run, 4), { steps: run, before: stageAt(script, run, 0), t, beat }).map((e) => [e.name, e.value]));
		expect(at(0)).toEqual({ v: 10, n: 0 });
		expect(at(0.1)).toEqual({ v: 10, n: 0 });
		expect(at(0.15)).toEqual({ v: 10, n: 1 });
		expect(at(0.3)).toEqual({ v: 20, n: 1 });
		expect(at(0.4)).toEqual({ v: 20, n: 2 });
		expect(at(0.8)).toEqual({ v: 40, n: 3 });
		expect(at(0.9)).toEqual({ v: 40, n: 4 });
		expect(at(1)).toEqual({ v: 40, n: 4 });
	});

	it('seeks to the same stage however it got there', () => {
		let state = EMPTY;
		steps.forEach((step, i) => {
			state = advance(script, state, step, i);
			expect(state).toEqual(stageAt(script, steps, i));
		});
	});

	it('never changes the state it was given', () => {
		const before = stageAt(script, steps, 3);
		const copy = structuredClone(before);
		advance(script, before, steps[4], 4);
		expect(before).toEqual(copy);
	});

	it('runs the cues of a phase that no step opened, so the stage stays whole, but never opens it', () => {
		const skipping: StageStep[] = [steps[0], steps[4]];
		const at = stageAt(script, skipping, 1);
		expect(at.actors.map((a) => a.id)).toEqual(['piles']);
		// The ring came and went within the step: never seen, it plays no exit.
		expect(at.left.map((a) => a.id)).toEqual(['input', 'list']);
		expect(phaseStarts(script, skipping)).toEqual([0, null, 1]);
	});

	it('drops the origin of an actor born from one that was never seen', () => {
		const only2 = stageAt(script, [steps[4]], 0);
		expect(only2.actors.map((a) => a.id)).toEqual(['piles']);
		expect(only2.left).toEqual([]);
		expect(only2.actors[0].from).toBeUndefined();
	});

	it('finds where each phase starts, null when a run never reaches it', () => {
		expect(phaseStarts(script, steps)).toEqual([0, 1, 4]);
		expect(phaseStarts(script, steps.slice(0, 4))).toEqual([0, 1, null]);
	});

	it('keeps a step in the phase showing when that phase covers its line, so one line can open two phases', () => {
		// Line 3 is a `findAll` and the `sumOf` after it: it opens `find`, stays there, and opens `sum` only after `loop`.
		const shared = staging({
			phases: [phase('find', { part: 1, lines: [3] }), phase('loop', { part: 1, lines: [7] }), phase('sum', { part: 1, lines: [3] })]
		});
		const run: StageStep[] = [3, 3, 3, 7, 7, 3].map((line) => ({ part: 1, line, data: {} }));
		expect(run.map((_, i) => stageAt(shared, run, i).phase)).toEqual([0, 0, 0, 1, 1, 2]);
		expect(phaseStarts(shared, run)).toEqual([0, 3, 5]);
	});

	it('refuses a script that moves an actor that is not on stage', () => {
		const broken = staging({ phases: [phase('x', { part: 1, lines: [2] }, [move('ghost', 'main')])] });
		expect(() => stageAt(broken, steps, 0)).toThrow(/ghost is not on stage/);
	});
});

describe('sequencing', () => {
	it('lets leavers go first, then moves, then entrances', () => {
		const { beats, glide } = stageAt(script, steps, 1);
		expect(beats.input).toEqual({ start: 0, end: BEAT.leave });
		expect(beats.list).toEqual({ start: BEAT.leave, end: BEAT.leave + BEAT.move });
		expect(beats.ring).toEqual({ start: BEAT.leave + BEAT.move, end: 1 });
		expect(glide).toEqual({ start: BEAT.leave, end: BEAT.leave + BEAT.move });
	});

	it('enters a born actor after its parent, and a parent that leaves goes as its child is born', () => {
		expect(stageAt(script, steps, 0).beats).toEqual({ input: { start: 0, end: 0.5 }, list: { start: 0.5, end: 1 } });
		const regroup = stageAt(script, steps, 4).beats;
		expect(regroup.ring).toEqual({ start: 0, end: BEAT.leave });
		expect(regroup.piles).toEqual({ start: BEAT.leave, end: 1 });
		expect(regroup.list).toEqual(regroup.piles);
	});

	it('lets the actors that stay make room before an actor enters a slot that was empty', () => {
		const growing = staging({
			phases: [phase('a', { part: 1, lines: [1] }, [enter('ring', 'ring', 'main')]), phase('b', { part: 1, lines: [2] }, [enter('result', 'result', 'source')])]
		});
		const at = stageAt(growing, [{ part: 1, line: 1, data: {} }, { part: 1, line: 2, data: {} }], 1);
		expect(at.beats).toEqual({ result: { start: BEAT.move, end: 1 } });
	});

	it('has no beats on a step that changes no phase', () => {
		expect(stageAt(script, steps, 2).beats).toEqual({});
		expect(stageAt(script, steps, 2).glide).toEqual({ start: 0, end: 0 });
	});

	it('spreads a wave of items over a beat', () => {
		expect(wave(0, 0, 5)).toBe(0);
		expect(wave(1, 4, 5)).toBe(1);
		expect(wave(0.2, 0, 5)).toBeGreaterThan(wave(0.2, 1, 5));
		expect(wave(0.5, 0, 1, { flight: 0.5 })).toBe(1);
	});

	it('lands every item of a wave at the end of the beat, however many, never a rounding error short', () => {
		// (1 - 0.55) / 0.45 is 0.9999999999999999 in floating point: the last of many items stayed in flight.
		for (const n of [1, 2, 5, 25, 49, 100])
			for (const opts of [{}, { flight: 0.45, gap: 0.12 }, { flight: 0.3, gap: 0.05 }]) for (let i = 0; i < n; i++) expect(wave(1, i, n, opts), `${i} of ${n}`).toBe(1);
	});
});

describe('staging', () => {
	it('refuses a cue to a slot the script does not declare', () => {
		expect(() => staging({ phases: [phase('x', { part: 1, lines: [1] }, [enter('a', 'a', 'stage-left')])] })).toThrow(/stage-left, which is not a slot/);
	});

	it('takes a script that declares its own slots', () => {
		const own = staging({ slots: [slot('log', band('left', 0.25, 100, 200)), fill('desk')], phases: [phase('x', { part: 1, lines: [1] }, [enter('a', 'a', 'log'), enter('b', 'b', 'desk')])] });
		const r = slotRects(own.slots, ['log', 'desk'], 800, 400);
		expect(r.log).toEqual({ x: 14, y: 14, w: 193, h: 372 });
		expect(r.desk.x).toBe(14 + 193 + 14);
		expect(r.desk.x + r.desk.w).toBe(786);
	});

	it('needs exactly one slot that fills the rest', () => {
		expect(() => staging({ slots: [slot('a', band('top', 0.5, 0, 100))], phases: [] })).toThrow(/exactly one slot/);
	});
});

describe('slots', () => {
	it('gives the main slot everything when it is alone', () => {
		const r = slotRects(DEFAULT_SLOTS, ['main'], 800, 400);
		expect(r.main).toEqual({ x: 14, y: 14, w: 772, h: 372 });
		expect(r.source.h).toBe(0);
		expect(r.side.w).toBe(0);
	});

	it('puts the source on top and the side at the right on a wide stage', () => {
		const r = slotRects(DEFAULT_SLOTS, ['source', 'main', 'side'], 800, 400);
		expect(r.source.y).toBe(14);
		expect(r.main.y).toBe(r.source.y + r.source.h + 14);
		expect(r.side.x + r.side.w).toBe(786);
		expect(r.main.x + r.main.w + 14).toBe(r.side.x);
	});

	it('puts the side under the main slot on a narrow stage', () => {
		const r = slotRects(DEFAULT_SLOTS, ['main', 'side'], NARROW - 1, 700);
		expect(r.side.w).toBe(r.main.w);
		expect(r.main.y + r.main.h + 14).toBe(r.side.y);
	});

	it('keeps the kit CSS phone breakpoints on NARROW', () => {
		const files = import.meta.glob('./*.svelte', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
		const widths = Object.entries(files).flatMap(([file, src]) => [...src.matchAll(/@media \(max-width: (\d+)px\)/g)].map((m) => `${file} ${m[1]}`));
		expect(widths.length).toBeGreaterThan(0);
		for (const w of widths) expect(w.endsWith(` ${NARROW}`), w).toBe(true);
	});
});

describe('forVersion', () => {
	const one = staging({ phases: [phase('pipeline', { part: 1, lines: [6] })] });
	const two = staging({ phases: [phase('arrays', { part: 1, lines: [10] })] });

	it('gives a single script for every version', () => {
		expect(forVersion(one, 3)).toBe(one);
		expect(forVersion(one, null)).toBe(one);
	});

	it('picks the script of the version played, the newest below it, or the oldest', () => {
		const scripts = { 1: one, 3: two };
		expect(forVersion(scripts, 1)).toBe(one);
		expect(forVersion(scripts, 2)).toBe(one);
		expect(forVersion(scripts, 3)).toBe(two);
		expect(forVersion(scripts, 7)).toBe(two);
		expect(forVersion(scripts, null)).toBe(one);
	});
});
