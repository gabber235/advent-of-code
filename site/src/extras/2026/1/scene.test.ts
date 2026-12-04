import { describe, expect, it } from 'vitest';
import * as scene from './scene';

const CORE = scene.core;
const WIDE = { cols: 132, rows: 14 };
const lines = (t: number, hover: number | null, grid = CORE) => scene.frame(t, grid, hover).lines;
/** Every 16 ms frame of a loop, idle or hovered. */
const frames = (hover: boolean) =>
	Array.from({ length: Math.floor((hover ? scene.HOVER : scene.PERIOD) / 16) + 1 }, (_, i) => i * 16).map((t) => ({
		t,
		lines: hover ? lines(5000, t) : lines(t, null)
	}));
const both = [...frames(false).map((f) => ({ ...f, mode: 'idle' })), ...frames(true).map((f) => ({ ...f, mode: 'hover' }))];

/** The trolley's column on the rail and the hook's cell. */
function hook(rows: readonly string[]) {
	const x = rows[0].indexOf('T');
	const y = rows.findIndex((row, i) => i > 0 && row[x] === 'J');
	return { x, y };
}

describe('Dusty Shed panel scene', () => {
	it('loops: the last frame of each loop is its first', () => {
		for (const grid of [CORE, WIDE]) {
			expect(lines(scene.PERIOD, null, grid)).toEqual(lines(0, null, grid));
			expect(lines(1234, scene.HOVER, grid)).toEqual(lines(1234, 0, grid));
		}
	});

	it('moves the hook at most 2 columns and 1 row a frame, so nothing jumps', () => {
		for (const mode of ['idle', 'hover']) {
			const run = both.filter((f) => f.mode === mode);
			for (let i = 1; i < run.length; i++) {
				const a = hook(run[i - 1].lines);
				const b = hook(run[i].lines);
				expect(Math.abs(b.x - a.x), `${mode} ${run[i].t} ms`).toBeLessThanOrEqual(2);
				expect(Math.abs(b.y - a.y), `${mode} ${run[i].t} ms`).toBeLessThanOrEqual(1);
			}
		}
	});

	it('never draws a moving thing over a resting one: every crate whole, the wall whole', () => {
		for (const { t, mode, lines: rows } of both) {
			for (let y = 1; y <= 10; y++) {
				const row = rows[y];
				for (let x = 0; x < row.length; x++) {
					// A crate rolling in from outside shows cut only by the grid's own edge.
					if (row[x] === '[' && x + 2 < row.length) expect(row.slice(x, x + 3), `${mode} ${t} ms, row ${y}`).toMatch(/^\[\d\]$/);
				}
			}
			for (let y = 1; y <= 5; y++) expect(rows[y][47], `${mode} ${t} ms, wall row ${y}`).toBe('|');
			expect(rows[6][47]).toBe('#');
			// The hook's cable keeps a cell clear of the wall.
			const { x } = hook(rows);
			expect(x, `${mode} ${t} ms`).toBeLessThanOrEqual(45);
		}
	});

	it('idle: the beam stops on the tops of 3, 6 and 1, a row above the singles', () => {
		const rows = lines(scene.STILL, null);
		expect(rows[8].slice(19, 44)).toBe('_[6]_[3]_________________');
		expect(rows[9].slice(28, 31)).toBe('[1]');
		expect(rows[9].slice(32, 43)).not.toContain('_');
		expect(rows[10].slice(32, 43)).toMatch(/^\[2\].\[9\].\[8\]$/);
	});

	it('hover: the beam rises onto the tops of the singles, and pile 1 stands a row above it', () => {
		const rows = lines(0, 1000);
		expect(rows[9].slice(19, 44)).toBe('_[6]_[3]_[1]_____________');
		expect(rows[10].slice(32, 43)).toMatch(/^\[2\].\[9\].\[8\]$/);
	});

	it('hover starts on the lit shed with the six full piles, not in the dark', () => {
		const rows = lines(0, 0);
		expect(rows[10].slice(20, 43).replace(/[.']/g, ' ')).toBe('[6] [3] [1] [2] [9] [8]');
		expect(scene.frame(0, CORE, 0).tones?.[10]?.[21]).not.toBe('line');
	});
});
