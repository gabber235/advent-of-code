import { describe, expect, it } from 'vitest';
import { analyse, findingLine, grouped, hiddenBecause, motionEnds, stillMoving, timeList, type Look, type Sample } from './report.ts';

const look = (x: number, y: number, width = 100, height = 50, extra: Partial<Look> = {}): Look => ({
	box: { x, y, width, height },
	opacity: 1,
	visible: true,
	facingAway: null,
	...extra
});
const limits = { bounds: { x: 0, y: 0, width: 1000, height: 800 }, jump: 0.5, speed: 3 };
const strip = (...looks: (Look | null)[]): Sample[] => looks.map((l, i) => ({ t: i * 40, looks: { '.tag': l } }));

describe('hiddenBecause', () => {
	it('names why a frame shows nothing', () => {
		expect(hiddenBecause(null)).toBe('gone from the page');
		expect(hiddenBecause(look(0, 0, 0, 10))).toBe('zero size');
		expect(hiddenBecause(look(0, 0, 10, 10, { opacity: 0 }))).toBe('opacity 0');
		expect(hiddenBecause(look(0, 0, 10, 10, { visible: false }))).toBe('visibility hidden');
		expect(hiddenBecause(look(0, 0, 10, 10, { facingAway: true }))).toBe('backface turned away');
		expect(hiddenBecause(look(0, 0, 10, 10))).toBeNull();
	});
});

describe('analyse', () => {
	it('finds a blink: hidden mid run, then back', () => {
		const findings = analyse(strip(look(10, 10), look(10, 10, 0, 50), look(10, 10, 0, 50), look(10, 10)), limits);
		expect(findings).toEqual([{ kind: 'vanishes', element: '.tag', times: [40, 80], detail: 'zero size' }]);
	});

	it('does not call fading in or fading out a blink', () => {
		const findings = analyse(strip(look(10, 10, 100, 50, { opacity: 0 }), look(10, 10), look(10, 10, 100, 50, { opacity: 0 })), limits);
		expect(findings.filter((f) => f.kind === 'vanishes')).toEqual([]);
	});

	it('finds a backface turned away mid flip', () => {
		const findings = analyse(strip(look(10, 10), look(10, 10, 100, 50, { facingAway: true }), look(10, 10)), limits);
		expect(findings[0]).toMatchObject({ kind: 'vanishes', times: [40], detail: 'backface turned away' });
	});

	it('finds a size jump between neighbouring frames and merges consecutive ones', () => {
		const findings = analyse(strip(look(10, 10, 100), look(10, 10, 100), look(10, 10, 700), look(10, 10, 1000), look(10, 10, 1000)), { ...limits, bounds: { x: 0, y: 0, width: 2000, height: 800 }, speed: 100 });
		expect(findings).toEqual([{ kind: 'jumps', element: '.tag', times: [40, 80], detail: 'size changes by up to 60% of its largest between frames' }]);
	});

	it('lets a mark grow in over a few frames, and ignores tiny marks', () => {
		expect(analyse(strip(look(0, 0, 0, 50), look(0, 0, 30, 50), look(0, 0, 70, 50), look(0, 0, 100, 50)), limits)).toEqual([]);
		expect(analyse(strip(look(0, 0, 1, 1), look(0, 0, 4, 4), look(0, 0, 1, 1)), limits)).toEqual([]);
	});

	it('finds fast moves by the box centre', () => {
		const findings = analyse(strip(look(0, 0), look(20, 0), look(300, 0)), limits);
		expect(findings).toEqual([{ kind: 'fast', element: '.tag', times: [40, 80], detail: 'moves up to 7.0 px/ms' }]);
	});

	it('finds an element leaving its box after being inside', () => {
		const findings = analyse(strip(look(10, 10), look(950, 10), look(990, 10), look(10, 10)), { ...limits, speed: 100 });
		expect(findings).toEqual([{ kind: 'leaves', element: '.tag', times: [40, 80], detail: 'outside its box' }]);
	});

	it('lets an element enter from outside', () => {
		const findings = analyse(strip(look(-200, 10), look(-50, 10), look(10, 10)), { ...limits, speed: 100 });
		expect(findings).toEqual([]);
	});

	it('reports nothing for calm motion', () => {
		expect(analyse(strip(look(0, 0), look(40, 0), look(80, 0, 110)), limits)).toEqual([]);
	});
});

describe('the report text', () => {
	it('keeps one short line per finding', () => {
		expect(findingLine({ kind: 'vanishes', element: '.tag', times: [40, 80], detail: 'zero size' })).toBe('vanishes .tag: zero size, at 40, 80 ms');
		expect(timeList([0, 40, 80, 120, 160, 200])).toBe('0 to 200 ms (6 frames)');
	});
});

describe('grouped', () => {
	it('makes one line of the same finding on elements of one kind', () => {
		const f = (element: string, times: number[]) => ({ kind: 'leaves' as const, element, times, detail: 'outside its box' });
		expect(grouped([f('span.flake', [40]), f('span.flake#2', [80, 120]), f('span.tag', [40])])).toEqual([
			{ kind: 'leaves', element: 'span.flake (2 elements)', times: [40, 80, 120], detail: 'outside its box' },
			f('span.tag', [40])
		]);
		expect(grouped([f('span.tag', [40]), f('span.tag', [200])])).toEqual([f('span.tag', [40, 200])]);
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
