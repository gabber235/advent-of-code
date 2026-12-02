import { describe, expect, it } from 'vitest';
import { toneRamp, TONE_RAMP } from './ascii';
import { AsciiScene } from './scene';
import { AsciiSprite, mirrorRow } from './sprite';

describe('AsciiSprite', () => {
	const elf = new AsciiSprite(
		{
			stand: [' ^ ', ' o ', '/|\\'],
			throw: [' ^ ', ' o/', '/| '],
			crouch: ['   ', ' ^ ', '\\o/']
		},
		{ tone: 'text', glyphs: { '^': 'red' } }
	);

	it('keeps one footprint for every pose', () => {
		for (const name of elf.poses) {
			const { rows } = elf.pose(name);
			expect(rows.length).toBe(elf.height);
			for (const row of rows) expect([...row].length).toBe(elf.width);
		}
		expect([elf.width, elf.height]).toEqual([3, 3]);
	});

	it('refuses a pose of another size', () => {
		expect(() => new AsciiSprite({ a: ['[]'], b: ['[ ]'] })).toThrow(/pose "b" is 3 by 1, not 2 by 1/);
		expect(() => new AsciiSprite({ a: ['o'], b: ['o', 'o'] })).toThrow(/one footprint/);
	});

	it('tones per glyph, else per sprite, and leaves spaces untoned', () => {
		const { tones } = elf.pose('stand');
		expect(tones?.[0]).toEqual([undefined, 'red', undefined]);
		expect(tones?.[2]).toEqual(['text', 'text', 'text']);
	});

	it('mirrors glyphs with a handedness when flipped', () => {
		expect(mirrorRow('(o/ <[')).toBe(']> \\o)');
		expect(elf.pose('throw', { flipX: true }).rows).toEqual([' ^ ', '\\o ', ' |\\']);
	});

	it('cycles poses through time for a tumble', () => {
		const box = new AsciiSprite({ a: ['[+]'], b: ['[x]'] });
		expect(box.cycle(['a', 'b'], 0).rows).toEqual(['[+]']);
		expect(box.cycle(['a', 'b'], 0.6).rows).toEqual(['[x]']);
		expect(box.cycle(['a', 'b'], 0.3, { laps: 2 }).rows).toEqual(['[x]']);
	});

	it('masks the whole footprint when solid, mirrored with the pose', () => {
		const wall = new AsciiSprite({ a: ['| |'] }, { solid: true, masks: {} });
		expect(wall.pose('a').mask).toEqual(['###']);
		const half = new AsciiSprite({ a: ['ab '] }, { masks: { a: ['## '] } });
		expect(half.pose('a', { flipX: true }).mask).toEqual([' ##']);
	});
});

describe('AsciiScene', () => {
	it('draws layers in order, whatever order things are put in', () => {
		const s = new AsciiScene(5, 1);
		s.put('front', 1, 0, 'F').put('back', 0, 0, 'bbbbb');
		expect(s.frame().lines).toEqual(['bFbbb']);
	});

	it('draws later puts over earlier ones within a layer, and spaces are see through', () => {
		const s = new AsciiScene(4, 1);
		s.put('scenery', 0, 0, 'abcd').put('scenery', 0, 0, 'x y');
		expect(s.frame().lines).toEqual(['xbyd']);
	});

	it('hides what is under a masked space, so a thing can sit inside a box', () => {
		const s = new AsciiScene(6, 2);
		s.put('inside', 2, 0, ['[]', '[]']);
		s.put('front', 1, 1, '|  |', { mask: ['####'] });
		expect(s.frame().lines).toEqual(['  []  ', ' |  | ']);
	});

	it('shows a dimmed thing through the gaps of what is in front', () => {
		const s = new AsciiScene(5, 1);
		s.put('back', 0, 0, 'ccccc', { tone: 'ice', behind: 'dim' });
		s.put('front', 0, 0, '| | |', { mask: ['#+#+#'], tone: 'line' });
		const f = s.frame();
		expect(f.lines).toEqual(['|c|c|']);
		expect(f.tones?.[0]).toEqual(['line', 'dim', 'line', 'dim', 'line']);
		const hidden = new AsciiScene(5, 1);
		hidden.put('back', 0, 0, 'ccccc').put('front', 0, 0, '| | |', { mask: ['#+#+#'] });
		expect(hidden.frame().lines).toEqual(['| | |']);
		const wall = new AsciiScene(5, 1);
		wall.put('back', 0, 0, 'ccccc', { behind: 'dim' }).put('front', 0, 0, '| | |', { mask: ['#####'] });
		expect(wall.frame().lines).toEqual(['| | |']);
	});

	it('draws soft glyphs only on empty cells, and they hide nothing', () => {
		const s = new AsciiScene(3, 1);
		s.put('fx', 0, 0, '***', { soft: true }).put('back', 1, 0, 'o');
		expect(s.frame().lines).toEqual(['*o*']);
		expect(s.mask()(0, 0)).toBe(false);
	});

	it('clips at the edges and rounds positions to cells', () => {
		const s = new AsciiScene(3, 2);
		s.put('back', -1, 0.6, 'abcd');
		expect(s.frame().lines).toEqual(['   ', 'bcd']);
	});

	it('gives an obstacle mask of the layers named', () => {
		const s = new AsciiScene(4, 1);
		s.put('scenery', 0, 0, '#').put('front', 2, 0, ' ', { mask: ['#'] });
		expect([0, 1, 2, 3].map((x) => s.mask('scenery')(x, 0))).toEqual([true, false, false, false]);
		expect([0, 1, 2, 3].map((x) => s.mask()(x, 0))).toEqual([true, false, true, false]);
		expect(s.mask()(-1, 0)).toBe(false);
	});

	it('takes custom layers and refuses unknown ones', () => {
		const s = new AsciiScene(2, 1, ['a', 'b']);
		s.put('b', 0, 0, 'B').put('a', 0, 0, 'AA');
		expect(s.frame().lines).toEqual(['BA']);
		expect(() => s.put('c' as 'a', 0, 0, 'x')).toThrow(/no layer "c"/);
	});

	it('draws a glow with its halo around the core, under everything else', () => {
		const s = new AsciiScene(9, 3);
		s.put('scenery', 6, 1, '|');
		s.glow('fx', 4, 1, 1);
		const f = s.frame();
		expect(f.lines).toEqual([' ···+··· ', '··++O+|··', ' ···+··· ']);
		expect(f.tones?.[1]?.[4]).toBe('hot');
		expect(f.tones?.[1]?.[3]).toBe('warm');
		expect(f.tones?.[1]?.[1]).toBe('mid');
	});
});

describe('toneRamp', () => {
	it('steps along dim, mid, warm, hot as a light brightens', () => {
		expect([0, 0.3, 0.6, 0.9].map((l) => toneRamp(l).tone)).toEqual([...TONE_RAMP]);
	});

	it('only climbs as the level rises', () => {
		let last = -1;
		for (let l = 0; l <= 1.4; l += 0.01) {
			const step = TONE_RAMP.indexOf(toneRamp(l).tone);
			expect(step).toBeGreaterThanOrEqual(last);
			last = step;
		}
	});

	it('grows halo rings, each a step dimmer than the one inside it', () => {
		expect(toneRamp(0.1).rings).toEqual([]);
		expect(toneRamp(0.3).rings).toEqual([]);
		expect(toneRamp(0.6).rings).toEqual([{ glyph: '+', tone: 'mid' }]);
		expect(toneRamp(1.4).rings).toEqual([
			{ glyph: '+', tone: 'warm' },
			{ glyph: '·', tone: 'mid' }
		]);
	});
});
