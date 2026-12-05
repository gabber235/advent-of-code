import { describe, expect, it } from 'vitest';
import { runOut, summaryLines, targets, withInput } from './batch.ts';
import type { Judged } from './judge.ts';
import { dayOf } from './pace.ts';

const judged = (extra: Partial<Judged> = {}): Judged => ({
	pass: '1440x900',
	mode: 'real',
	pictures: 10,
	probes: 60,
	findings: [],
	stats: [],
	motionEndsAt: 4200,
	animationsEndAt: null,
	stillMovingAt: null,
	runningAnimations: null,
	seek: null,
	...extra
});

describe('batch', () => {
	it('sets or replaces the input of a page', () => {
		expect(withInput('/2026/3', 'mine')).toBe('/2026/3?input=mine');
		expect(withInput('/2026/3?step=0&input=example-1', 'example-2')).toBe('/2026/3?step=0&input=example-2');
		expect(withInput('/kit?frames', 'mine')).toBe('/kit?frames&input=mine');
	});

	it('runs every path once per input, in order', () => {
		expect(targets(['/2026/1', '/2026/2'], null)).toEqual(['/2026/1', '/2026/2']);
		expect(targets(['/2026/1', '/2026/1?step=0'], ['example-1', 'mine'])).toEqual(['/2026/1?input=example-1', '/2026/1?input=mine', '/2026/1?step=0&input=example-1', '/2026/1?step=0&input=mine']);
	});

	it('runs each of those once per version', () => {
		expect(targets(['/2026/1'], ['mine'], [1, 2])).toEqual(['/2026/1?input=mine&version=1', '/2026/1?input=mine&version=2']);
		expect(targets(['/2026/1?version=1'], null, [2])).toEqual(['/2026/1?version=2']);
	});

	it('gives each run of several its own folder', () => {
		const options = { out: '/tmp/extras-frames/2026-1-real', mode: 'real' as const };
		expect(runOut(options, '/2026/1', 1)).toBe('/tmp/extras-frames/2026-1-real');
		expect(runOut(options, '/2026/1?input=mine', 2)).toBe('/tmp/extras-frames/2026-1-real/2026-1-input-mine-real');
	});

	it('sums up how each run went', () => {
		const lines = summaryLines('real', [
			{ target: '/2026/1?input=example-1', out: '/o/a', ms: 65_000, judged: [judged({ findings: [{ rule: 'jump', severity: 'error', element: 'rect', times: [1], detail: 'x' }] })], error: null },
			{ target: '/2026/1?input=mine', out: '/o/b', ms: 2000, judged: [], error: 'the page answered 404\nmore' }
		]);
		expect(lines[0]).toBe('extras frames real: 2 runs, 1 done, 1 failed, 1 min 7 s');
		expect(lines).toContain('        1440x900: 1 error, last change 4200 ms');
		expect(lines).toContain('FAILED  /2026/1?input=mine  (2 s)');
		expect(lines).toContain('        the page answered 404');
		expect(lines).toContain('        /o/a/report.txt');
		expect(lines).not.toContain('        /o/b/report.txt');
	});

	it('finds the day of a page', () => {
		expect(dayOf('/2026/03?input=mine')).toBe('2026/3');
		expect(dayOf('2026/12')).toBe('2026/12');
		expect(dayOf('/kit')).toBeNull();
	});
});
