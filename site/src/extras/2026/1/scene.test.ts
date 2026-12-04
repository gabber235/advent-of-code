import { describe, expect, it } from 'vitest';
import * as scene from './scene';

const { WIDE, STACKED, PLANS, H_RESET } = scene._plans;
const CORE = { ...scene.core, core: scene.core };
const TALL = { ...scene.cores[0], core: scene.cores[0] };
/** Each arrangement on its own core and on a bigger grid, with the layout it draws. */
const GRIDS = [
	{ name: 'side by side', L: WIDE, grid: CORE },
	{ name: 'side by side, wide', L: WIDE, grid: { cols: 132, rows: 16, core: scene.core } },
	{ name: 'stacked', L: STACKED, grid: TALL },
	{ name: 'stacked, roomy', L: STACKED, grid: { cols: 37, rows: 23, core: scene.cores[0] } }
];
const lines = (t: number, hover: number | null, grid = CORE) => scene.frame(t, grid, hover).lines;
/** Every 16 ms frame of a loop, idle or hovered (the idle clock runs on underneath a hover). */
const loop = (hover: boolean, grid = CORE) =>
	Array.from({ length: Math.ceil((hover ? scene.HOVER : scene.PERIOD) / 16) }, (_, i) => i * 16).map((t) => ({
		t,
		frame: hover ? scene.frame((5000 + t) % scene.PERIOD, grid, t) : scene.frame(t, grid, null)
	}));
const both = [...loop(false).map((f) => ({ ...f, lines: f.frame.lines, mode: 'idle' })), ...loop(true).map((f) => ({ ...f, lines: f.frame.lines, mode: 'hover' }))];

/** The trolley's column on the rail and the hook's row, in grid cells, given where the core sits. */
function hook(rows: readonly string[], oy = 0) {
	const x = rows[oy].indexOf('T');
	const y = rows.findIndex((row, i) => i > oy && row[x] === 'J');
	return { x, y };
}

describe('Dusty Shed panel scene', () => {
	it('loops: the last frame of each loop is its first, in both arrangements', () => {
		for (const { grid } of GRIDS) {
			expect(lines(scene.PERIOD, null, grid)).toEqual(lines(0, null, grid));
			expect(lines(1234, scene.HOVER, grid)).toEqual(lines(1234, 0, grid));
		}
	});

	it('picks the arrangement by the core the panel chose, or by width', () => {
		expect(lines(3000, null, TALL)).toEqual(scene.frame(3000, { cols: 34, rows: 20 }, null).lines);
		expect(lines(3000, null, CORE)).toEqual(scene.frame(3000, { cols: 48, rows: 14 }, null).lines);
	});

	it('parks the hook before each reset, and both loops keep their beats', () => {
		for (const L of [WIDE, STACKED]) {
			const { idle, walk } = PLANS.get(L)!;
			expect(idle.end).toBeLessThanOrEqual(scene.PERIOD - 120);
			expect(walk.parked).toBeLessThanOrEqual(H_RESET);
			expect(idle.ready).toBeLessThan(scene.PERIOD - 600);
		}
	});

	/**
	 * A blink: a cell (glyph and tone) that goes from A to something else and back to A within 4
	 * frames. Light and tone never do that; only things moving faster than a cell in 4 frames pass a
	 * cell that quickly: the hook with its chain and load, and the marks on the turning rollers. Those
	 * cells are left out, everything else is checked, across the seam too.
	 */
	it('never blinks: no cell goes A, B, A within 4 frames, in either loop or arrangement', () => {
		for (const { name, L, grid } of GRIDS) {
			const ox = Math.floor((grid.cols - L.core.cols) / 2);
			const oy = Math.floor((grid.rows - L.core.rows) / 2);
			for (const hover of [false, true]) {
				const run = loop(hover, grid);
				const cells = run.map(({ frame }) => frame.lines.map((line, y) => [...line].map((ch, x) => ch + (frame.tones?.[y]?.[x] ?? ''))));
				const cell = (i: number, x: number, y: number) => cells[i][y][x];
				/** Cells a fast mover may cross in this frame: around the hook, and the roller bed. */
				const moving = run.map(({ frame }) => {
					const { x, y } = hook(frame.lines, oy);
					return (cx: number, cy: number) =>
						(Math.abs(cx - x) <= 2 && cy >= oy && cy <= y + 4) || (cy === oy + 11 && cx >= ox + L.pick - 1);
				});
				const blinks: string[] = [];
				for (let i = 0; i < run.length; i++) {
					const window = [0, 1, 2, 3, 4].map((k) => (i + k) % run.length);
					for (let y = 0; y < grid.rows; y++)
						for (let x = 0; x < grid.cols; x++) {
							if (window.some((w) => moving[w](x, y))) continue;
							const a = cell(i, x, y);
							const away = window.findIndex((w) => cell(w, x, y) !== a);
							if (away < 0) continue;
							const back = window.slice(away).findIndex((w) => cell(w, x, y) === a);
							if (back >= 0) blinks.push(`${run[i].t} ms (${x}, ${y}) ${JSON.stringify(window.map((w) => cell(w, x, y)))}`);
						}
				}
				expect(blinks.slice(0, 5), `${name}, ${hover ? 'hover' : 'idle'}`).toEqual([]);
			}
		}
	}, 60_000);

	/**
	 * Light: every crate, car and engine cell that stands still while the light comes up or goes out
	 * steps along the ramp one tone at a time (nothing, line, dim, mid, warm), only up while the
	 * shutter opens and only down while it shuts: a tug or a bounce of the shutter never flashes the
	 * shed, and nothing jumps from nothing straight to dim.
	 */
	it('steps the shed along the ramp with the light, one tone at a time, one way per phase', () => {
		const RAMP = ['line', 'dim', 'mid', 'warm', 'hot'];
		const rank = (ch: string, tone: string | undefined) => (ch === ' ' ? -1 : RAMP.indexOf(tone ?? ''));
		const phases = [
			{ name: 'idle opens', from: 0, to: 1000, at: 1000, way: 1, hover: false },
			{ name: 'idle shuts', from: scene.PERIOD - 600, to: scene.PERIOD, at: scene.PERIOD - 600, way: -1, hover: false },
			{ name: 'hover shuts', from: H_RESET - 440, to: H_RESET - 1, at: H_RESET - 440, way: -1, hover: true },
			{ name: 'hover opens', from: H_RESET, to: scene.HOVER, at: scene.HOVER, way: 1, hover: true }
		];
		for (const { name, grid } of GRIDS)
			for (const phase of phases) {
				const at = (t: number) => (phase.hover ? scene.frame(4000, grid, t) : scene.frame(t, grid, null));
				const shown = at(phase.at);
				// The still things the light shows: crates, cars and the engine, once lit.
				const still: [number, number][] = [];
				shown.lines.forEach((line, y) =>
					[...line].forEach((ch, x) => {
						if (/[[\]\d=_()|o\\/]/.test(ch) && /\[\d\]|\[===\]|\(___\)|\|o\||o\|=|=\|o/.test(line.slice(Math.max(0, x - 4), x + 5)) && y > 1)
							still.push([x, y]);
					})
				);
				expect(still.length, `${name} ${phase.name}`).toBeGreaterThan(10);
				const frames = [];
				for (let t = phase.from; t <= phase.to; t += 16) frames.push(at(t));
				for (const [x, y] of still) {
					const glyph = shown.lines[y][x];
					// Only cells that keep their glyph (or are dark) through the phase: still things.
					if (frames.some((f) => f.lines[y][x] !== ' ' && f.lines[y][x] !== glyph)) continue;
					const ranks = frames.map((f) => rank(f.lines[y][x], f.tones?.[y]?.[x]));
					for (let i = 1; i < ranks.length; i++) {
						const step = ranks[i] - ranks[i - 1];
						expect([0, phase.way], `${name}, ${phase.name}: (${x}, ${y}) at ${phase.from + 16 * i} ms, ${ranks.join(' ')}`).toContain(step);
					}
				}
			}
	});

	it('is dark at the idle seam: no crate, car or engine shows, so the reset is unseen', () => {
		for (const { grid } of GRIDS)
			for (const t of [9900, 9950, 0, 100, 200]) {
				const text = lines(t, null, grid).join('\n');
				expect(text, `${t} ms`).not.toMatch(/\[\d\]|\[===\]|\(___\)/);
			}
	});

	it('resets the hover unseen: the frames either side of the reset are the same', () => {
		for (const { grid } of GRIDS) expect(lines(4000, H_RESET, grid)).toEqual(lines(4000, H_RESET - 1, grid));
	});

	it('moves the hook at most 2 columns and 1 row a frame, so nothing jumps', () => {
		for (const grid of [CORE, TALL])
			for (const hover of [false, true]) {
				const run = loop(hover, grid);
				for (let i = 1; i < run.length; i++) {
					const a = hook(run[i - 1].frame.lines);
					const b = hook(run[i].frame.lines);
					expect(Math.abs(b.x - a.x), `${hover} ${run[i].t} ms`).toBeLessThanOrEqual(2);
					expect(Math.abs(b.y - a.y), `${hover} ${run[i].t} ms`).toBeLessThanOrEqual(1);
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
			// The hook's chain keeps a cell clear of the wall.
			const { x } = hook(rows);
			expect(x, `${mode} ${t} ms`).toBeLessThanOrEqual(45);
		}
	});

	it('stacked: every crate whole, the hook clear of the wall, and the hatch the only way down', () => {
		for (const hover of [false, true])
			for (const { t, frame } of loop(hover, TALL)) {
				const rows = frame.lines;
				for (let y = 0; y < rows.length; y++)
					for (let x = 0; x + 2 < rows[y].length; x++)
						if (rows[y][x] === '[' && !/^\[[=_]{3}\]/.test(rows[y].slice(x))) expect(rows[y].slice(x, x + 3), `${t} ms row ${y}`).toMatch(/^\[\d\]$/);
				const { x, y } = hook(rows);
				expect(x, `${t} ms`).toBeLessThanOrEqual(31);
				// Below the floor, the hook is only ever in the hatch.
				if (y >= 11) expect(x, `${t} ms`).toBe(14);
				expect(rows[11].slice(13, 16).replace(/[:J[\]\d]/g, ' '), `${t} ms`).toBe('   ');
			}
	});

	it('stacked: the hook lowers each pile through the hatch onto the car the train brought under it', () => {
		const { loads } = PLANS.get(STACKED)!.idle;
		// Each load is set down on the car under the hatch: the train has pulled that car there.
		for (const { set } of loads) expect(lines(set, null, TALL)[16].slice(13, 16), `${set} ms`).toMatch(/^\[\d\]$/);
		// In the end the three tallest stand on the cars under the floor: 3 went first, on the car by
		// the engine, then 6, then 1.
		const end = lines(loads[2].set + 700, null, TALL);
		expect(end[16].slice(13, 30)).toMatch(/^\[1\]  \[6\]  \[3\]/);
		expect(end[13].slice(23, 26)).toBe('[3]');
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
