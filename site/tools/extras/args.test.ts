import { describe, expect, it } from 'vitest';
import { parseArgs, parseKit, slug, spaced } from './args.ts';

describe('parseArgs', () => {
	it('fills the defaults', () => {
		const o = parseArgs(['frozen', '/2026/1']);
		expect(o).toMatchObject({ mode: 'frozen', path: '/2026/1', paths: ['/2026/1'], inputs: null, base: null, forRun: false, reduced: false, name: '2026-1-frozen', out: '/tmp/extras-frames/2026-1-frozen' });
		expect(o.times).toEqual(spaced(80, 1600));
		expect(o.viewports).toEqual([
			{ width: 1440, height: 900 },
			{ width: 390, height: 844 }
		]);
	});

	it('reads actions, times and switches', () => {
		const o = parseArgs(['real', '/kit', '--do', 'hover:.present', '--do', 'click:.present', '--do', 'wait:200', '--at', '160,0,80', '--reduced', '--crop', '.stage', '--base', 'http://localhost:4180']);
		expect(o.actions).toEqual([
			{ kind: 'hover', selector: '.present' },
			{ kind: 'click', selector: '.present' },
			{ kind: 'wait', ms: 200 }
		]);
		expect(o.times).toEqual([0, 80, 160]);
		expect(o.reduced).toBe(true);
		expect(o.crop).toBe('.stage');
		expect(o.base).toBe('http://localhost:4180');
	});

	it('keeps colons inside a selector', () => {
		expect(parseArgs(['frozen', '/', '--do', 'click:button:has-text("go")']).actions).toEqual([{ kind: 'click', selector: 'button:has-text("go")' }]);
	});

	it('takes several paths, inputs and the whole run', () => {
		const o = parseArgs(['real', '/2026/1', '/2026/2?step=0', '--inputs', 'example-1, mine', '--for', 'run', '--every', '40']);
		expect(o).toMatchObject({ path: '/2026/1', paths: ['/2026/1', '/2026/2?step=0'], inputs: ['example-1', 'mine'], forRun: true, every: 40 });
		expect(() => parseArgs(['real', '/2026/1', '--for', 'run', '--at', '0'])).toThrow(/--for run and --at/);
		// Every run starts the preview by itself now; the old switch is still accepted.
		expect(parseArgs(['real', '/2026/1', '--serve']).base).toBeNull();
	});

	it('takes the code versions to run', () => {
		expect(parseArgs(['real', '/2026/1']).versions).toBeNull();
		expect(parseArgs(['real', '/2026/1', '--versions', '1, 2']).versions).toEqual(['1', '2']);
		expect(parseArgs(['real', '/2026/1', '--versions', 'all']).versions).toEqual(['all']);
		expect(() => parseArgs(['real', '/2026/1', '--versions', 'v2'])).toThrow(/--versions wants/);
	});

	it('says what is wrong', () => {
		expect(() => parseArgs(['/2026/1'])).toThrow(/mode/);
		expect(() => parseArgs(['real', '--crop', '.x'])).toThrow(/missing the page path/);
		expect(() => parseArgs(['frozen', '/', '--bogus', '1'])).toThrow(/unknown flag --bogus/);
		expect(() => parseArgs(['frozen', '/', '--do', 'jump:1'])).toThrow(/unknown action/);
		expect(() => parseArgs(['frozen', '/', '--viewports', '1440'])).toThrow(/WxH/);
	});
});

describe('helpers', () => {
	it('spaces times and names folders', () => {
		expect(spaced(40, 120)).toEqual([0, 40, 80, 120]);
		expect(slug('/2026/1?step=4&input=mine')).toBe('2026-1-step-4-input-mine');
	});
});

describe('parseKit', () => {
	it('fills the defaults and reads the demos to run', () => {
		expect(parseKit([])).toMatchObject({ base: null, span: 6000, every: 100, seek: true, video: false, parallel: 3, only: null, out: '/tmp/extras-frames/kit' });
		expect(parseKit(['--only', 'Beam, Tree', '--no-seek', '--video'])).toMatchObject({ only: ['Beam', 'Tree'], seek: false, video: true });
		expect(() => parseKit(['--crop', '.x'])).toThrow(/unknown flag --crop/);
	});

	it('reads the new single run switches', () => {
		expect(parseArgs(['real', '/kit', '--seek', '--video', '--stage', '.s'])).toMatchObject({ seek: true, video: true, stage: '.s', jump: 3, probeEvery: 16 });
	});
});
