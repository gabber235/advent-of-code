import { describe, expect, it } from 'vitest';
import trace from './trace-example-1.json';
import mine from './trace-mine.json';
import type { StageStep } from '#lib/replay/stage/index.js';
import { pickLight, TONES, toneMap, toneOf } from './tone';

const example = '57\n57\n55\n57\n76\n78\n57\n45\n43\n78\n43\n76\n43\n78\n57\n45\n57\n76\n43\n43\n76'.split('\n');
const neighbours = (order: string[]) => order.slice(1).map((b, k) => [order[k], b]).filter(([a, b]) => a !== b);

describe('toneMap', () => {
	const tones = toneMap(example);

	it('gives every code one tone, equal codes alike however they are written', () => {
		expect(tones.size).toBe(6);
		expect(toneMap(['057', '57']).size).toBe(1);
	});

	it('gives neighbours different tones on the example, in every order a view shows', () => {
		const views = [
			example,
			['57', '55', '76', '78', '45', '43'], // map order: the floor's columns, the entries
			['57', '43', '76', '78', '45', '55'], // sortedByDescending
			['55', '45', '78', '76', '43', '57'], // sortedBy
			['76', '43', '57'], // v2's cars, part 1
			['78', '45', '55'] // v2's cars, part 2
		];
		for (const order of views) for (const [a, b] of neighbours(order)) expect(tones.get(a), `${a} beside ${b}`).not.toBe(tones.get(b));
	});

	it('keeps neighbours on the long train (version 3) apart at the moments it holds still longest', () => {
		const run = trace.runs.filter((r) => r.version === 3).flatMap((r) => r.steps as { data: unknown }[]);
		const orders = run.flatMap((s) => {
			const v = (s.data as Record<string, unknown>).targets;
			return Array.isArray(v) ? [v.filter((x) => typeof x === 'number' && x >= 0).map(String)] : [];
		});
		expect(orders.length).toBeGreaterThan(20);
		// Four tones cannot keep every pair the bubble sort passes apart on the example, so the train
		// only holds them apart where it can: its final order (it stands longest) always, and nearly nine in ten pairs over the whole run.
		const final = orders.at(-1)!;
		for (const [a, b] of neighbours(final)) expect(tones.get(a), `${a} beside ${b}`).not.toBe(tones.get(b));
		const pairs = orders.flatMap(neighbours);
		const same = pairs.filter(([a, b]) => tones.get(a) === tones.get(b)).length;
		expect(same / pairs.length).toBeLessThan(0.15);
	});

	it('uses exactly the four code tones ice, cool, mid and deep, never the warm light, a violet pick or a warning red', () => {
		expect([...TONES]).toEqual(['var(--cool-b)', 'var(--cool-a)', 'var(--cool-mid)', 'var(--cool-c)']);
		for (const tone of tones.values()) expect(TONES).toContain(tone);
		for (const other of ['var(--warm-a)', 'var(--warm-b)', 'var(--violet-a)', 'var(--violet-b)', 'var(--red-a)', 'var(--red-b)', 'var(--text)', 'var(--dim)'])
			expect(TONES).not.toContain(other);
	});

	it('repeats tones on a long input instead of running out, neighbours still apart', () => {
		const codes = Array.from({ length: 50 }, (_, k) => String(10 + ((k * 7) % 50)));
		const long = toneMap(codes);
		expect(long.size).toBe(50);
		for (const [a, b] of neighbours(codes)) expect(long.get(a)).not.toBe(long.get(b));
	});
});

describe('toneOf', () => {
	const stepsOf = (file: { runs: { version: number; part: number; steps: unknown[] }[] }, version: number) =>
		file.runs.find((r) => r.version === version && r.part === 1)!.steps as StageStep[];

	it('colours a code of the example from its trace, the same as a slip and as a crate', () => {
		const steps = stepsOf(trace, 2);
		expect(toneOf(steps, '57')).not.toBeNull();
		expect(toneOf(steps, 57)).toBe(toneOf(steps, '57'));
	});

	it('colours nothing on the developer input, which the trace never records', () => {
		for (const version of [1, 2, 3]) {
			const steps = stepsOf(mine, version);
			expect(toneOf(steps, 57)).toBeNull();
			expect(toneOf(steps, '1')).toBeNull();
		}
	});
});

describe('pickLight', () => {
	it('is warm in part 1 and violet in part 2', () => {
		expect(pickLight(1)).toBe('var(--warm-a)');
		expect(pickLight(2)).toBe('var(--violet-a)');
	});
});
