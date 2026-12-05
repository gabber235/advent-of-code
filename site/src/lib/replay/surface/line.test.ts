import { describe, expect, it } from 'vitest';
import { Canvas } from '#lib/scene.js';
import { asciiLine, lineShare } from './line';
import { AsciiScene } from './scene';

const draw = (cells: { x: number; y: number; ch: string }[], cols: number, rows: number) => {
	const c = new Canvas(cols, rows);
	for (const cell of cells) c.set(cell.x, cell.y, cell.ch);
	return c.frame().lines;
};

describe('asciiLine', () => {
	it('draws rows, columns and diagonals with a glyph per step', () => {
		expect(draw(asciiLine({ x: 0, y: 0 }, { x: 4, y: 0 }), 5, 1)).toEqual(['-----']);
		expect(draw(asciiLine({ x: 0, y: 0 }, { x: 0, y: 2 }), 1, 3)).toEqual(['|', '|', '|']);
		expect(draw(asciiLine({ x: 0, y: 0 }, { x: 2, y: 2 }), 3, 3)).toEqual(['\\  ', ' \\ ', '  \\']);
		expect(draw(asciiLine({ x: 0, y: 2 }, { x: 2, y: 0 }), 3, 3)).toEqual(['  /', ' / ', '/  ']);
	});

	it('keeps one cell per column on a shallow line, stepping down with a diagonal', () => {
		expect(draw(asciiLine({ x: 0, y: 0 }, { x: 9, y: 2 }), 10, 3)).toEqual(['---       ', '   \\---   ', '       \\--']);
	});

	it('gives the same cells from either end, ordered from where it starts', () => {
		const ab = asciiLine({ x: 1, y: 4 }, { x: 8, y: 1 });
		const ba = asciiLine({ x: 8, y: 1 }, { x: 1, y: 4 });
		expect(ba).toEqual([...ab].reverse());
		expect(ab[0]).toMatchObject({ x: 1, y: 4 });
	});

	it('draws in whole cells from its start', () => {
		const cells = asciiLine({ x: 0, y: 0 }, { x: 9, y: 0 });
		expect(lineShare(cells, 0.5)).toEqual(cells.slice(0, 5));
		expect(lineShare(cells, 0)).toEqual([]);
	});
});

describe('line on a scene', () => {
	it('puts each cell like a glyph, so a rope can pass behind a fence dimmed', () => {
		const s = new AsciiScene(5, 1);
		s.line('back', { x: 0, y: 0 }, { x: 4, y: 0 }, { tone: 'ice', behind: 'dim' });
		s.put('front', 2, 0, ' ', { mask: ['+'] });
		const f = s.frame();
		expect(f.lines).toEqual(['-----']);
		expect(f.tones?.[0]).toEqual(['ice', 'ice', 'dim', 'ice', 'ice']);
	});

	it('draws on a canvas in a tone', () => {
		const c = new Canvas(4, 1);
		c.line({ x: 0, y: 0 }, { x: 3, y: 0 }, 'warm', 0.5);
		expect(c.frame().lines).toEqual(['--  ']);
		expect(c.frame().tones?.[0]?.[0]).toBe('warm');
	});
});
