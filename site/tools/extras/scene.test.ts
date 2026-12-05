import { describe, expect, it } from 'vitest';
import { cells, check, colours, inks, parseScene, sweep, toneTokens, type Frame } from './scene.ts';

const tokens = [
	{ name: '--text', rgb: [240, 240, 240] as [number, number, number] },
	{ name: '--dim', rgb: [80, 80, 80] as [number, number, number] },
	{ name: '--warm-b', rgb: [255, 160, 64] as [number, number, number] }
];
const css = '.t-text { color: var(--text); } .t-dim {\n\t\tcolor: var(--dim);\n\t} .t-hot { color: var(--warm-b); }';

describe('scene', () => {
	it('reads which token each tone paints in, and gives each tone a letter', () => {
		const tones = toneTokens(css);
		expect([...tones]).toEqual([
			['text', '--text'],
			['dim', '--dim'],
			['hot', '--warm-b']
		]);
		const ink = inks(tones, tokens);
		expect(ink.get('hot')).toEqual({ key: 'h', tone: 'hot', token: '--warm-b', hex: '#ffa040' });
		expect(inks(new Map([['text', '--text'], ['tan', '--dim']]), tokens).get('tan')?.key).toBe('a');
	});

	it('fits a frame to its grid and says what it drew past it', () => {
		const c = cells({ lines: ['abcdef', 'x'] }, { cols: 4, rows: 3 });
		expect(c.lines).toEqual(['abcd', 'x   ', '    ']);
		expect(c.over).toEqual({ rows: 0, cols: 2 });
		expect(cells({ lines: ['a', 'b', 'c'] }, { cols: 2, rows: 2 }).over).toEqual({ rows: 1, cols: 0 });
	});

	it('writes the colour grid with a letter per tone, the default as text', () => {
		const frame: Frame = { lines: ['*. ', ' o'], tones: [['hot', 'dim'], [undefined, undefined]] };
		const out = colours(cells(frame, { cols: 3, rows: 2 }), inks(toneTokens(css), tokens));
		expect(out.grid).toBe('hd\n t');
		expect(out.swatches.map((s) => [s.key, s.tone, s.token, s.chars])).toEqual([
			['d', 'dim', '--dim', 1],
			['h', 'hot', '--warm-b', 1],
			['t', 'text', '--text', 1]
		]);
	});

	it('folds a loop into its pictures and finds the seam, the overflow and the shortest hold', () => {
		const size = { cols: 3, rows: 1 };
		// A dot that walks right every 100 ms and blinks at 120 for 20 ms, drawing past its grid then.
		const draw = (t: number) => cells({ lines: [t >= 120 && t < 140 ? '!!!!' : ' '.repeat(Math.floor(t / 100) % 3) + '.'] }, size);
		const held = sweep(draw, 300, 10);
		expect(held.map((h) => [h.from, h.to])).toEqual([
			[0, 100],
			[100, 120],
			[120, 140],
			[140, 200],
			[200, 300]
		]);
		const c = check(held, draw(300), draw(0));
		expect(c.seam).toBe(0);
		expect(c.over).toEqual({ rows: 0, cols: 1 });
		expect(c.shortest).toEqual({ at: 100, ms: 20 });
		expect(check(held, draw(100), draw(0)).seam).toBe(2);
	});

	it('reads its flags', () => {
		expect(parseScene(['2026/03'])).toMatchObject({ day: '2026/3', grids: [], every: 10, at: null, out: '/tmp/extras-scene/2026-3' });
		expect(parseScene(['2026/3', '--grid', '40x20', '--at', '0,500'])).toMatchObject({ grids: [{ cols: 40, rows: 20 }], at: [0, 500] });
		expect(() => parseScene(['/2026/3'])).toThrow(/first word is the day/);
		expect(() => parseScene(['2026/3', '--grid', '40'])).toThrow(/CxR/);
	});
});
