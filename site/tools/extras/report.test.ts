import { describe, expect, it } from 'vitest';
import { findingLine, findingLines, grouped, motionEnds, sorted, stillMoving, timeList, type Finding } from './report.ts';

const f = (element: string, times: number[], extra: Partial<Finding> = {}): Finding => ({ rule: 'escape', severity: 'warn', element, times, detail: '3 px outside its box', ...extra });

describe('the report text', () => {
	it('keeps one short line per finding, with its severity, rule and phase', () => {
		expect(findingLine(f('.tag', [40, 80], { phase: 'rest' }))).toBe('warn  escape    .tag: 3 px outside its box, at 40, 80 ms, at rest');
		expect(timeList([0, 40, 80, 120, 160, 200])).toBe('0 to 200 ms (6 frames)');
	});

	it('caps the lines and counts what it hid by severity', () => {
		const many = Array.from({ length: 5 }, (_, i) => f(`.a${i}`, [i]));
		const lines = findingLines([...many, f('.b', [1], { severity: 'error', rule: 'jump' })], 3);
		expect(lines).toHaveLength(4);
		expect(lines[0]).toMatch(/^error jump/);
		expect(lines[3]).toBe('… 3 more (3 warn) in report.json');
	});
});

describe('grouped and sorted', () => {
	it('makes one line of the same finding on elements of one kind, and counts them', () => {
		expect(grouped([f('span.flake', [40]), f('span.flake#2', [80, 120]), f('span.tag', [40])])).toEqual([
			{ ...f('span.flake (2 elements)', [40, 80, 120]), phase: undefined, count: 2 },
			f('span.tag', [40])
		]);
	});

	it('puts errors first, then the most frequent', () => {
		const order = sorted([f('.a', [1]), f('.b', [1, 2], { severity: 'hint' }), f('.c', [1], { severity: 'error' }), f('.d', [1, 2, 3])]);
		expect(order.map((x) => x.element)).toEqual(['.c', '.d', '.a', '.b']);
	});
});

describe('reduced motion', () => {
	it('lists frames that still change after the grace time', () => {
		const frames = [
			{ t: 0, digest: 'a' },
			{ t: 100, digest: 'b' },
			{ t: 200, digest: 'b' },
			{ t: 300, digest: 'c' }
		];
		expect(stillMoving(frames)).toEqual([300]);
		expect(stillMoving(frames.slice(0, 3))).toEqual([]);
	});

	it('says when the motion ended', () => {
		expect(motionEnds([-30, 12, 330])).toBe(330);
		expect(motionEnds([-30])).toBeNull();
	});
});
