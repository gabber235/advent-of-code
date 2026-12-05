import { describe, expect, it } from 'vitest';
import { Canvas } from '#lib/scene.js';
import { glowLevel } from '../motion/motion';
import { TONES } from './ascii';
import { cellGlow, flareFilter, glowColor, glowFilter, glowStep, haloCells, lightAt, shade, textGlow } from './glow';

describe('glowStep', () => {
	it('climbs off, faint, lit, bright, and flares only past full', () => {
		expect([0, 0.2, 0.5, 1, 1.4].map(glowStep)).toEqual([0, 1, 2, 3, 4]);
	});

	it('never falls as the level rises', () => {
		let last = 0;
		for (let l = 0; l <= 1.4; l += 0.01) {
			expect(glowStep(l)).toBeGreaterThanOrEqual(last);
			last = glowStep(l);
		}
	});

	it('flares while glowLevel overshoots and settles bright', () => {
		expect(glowStep(glowLevel(0.3))).toBe(4);
		expect(glowStep(glowLevel(1))).toBe(3);
	});
});

describe('cellGlow', () => {
	it('keeps its emitter\'s hue at every step but off, and its halo too', () => {
		for (const emitter of TONES)
			for (const level of [0.2, 0.5, 1, 1.4]) {
				const g = cellGlow(level, emitter);
				expect(g.tone).toBe(emitter);
				for (const ring of g.rings) expect(ring.tone).toBe(emitter);
			}
	});

	it('draws off as an unlit light in dim, and takes warm for a light with no colour of its own', () => {
		expect(cellGlow(0, 'red')).toEqual({ tone: 'dim', step: 0, rings: [] });
		expect(cellGlow(1).tone).toBe('warm');
	});

	it('grows rings past lit, each a step dimmer than the one inside it', () => {
		expect(cellGlow(0.5, 'ice').rings).toEqual([]);
		expect(cellGlow(1, 'ice').rings).toEqual([{ glyph: '+', tone: 'ice', step: 1 }]);
		expect(cellGlow(1.4, 'ice').rings).toEqual([
			{ glyph: '+', tone: 'ice', step: 2 },
			{ glyph: '·', tone: 'ice', step: 1 }
		]);
	});

	it('rings sit in ellipses twice as wide as tall', () => {
		expect(haloCells(1)).toEqual([
			[0, -1],
			[-2, 0],
			[-1, 0],
			[1, 0],
			[2, 0],
			[0, 1]
		]);
	});
});

describe('Canvas.light', () => {
	it('lights a core with its step and draws its halo only on blank cells', () => {
		const c = new Canvas(7, 3);
		c.set(5, 1, '|', 'line');
		c.light(3, 1, 'O', 1, 'red');
		const f = c.frame();
		expect(f.lines).toEqual(['   +   ', ' ++O+| ', '   +   ']);
		expect(f.tones?.[1]?.[3]).toBe('red');
		expect(f.glows?.[1]?.[3]).toBe(3);
		expect(f.glows?.[1]?.[2]).toBe(1);
		expect(f.tones?.[1]?.[5]).toBe('line');
	});
});

describe('CSS glows', () => {
	it('take their colour from the emitter\'s palette token', () => {
		expect(glowColor('warm')).toBe('var(--warm-a)');
		// The same colour as rgba(255, 226, 122, 0.5), since --warm-a is #ffe27a.
		expect(glowColor('warm', 0.5)).toBe('color-mix(in srgb, var(--warm-a) 50%, transparent)');
	});

	it('halo text in the emitter\'s colour and fade with the level', () => {
		expect(textGlow('warm')).toBe('0 0 10px color-mix(in srgb, var(--warm-a) 50%, transparent)');
		expect(textGlow('violet', { alpha: 0.6, radius: 8 })).toBe('0 0 8px color-mix(in srgb, var(--violet-a) 60%, transparent)');
		expect(textGlow('warm', { level: 0.5 })).toBe('0 0 5px color-mix(in srgb, var(--warm-a) 50%, transparent)');
		expect(textGlow('warm', { level: 0 })).toBe('none');
	});

	it('glow round a box in the emitter\'s colour, fading with the level', () => {
		expect(glowFilter('ice')).toBe('drop-shadow(0 0 3px var(--cool-b)) drop-shadow(0 0 10px var(--cool-b))');
		expect(glowFilter('ice', 0)).toBe('none');
	});

	it('flare brightens only past full', () => {
		expect(flareFilter(1)).toBeNull();
		expect(flareFilter(0.4)).toBeNull();
		expect(flareFilter(1.3)).toBe('brightness(1.3)');
	});
});

describe('shade and lightAt', () => {
	it('bring a tone up from the dark a step at a time: line, dim, mid, its own', () => {
		expect([0, 0.25, 0.45, 0.65, 1].map((l) => shade('red', l))).toEqual(['line', 'dim', 'mid', 'red', 'red']);
		expect(shade('dim', 0.25)).toBe('dim');
		expect(shade('text', 0.45)).toBe('text');
	});

	it('read the light a moment back, wrapping over the seam', () => {
		const light = (t: number) => t / 1000;
		expect(lightAt(light, 500, 200, 1000)).toBeCloseTo(0.3);
		expect(lightAt(light, 100, 200, 1000)).toBeCloseTo(0.9);
	});
});
