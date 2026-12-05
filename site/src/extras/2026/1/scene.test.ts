import { describe, expect, it } from 'vitest';
import * as scene from './scene';

const { WIDE, STACKED, PLANS, SYNC, H_RESET, CODES, CODE_TONE, TALLEST, SINGLES } = scene._plans;
const CORE = { ...scene.core, core: scene.core };
const TALL = { ...scene.cores[0], core: scene.cores[0] };
/** Each arrangement on its own core and on a bigger grid, with the layout it draws. */
const GRIDS = [
	{ name: 'side by side', L: WIDE, grid: CORE },
	{
		name: 'side by side, wide',
		L: WIDE,
		grid: { cols: 132, rows: 16, core: scene.core }
	},
	{ name: 'stacked', L: STACKED, grid: TALL },
	{
		name: 'stacked, roomy',
		L: STACKED,
		grid: { cols: 37, rows: 23, core: scene.cores[0] }
	}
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
		// At full light a crate shows its code's colour, on the step where `warm` stands (or on `mid`,
		// for the code whose colour is `mid`).
		const rank = (ch: string, tone: string | undefined) =>
			ch === ' '
				? -1
				: RAMP.includes(tone ?? '')
					? RAMP.indexOf(tone ?? '')
					: (CODE_TONE as readonly string[]).includes(tone ?? '')
						? 3
						: -2;
		const phases = [
			{ name: 'idle opens', from: 0, to: 1000, at: 1000, way: 1, hover: false },
			{
				name: 'idle shuts',
				from: scene.PERIOD - 600,
				to: scene.PERIOD,
				at: scene.PERIOD - 600,
				way: -1,
				hover: false
			},
			{
				name: 'hover shuts',
				from: H_RESET - 440,
				to: H_RESET - 1,
				at: H_RESET - 440,
				way: -1,
				hover: true
			},
			{
				name: 'hover opens',
				from: H_RESET,
				to: scene.HOVER,
				at: scene.HOVER,
				way: 1,
				hover: true
			}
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
				if (y >= 11) expect(x, `${t} ms`).toBe(17);
				expect(rows[11].slice(16, 19).replace(/[:J[\]\d]/g, ' '), `${t} ms`).toBe('   ');
			}
	});

	it('stacked: the hook lowers each pile through the hatch onto the car the train brought under it', () => {
		const { loads } = PLANS.get(STACKED)!.idle;
		// Each load is set down on the car under the hatch: the train has pulled that car there.
		for (const { set } of loads) expect(lines(set, null, TALL)[16].slice(16, 19), `${set} ms`).toMatch(/^\[\d\]$/);
		// In the end the three tallest stand on the cars under the floor: 3 went first, on the car by
		// the engine, then 6, then 1.
		const end = lines(loads[2].set + 700, null, TALL);
		expect(end[16].slice(6, 19)).toBe('[3]  [6]  [1]');
		expect(end[13].slice(6, 9)).toBe('[3]');
	});

	it('stacked: the singles stand at the far end, so the hook carries each one over the tallest pile', () => {
		const tallest = STACKED.piles[1];
		const hatch = STACKED.hatch![0];
		for (const i of [3, 4, 5]) expect(STACKED.piles[i], `single ${i}`).toBeLessThan(tallest);
		expect(tallest).toBeLessThan(hatch);
		const { loads, segs } = PLANS.get(STACKED)!.walk;
		for (const { grabbed, set } of loads) {
			// Carrying the single, the trolley crosses the column of pile 3, high enough to clear it.
			const carried = segs.filter((s) => s.t0 >= grabbed && s.t1 <= set && s.from[0] !== s.to[0]);
			expect(carried.some((s) => Math.min(s.from[0], s.to[0]) <= tallest && Math.max(s.from[0], s.to[0]) >= tallest + 2)).toBe(true);
			for (const s of carried) expect(s.to[1] + 1, 'the crate a row above the pile of 4').toBeLessThanOrEqual(11 - 4 - 2);
		}
	});

	it('stacked: the engine keeps a cell clear of the end wall, on the track, in every frame', () => {
		for (const hover of [false, true])
			for (const { t, frame } of loop(hover, TALL)) {
				const rows = frame.lines;
				for (let y = 12; y <= 18; y++) expect(rows[y][32], `${hover ? 'hover' : 'idle'} ${t} ms, row ${y}`).toBe(' ');
				for (const y of [15, 16, 17, 18]) {
					const cells = [...rows[y]].map((ch, x) => (ch !== ' ' && x < 32 ? x : -1)).filter((x) => x >= 0);
					for (const x of cells) expect(rows[19][x], `${t} ms: track under (${x}, ${y})`).toBe('=');
				}
			}
	});

	it('stacked: steam keeps two cells clear of the cargo', () => {
		for (const hover of [false, true])
			for (const { t, frame } of loop(hover, TALL)) {
				const rows = frame.lines;
				for (let y = 12; y <= 14; y++)
					[...rows[y]].forEach((ch, x) => {
						if (!/[oO.]/.test(ch) || x >= 33) return;
						for (let dy = -1; dy <= 1; dy++)
							expect(rows[y + dy].slice(Math.max(0, x - 2), x + 3), `${hover ? 'hover' : 'idle'} ${t} ms, steam at (${x}, ${y})`).not.toMatch(/[[\]\d]/);
					});
			}
	});

	it('the stacked arrangement never moves the beats the side by side one keeps', () => {
		expect(SYNC.beam).toBe(4500);
		expect(SYNC.hold).toBe(PLANS.get(WIDE)!.walk.dim);
		expect(PLANS.get(STACKED)!.walk.dim).toBeLessThanOrEqual(SYNC.hold);
		expect(PLANS.get(WIDE)!.idle.trips.at(-1)!.set).toBeLessThan(SYNC.beam);
		expect(PLANS.get(STACKED)!.idle.trips.at(-1)!.set).toBeLessThan(SYNC.beam);
	});

	it('hover: the tall piles dim as soon as the last single lands, in both arrangements', () => {
		for (const [L, grid, x, y] of [
			[WIDE, CORE, 21, 10],
			[STACKED, TALL, 13, 10]
		] as const) {
			const { loads, dim } = PLANS.get(L)!.walk;
			expect(dim - loads[2].set).toBeLessThanOrEqual(100);
			const before = scene.frame(4000, grid, dim - 16);
			expect(before.tones?.[y]?.[x]).toBe(CODE_TONE[CODES.indexOf(Number(before.lines[y][x]))]);
			expect(scene.frame(4000, grid, dim + 320).tones?.[y]?.[x]).toBe('line');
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
		const rows = lines(0, 1100);
		expect(rows[9].slice(19, 44)).toBe('_[6]_[3]_[1]_____________');
		expect(rows[10].slice(32, 43)).toMatch(/^\[2\].\[9\].\[8\]$/);
	});

	/** Every whole crate in a frame: where it is, its code, and the tones of its brackets and its code. */
	function crates(frame: ReturnType<typeof scene.frame>) {
		const found: {
			x: number;
			y: number;
			pile: number;
			box: [string?, string?];
			code?: string;
		}[] = [];
		frame.lines.forEach((line, y) => {
			for (const m of line.matchAll(/\[(\d)\]/g)) {
				const x = m.index!;
				const tone = (dx: number) => frame.tones?.[y]?.[x + dx];
				found.push({
					x,
					y,
					pile: CODES.indexOf(Number(m[1])),
					box: [tone(0), tone(2)],
					code: tone(1)
				});
			}
		});
		return found;
	}

	it('gives each code its own colour: six clearly different tones, none of them a glow', () => {
		expect(new Set(CODE_TONE).size).toBe(CODES.length);
		// Pairs that read as one colour never tell two codes apart.
		for (const [a, b] of [
			['text', 'cool'],
			['rose', 'orchid']
		])
			expect(CODE_TONE.includes(a as never) && CODE_TONE.includes(b as never), `${a} and ${b}`).toBe(false);
		// The glow, the glint, the warnings and the dark keep their own jobs.
		for (const tone of ['warm', 'hot', 'spark', 'red', 'text', 'dim', 'line']) expect(CODE_TONE).not.toContain(tone);
	});

	it('shows each crate in its code colour at full light: on its pile, rolling in, and on the hook', () => {
		for (const { name, L, grid } of GRIDS) {
			// The lit shed with the six full piles: every crate, brackets and code, in its code's colour.
			const full = crates(scene.frame(0, grid, 0));
			expect(full.length, name).toBe(12);
			for (const c of full)
				expect([...c.box, c.code], `${name}: [${CODES[c.pile]}] at (${c.x}, ${c.y})`).toEqual(Array(3).fill(CODE_TONE[c.pile]));
			const { trips } = PLANS.get(L)!.idle;
			for (const trip of trips) {
				const own = CODE_TONE[trip.pile];
				// Inside the door, waiting for the hook, it already matches its pile.
				const waiting = crates(scene.frame(trip.grabbed - 20, grid, null)).filter(
					(c) => c.pile === trip.pile && c.y === Math.floor((grid.rows - L.core.rows) / 2) + 10
				);
				const atDoor = waiting.reduce((a, b) => (b.x > a.x ? b : a));
				expect([...atDoor.box, atDoor.code], `${name}: [${CODES[trip.pile]}] at the door`).toEqual([own, own, own]);
				// On the hook, halfway to its pile, too.
				const f = scene.frame((trip.grabbed + trip.set) / 2, grid, null);
				const { x, y } = hook(f.lines, Math.floor((grid.rows - L.core.rows) / 2));
				const held = crates(f).find((c) => c.y === y + 1 && Math.abs(c.x + 1 - x) <= 1);
				expect(held && [CODES[held.pile], ...held.box, held.code], `${name}: [${CODES[trip.pile]}] on the hook`).toEqual([
					CODES[trip.pile],
					own,
					own,
					own
				]);
			}
		}
	});

	it('keeps a picked crate its code colour on the code and puts the warm glow on its brackets', () => {
		for (const { name, L, grid } of GRIDS) {
			const { idle, walk } = PLANS.get(L)!;
			const check = (t: number, hover: number | null, picked: readonly number[], where: string) => {
				const seen = crates(scene.frame(t, grid, hover));
				for (const c of seen) {
					const box = picked.includes(c.pile) ? 'warm' : CODE_TONE[c.pile];
					expect([...c.box, c.code], `${name}, ${where}: [${CODES[c.pile]}] at (${c.x}, ${c.y})`).toEqual([box, box, CODE_TONE[c.pile]]);
				}
				return seen;
			};
			// Idle: the beam has lit 3, 6 and 1 and the last has settled (the first may be on the hook).
			const settled = SYNC.beam + 960;
			expect(idle.loads[1].grabbed, name).toBeGreaterThan(settled);
			expect(check(settled, null, TALLEST, 'lit on the floor').length).toBe(12);
			// Idle: a lit pile on the hook, and all three on the cars.
			for (const load of idle.loads) check((load.grabbed + load.set) / 2, null, TALLEST, `pile ${CODES[load.pile]} on the hook`);
			check(idle.loads[2].set + 700, null, TALLEST, 'on the cars');
			// Hover: the singles lit and settled, one on the hook, and all three on the cars.
			check(1300, 4000, SINGLES, 'singles lit');
			for (const load of walk.loads) check((load.grabbed + load.set) / 2, 4000, SINGLES, `single ${CODES[load.pile]} on the hook`);
			const cars = check(walk.loads[2].set + 50, 4000, SINGLES, 'singles on the cars');
			expect(cars.filter((c) => SINGLES.includes(c.pile)).length).toBe(3);
		}
	});

	it('glints one spark where the beam stops, as it flashes, in both loops', () => {
		for (const { name, L, grid } of GRIDS) {
			const ox = Math.floor((grid.cols - L.core.cols) / 2);
			const oy = Math.floor((grid.rows - L.core.rows) / 2);
			for (const [hover, last, row] of [
				[false, TALLEST[2], 8],
				[true, SINGLES[2], 9]
			] as const) {
				const lit: number[] = [];
				for (const { t, frame } of loop(hover, grid)) {
					const sparks: [number, number][] = [];
					frame.tones?.forEach((r, y) => r?.forEach((tone, x) => tone === 'spark' && sparks.push([x, y])));
					expect(sparks.length, `${name} ${t} ms`).toBeLessThanOrEqual(1);
					if (!sparks.length) continue;
					lit.push(t);
					// Right over the code of the last pile the beam lit, on the beam's row.
					expect(sparks[0], `${name} ${t} ms`).toEqual([ox + L.piles[last] + 1, oy + row]);
					expect(frame.lines[oy + row + 1][ox + L.piles[last] + 1]).toBe(String(CODES[last]));
					// While the rest of the beam flashes hot.
					expect(frame.tones?.[oy + row]?.[ox + L.beam[0]], `${name} ${t} ms`).toBe('hot');
				}
				expect(lit.length, `${name}, ${hover ? 'hover' : 'idle'}`).toBeGreaterThanOrEqual(8);
				expect(lit.at(-1)! - lit[0], 'one glint, unbroken').toBeLessThan(170);
			}
		}
	});

	it('hover starts on the lit shed with the six full piles, not in the dark', () => {
		const rows = lines(0, 0);
		expect(rows[10].slice(20, 43).replace(/[.']/g, ' ')).toBe('[6] [3] [1] [2] [9] [8]');
		expect(scene.frame(0, CORE, 0).tones?.[10]?.[21]).not.toBe('line');
	});
});
