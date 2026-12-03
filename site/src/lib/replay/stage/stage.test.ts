import { describe, expect, it } from 'vitest';
import { advance, EMPTY, enter, leave, move, phase, phaseStarts, stageAt, staging, watchOf, type StageStep } from './stage';
import { slotRects, NARROW } from './layout';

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

	it('watches the phase variables, resetting them when the part changes', () => {
		expect(watchOf(script, stageAt(script, steps, 2))).toEqual([
			{ name: 'x', value: 2 },
			{ name: 'sum', value: 1 }
		]);
		expect(stageAt(script, steps, 4).vars).toEqual({ list: { a: 2, b: 1 } });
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

	it('runs the cues of a phase that no step opened, so the stage stays whole', () => {
		const skipping: StageStep[] = [steps[0], steps[4]];
		expect(stageAt(script, skipping, 1).actors.map((a) => a.id)).toEqual(['piles']);
		expect(phaseStarts(script, skipping)).toEqual([0, 1, 1]);
	});

	it('finds where each phase starts, null when a run never reaches it', () => {
		expect(phaseStarts(script, steps)).toEqual([0, 1, 4]);
		expect(phaseStarts(script, steps.slice(0, 4))).toEqual([0, 1, null]);
	});

	it('refuses a script that moves an actor that is not on stage', () => {
		const broken = staging({ phases: [phase('x', { part: 1, lines: [2] }, [move('ghost', 'main')])] });
		expect(() => stageAt(broken, steps, 0)).toThrow(/ghost is not on stage/);
	});
});

describe('slots', () => {
	it('gives the main slot everything when it is alone', () => {
		const r = slotRects(['main'], 800, 400);
		expect(r.main).toEqual({ x: 14, y: 14, w: 772, h: 372 });
		expect(r.source.h).toBe(0);
		expect(r.side.w).toBe(0);
	});

	it('puts the source on top and the side at the right on a wide stage', () => {
		const r = slotRects(['source', 'main', 'side'], 800, 400);
		expect(r.source.y).toBe(14);
		expect(r.main.y).toBe(r.source.y + r.source.h + 14);
		expect(r.side.x + r.side.w).toBe(786);
		expect(r.main.x + r.main.w + 14).toBe(r.side.x);
	});

	it('puts the side under the main slot on a narrow stage', () => {
		const r = slotRects(['main', 'side'], NARROW - 1, 700);
		expect(r.side.w).toBe(r.main.w);
		expect(r.main.y + r.main.h + 14).toBe(r.side.y);
	});
});
