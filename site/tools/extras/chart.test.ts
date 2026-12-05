import { describe, expect, it } from 'vitest';
import { chartElements, motionChart, pickDiffs, pickSheets, PER_SHEET } from './chart.ts';
import { rankRows, rowsTable } from './kit.ts';
import type { Finding } from './report.ts';

const times = Array.from({ length: 61 }, (_, i) => i * 100);
const finding = (rule: Finding['rule'], element: string, at: number[], severity: Finding['severity'] = 'error'): Finding => ({ rule, severity, element, times: at, detail: 'x' });

describe('pickSheets', () => {
	it('puts frames around findings first, then the run, at most 12 a sheet', () => {
		const sheets = pickSheets(times, [finding('jump', '.a', [1210]), finding('sparse', 'pic', times)]);
		expect(sheets[0]).toEqual({ title: 'around findings', times: [1100, 1200, 1300] });
		expect(sheets.slice(1).map((s) => s.title)).toEqual(['run 1', 'run 2']);
		expect(sheets.every((s) => s.times.length <= PER_SHEET)).toBe(true);
		expect(sheets[1].times[0]).toBe(0);
		expect(sheets.at(-1)!.times.at(-1)).toBe(6000);
	});

	it('keeps a short run on one sheet without a findings sheet', () => {
		expect(pickSheets([0, 100, 200], [])).toEqual([{ title: 'run 1', times: [0, 100, 200] }]);
	});
});

describe('pickDiffs', () => {
	it('takes the pairs around findings, then the busiest', () => {
		const changes = times.slice(1).map((t, i) => ({ from: times[i], to: t, changed: i === 30 ? 0.5 : i % 7 === 0 ? 0.1 : 0 }));
		const picked = pickDiffs(changes, [finding('jump', '.a', [1250])]);
		expect(picked.map((c) => c.to)).toEqual(expect.arrayContaining([3100]));
		expect(picked.length).toBeLessThanOrEqual(PER_SHEET);
	});
});

describe('the motion chart', () => {
	const samples = [0, 16, 32].map((t) => ({ t, nodes: { 'span#2': { b: [t, 0, 10, 10] as [number, number, number, number], o: 1, v: 1 as const, a: 0 as const }, span: { b: [0, 0, 10, 10] as [number, number, number, number], o: 1, v: 1 as const, a: 0 as const } } }));

	it('charts the elements with motion findings, one of each kind', () => {
		expect(chartElements(samples, [finding('jump', 'span#2', [16]), finding('jump', 'span', [16])], false)).toEqual(['span#2']);
		expect(chartElements(samples, [], false)).toEqual(['span#2']);
	});

	it('draws a row per element with the finding times marked', () => {
		const svg = motionChart(samples, ['span#2'], [finding('jump', 'span#2', [16])], 'demo');
		expect(svg).toContain('span#2');
		expect(svg).toContain('stroke="#ff4d6d"');
		expect(svg).toContain('x 0 to 32');
	});
});

describe('the kit table', () => {
	it('ranks demos by severity and count over every viewport', () => {
		const rows = rankRows([
			{ demo: 'Tree', pass: '1440x900', findings: [finding('jump', 'svg', [1]), finding('jump', 'g.node', [2])] },
			{ demo: 'Tree', pass: '390x844', findings: [finding('jump', 'svg', [1])] },
			{ demo: 'Span', pass: '1440x900', findings: [finding('idle', 'g.span#3', [0], 'hint')] }
		]);
		expect(rows.map((r) => [r.demo, r.rule, r.severity, r.count, r.viewports.join(' ')])).toEqual([
			['Tree', 'jump', 'error', 3, '1440x900 390x844'],
			['Span', 'idle', 'hint', 1, '1440x900']
		]);
		expect(rowsTable(rows).split('\n')[0]).toMatch(/^demo\s+rule\s+severity\s+count/);
	});
});
