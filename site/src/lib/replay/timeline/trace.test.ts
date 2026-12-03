import { describe, expect, it } from 'vitest';
import { isMine, partsOf, selectRun, traceSource, versionsOf, type Trace } from './trace';

const trace: Trace = {
	input: 'example-1',
	runs: [
		{ version: 1, part: 1, sampled: '', steps: [{ line: 1, data: {} }] },
		{ version: 3, part: 1, sampled: '', steps: [{ line: 2, data: {} }] },
		{ version: 2, part: 1, sampled: '', steps: [{ line: 3, data: {} }] },
		{ version: 3, part: 2, sampled: '', steps: [{ line: 4, data: {} }] }
	]
};

describe('selectRun', () => {
	it('picks the run of a version and part', () => {
		expect(selectRun(trace, { part: 1, version: 2 })?.steps[0].line).toBe(3);
		expect(selectRun(trace, { part: 2, version: 3 })?.steps[0].line).toBe(4);
	});

	it('falls back to the newest traced version of that part', () => {
		expect(selectRun(trace, { part: 1, version: 9 })?.version).toBe(3);
		expect(selectRun(trace, { part: 1 })?.version).toBe(3);
	});

	it('gives nothing for a part that was not traced', () => {
		expect(selectRun(trace, { part: 3, version: 1 })).toBeUndefined();
	});
});

describe('partsOf and versionsOf', () => {
	it('lists traced parts and the versions of a part in order', () => {
		expect(partsOf(trace)).toEqual([1, 2]);
		expect(versionsOf(trace, 1)).toEqual([1, 2, 3]);
		expect(versionsOf(trace, 2)).toEqual([3]);
	});
});

describe('isMine', () => {
	it('tells the developer input from the examples', () => {
		expect(isMine(trace)).toBe(false);
		expect(isMine({ ...trace, input: 'mine' })).toBe(true);
	});
});

describe('traceSource', () => {
	const loaded: string[] = [];
	const file = (path: string, input: string) => () => {
		loaded.push(path);
		return Promise.resolve({ ...trace, input });
	};
	const source = traceSource({
		'/src/extras/2026/1/trace-mine.json': file('2026/1/mine', 'mine'),
		'/src/extras/2026/1/trace-example-2.json': file('2026/1/example-2', 'example-2'),
		'/src/extras/2026/1/trace-example-1.json': file('2026/1/example-1', 'example-1'),
		'/src/extras/2026/12/trace-example-1.json': file('2026/12/example-1', 'example-1'),
		'/src/extras/2025/1/trace-weird.json': file('2025/1/weird', 'weird'),
		'/src/extras/2026/2/trace-example-10.json': file('2026/2/example-10', 'example-10'),
		'/src/extras/2026/2/trace-mine.json': file('2026/2/mine', 'mine'),
		'/src/extras/2026/2/trace-example-9.json': file('2026/2/example-9', 'example-9'),
		'/src/extras/2026/2/trace-example-0.json': file('2026/2/example-0', 'example-0')
	});

	it('lists the inputs of a day, examples first', () => {
		expect(source.inputs(2026, 1)).toEqual(['example-1', 'example-2', 'mine']);
		expect(source.inputs(2026, 12)).toEqual(['example-1']);
		expect(source.inputs(2026, 3)).toEqual([]);
	});

	it('lists every example a day has, by number', () => {
		expect(source.inputs(2026, 2)).toEqual(['example-9', 'example-10', 'mine']);
	});

	it('ignores files that are not a known input', () => {
		expect(source.inputs(2025, 1)).toEqual([]);
	});

	it('loads one trace only when asked', async () => {
		expect(loaded).toEqual([]);
		const mine = await source.load(2026, 1, 'mine');
		expect(mine?.input).toBe('mine');
		expect(loaded).toEqual(['2026/1/mine']);
	});

	it('gives null for an input without a trace', async () => {
		expect(await source.load(2026, 3, 'mine')).toBeNull();
	});
});
