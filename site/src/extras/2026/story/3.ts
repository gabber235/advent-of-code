/**
 * 2026, day 3, Foggy Forest. The train has rolled out of the shed and stands at the edge of a misty
 * forest, thunder crates from the farm on its flat car. You hold the Elves' tree map over your head: a
 * square of four trees lights up on it, the guide Elf taps the sheet, and the square turns on its centre
 * into a diamond. Then an Elf by a dripping branch bottles the petrichor, and steam from the unseen
 * engine rolls into the fog.
 *
 * Choreography, in ms (one line per motion; only the fog runs under the others):
 *
 * | motion                                                     | start | end   |
 * | fog drifts right, a whole number of laps a loop            |     0 | 24000 |
 * | the middle thunder crate rumbles: two hops, a spark        |  1500 |  1900 |
 * | the four corner trees light, clockwise, 200 ms apart       |  2600 |  3400 |
 * | the square traces itself clockwise, 250 ms an edge         |  3400 |  4400 |
 * | hold                                                       |  4400 |  6800 |
 * | guide Elf crouches (anticipation)                          |  6800 |  7000 |
 * | she steps one column in and raises her arm                 |  7000 |  7600 |
 * | she taps the sheet; its right edge flashes and settles     |  7600 |  7800 |
 * | the square turns: corners slide along its edges, overshoot |  7800 |  9400 |
 * | overshoot settles; the midpoint trees reach hot            |  9400 |  9700 |
 * | hold the diamond; the old corner trees fade (STILL)        |  9700 | 12700 |
 * | the diamond flares and fades down the ramp                 | 12700 | 13500 |
 * | guide Elf lowers her arm and steps back                    | 13500 | 14300 |
 * | three drops swell on the branch tip and fall into the jar  | 14500 | 17950 |
 * | the lid swings shut and twists                             | 18000 | 18500 |
 * | the jar glows and settles                                  | 18500 | 19200 |
 * | the jar goes right, then down into the basket              | 19400 | 20400 |
 * | an empty jar comes up out of the basket to the start pose  | 20400 | 21000 |
 * | a puff of steam rolls in over the box car into the fog     | 21400 | 23400 |
 * | quiet; frame(24000) is frame(0)                            | 23400 | 24000 |
 */
import { toneRamp, type Tone } from '#lib/replay/surface/ascii.js';
import type { AsciiFrame } from '#lib/replay/surface/beat.js';
import { AsciiScene } from '#lib/replay/surface/scene.js';
import { AsciiSprite } from '#lib/replay/surface/sprite.js';
import { easeIn, easeInOut, easeOut } from '#lib/replay/motion/motion.js';

export const cols = 72;
export const rows = 18;
export const PERIOD = 24000;
/** The diamond held on the map, the old corner trees still faintly lit where the corners left. */
export const STILL = 10400;

// The train, copied from the day 1 beat; the flat car has a new top row of thunder crates from the farm.
const BOXCAR = new AsciiSprite(
	{ car: [' __        __ ', '|  |      |  |', '|  |      |  |', '|  |      |  |', '|  |      |  |', '|__|______|__|', '(o)(o)  (o)(o)'] },
	{ tone: 'cool', solid: true }
);
const FLATCAR = new AsciiSprite(
	{ car: ['           ', ' [#][=][%] ', ' [#][=][%] ', ' [#][=][%] ', ' [#][=][%] ', '|_________|', ' (o)(o)(o) '] },
	{ tone: 'cool', glyphs: { '[': 'mid', ']': 'mid' }, solid: true }
);
const TRAIN_Y = 6;
const BOX_X = 0;
const FLAT_X = 15;
const RAIL_Y = 13;
/** The thunder crates on the flat car's top row; the middle one rumbles. */
const THUNDER = { x: FLAT_X + 1, y: TRAIN_Y };

// The tree map, held up: a 5 by 5 lattice of points 4 columns and 2 rows apart, trees on the even ones.
const SHEET = { x: 30, y: 3, w: 21, h: 11 };
const LATTICE = { x: SHEET.x + 2, y: SHEET.y + 1, dx: 4, dy: 2, n: 5 };
const point = (i: number, j: number) => ({ x: LATTICE.x + i * LATTICE.dx, y: LATTICE.y + j * LATTICE.dy });
const isTree = (i: number, j: number) => i % 2 === 0 && j % 2 === 0;
const sheetRows = [
	'.' + '-'.repeat(SHEET.w - 2) + '.',
	...Array.from({ length: SHEET.h - 2 }, () => '|' + ' '.repeat(SHEET.w - 2) + '|'),
	"'" + '-'.repeat(SHEET.w - 2) + "'"
];
const insideSheet = (x: number, y: number) => x > SHEET.x && x < SHEET.x + SHEET.w - 1 && y > SHEET.y && y < SHEET.y + SHEET.h - 1;

/** The square's corners, clockwise from the top left, and where each slides to: the next edge's midpoint. */
const CORNERS = [point(0, 0), point(4, 0), point(4, 4), point(0, 4)];
const MIDS = [point(2, 0), point(4, 2), point(2, 4), point(0, 2)];
const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;
const CORNER_KEYS = new Set(CORNERS.map(key));
const MID_KEYS = new Set(MIDS.map(key));

// The cast. You never move; the guide Elf points; the jar Elf bottles the drips.
const YOU = new AsciiSprite({ hold: ['| |', '\\O/', ' | ', '/ \\'] }, { tone: 'ice', glyphs: { O: 'text' }, solid: true });
const YOU_AT = { x: 39, y: 14 };
const GUIDE = new AsciiSprite(
	{
		rest: [' _^_', '  o~', ' /|\\', ' / \\'],
		crouch: ['    ', ' _^_', ' /o~', ' < >'],
		step: [' _^_', '  o~', ' /|\\', '  | '],
		point: [' _^_', ' \\o~', '  |\\', ' / \\'],
		tap: ['\\_^_', ' \\o~', '  |\\', ' / \\']
	},
	{ tone: 'cool', glyphs: { _: 'hot', '^': 'hot', o: 'text', '~': 'warm' }, solid: true }
);
const GUIDE_X = 51;
const FLOOR_Y = 14;
const WORKER = new AsciiSprite(
	{
		hold: [' ^   ', '\\o/  ', ' |   ', '/ \\  '],
		lean: [' ^   ', ' o/  ', '/|   ', '/ \\  '],
		lower: [' ^   ', ' o__ ', '/|   ', '/ \\  ']
	},
	// The body is solid; the reaching arm hides nothing beside it.
	{ tone: 'cool', glyphs: { '^': 'hot', o: 'text' }, masks: Object.fromEntries(['hold', 'lean', 'lower'].map((p) => [p, ['###', '###', '###', '###']])) }
);
const WORKER_X = 58;
/** The jar: lid row over body row. Held overhead, its body sits on the row above the worker's hat. */
const JAR_HELD = { x: WORKER_X, y: FLOOR_Y - 2 };
const JAR_AWAY = { x: 62, y: JAR_HELD.y };
/** The basket of full jars at the worker's side; its mouth is the three cells under `JAR_AWAY`. */
const BASKET = { x: 61, y: 16 };
/** The near tree: canopy, trunk, and the branch whose tip drips. */
const TREE = { x: 64, trunk: 66 };
const DRIP = { x: JAR_HELD.x + 1, top: 6, bottom: JAR_HELD.y + 1 };

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const phase = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** The far trees every 6 columns; none where the near tree stands. Their trunks end higher up: farther away. */
const FAR = Array.from({ length: 12 }, (_, i) => 3 + 6 * i).filter((x) => x < TREE.x - 2);
const FAR_FOOT = 11;

/**
 * Fog bands: a pattern per band that drifts right by its own length each loop, so the loop has no seam.
 * A space is clear air; the mist thickens and thins along it.
 */
const FOG = [
	{ y: 4, pattern: ' .- .-- -. --.- .    .  - .--. - .     ', laps: 1 },
	{ y: 9, pattern: '- .-- -.   . - .- --.  - .     .- -- . ', laps: 1 }
];

const DROPS = [14500, 15800, 17100];
/** A drop: swells on the tip, then falls under gravity into the open jar and splashes. */
const DROP = { swell: 350, fall: 350, splash: 150 };
const LID = { start: 18000, shut: 18150, twist: 18250, back: 18350, end: 18500 };
const JAR_GLOW = { start: 18500, end: 19200 };
const JAR_OUT = { right: 19400, down: 19900, gone: 20400 };
const JAR_IN = { up: 20400, left: 20700, end: 21000 };

/** How full the jar is at `t`: a step per drop that has landed, emptied when the next jar comes up. */
function fill(t: number) {
	if (t >= JAR_IN.up) return 0;
	return DROPS.filter((d) => t >= d + DROP.swell + DROP.fall).length;
}

/** Where the jar is (lid row) and which pose the worker holds it in. */
function jar(t: number) {
	if (t < JAR_OUT.right || t >= JAR_IN.end) return { ...JAR_HELD, pose: 'hold' as const, shown: true };
	if (t < JAR_OUT.down) {
		const x = lerp(JAR_HELD.x, JAR_AWAY.x, easeInOut(phase(t, JAR_OUT.right, JAR_OUT.down)));
		return { x, y: JAR_HELD.y, pose: x > JAR_HELD.x + 0.5 ? ('lean' as const) : ('hold' as const), shown: true };
	}
	if (t < JAR_OUT.gone) {
		const y = lerp(JAR_HELD.y, BASKET.y + 1, easeIn(phase(t, JAR_OUT.down, JAR_OUT.gone)));
		return { x: JAR_AWAY.x, y, pose: y >= JAR_HELD.y + 1.5 ? ('lower' as const) : ('lean' as const), shown: true };
	}
	if (t < JAR_IN.left) {
		const y = lerp(BASKET.y + 1, JAR_HELD.y, easeOut(phase(t, JAR_IN.up, JAR_IN.left)));
		return { x: JAR_AWAY.x, y, pose: y >= JAR_HELD.y + 1.5 ? ('lower' as const) : ('lean' as const), shown: true };
	}
	const x = lerp(JAR_AWAY.x, JAR_HELD.x, easeInOut(phase(t, JAR_IN.left, JAR_IN.end)));
	return { x, y: JAR_HELD.y, pose: x > JAR_HELD.x + 0.5 ? ('lean' as const) : ('hold' as const), shown: true };
}

/** The lid: open upright on its right hinge, swinging shut, then twisted one column and back. */
function lid(t: number): { row: string; dx: number } {
	if (t >= JAR_IN.up || t < LID.start) return { row: '  |', dx: 0 };
	if (t < LID.shut) return { row: '  \\', dx: 0 };
	if (t >= LID.twist && t < LID.back) return { row: '___', dx: -1 };
	return { row: '___', dx: 0 };
}

/** The square's turn: 0 is the square, 1 the diamond, eased in and out with a small overshoot. */
function turn(t: number) {
	if (t < 7800) return 0;
	if (t < 9400) return 1.15 * easeInOut(phase(t, 7800, 9400));
	return 1.15 - 0.15 * easeOut(phase(t, 9400, 9700));
}

/** How bright the shape's lines are: traced warm, flaring hot as they go and fading down the ramp. */
function lineTone(t: number): Tone | undefined {
	if (t < 3400 || t >= 13500) return undefined;
	if (t < 12700) return 'warm';
	return (['hot', 'warm', 'mid', 'dim'] as const)[Math.min(3, Math.floor(phase(t, 12700, 13500) * 4))];
}

/** A tree's glow level (see `toneRamp`): resting trees sit at mid. */
const REST = 0.4;
const SETTLE = 0.6;
/** Lights up to hot over `rise` ms from `at`, then settles to warm. */
const lightUp = (t: number, at: number, rise = 200) =>
	t < at ? REST : t < at + rise ? lerp(REST, 1, phase(t, at, at + rise)) : lerp(1, SETTLE, phase(t, at + rise, at + rise + 300));

function treeLevel(t: number, p: { x: number; y: number }): number {
	const k = key(p);
	const fadeOut = (level: number) => (t < 12700 ? level : lerp(level, REST, phase(t, 12700, 13500)));
	const c = CORNERS.findIndex((q) => key(q) === k);
	if (c >= 0) {
		// Lit with the square; the corners leave at 7800 and the tree keeps a ghost glow that fades to rest.
		if (t < 7800) return lightUp(t, 2600 + c * 200);
		return lerp(SETTLE, REST, phase(t, 10600, 11000));
	}
	if (MID_KEYS.has(k)) return fadeOut(t < 9400 ? REST : lightUp(t, 9400, 300));
	return REST;
}

type Cell = { x: number; y: number; glyph: string };

/**
 * The cells of the edge from `a` to `b`, both ends left out, each with its glyph. The line takes one
 * cell per row; where it steps sideways it draws a slant, where it goes straight down a `|`, and where
 * it steps more than two columns between rows the gap fills with `-`. So the glyphs change a few at a
 * time as the edge tilts, and a slope of one row per two columns (45 degrees on screen, as a cell is
 * about twice as tall as wide) reads as a dotted slant over the map's bare points.
 */
function edge(a: { x: number; y: number }, b: { x: number; y: number }): Cell[] {
	const [p, q] = a.y <= b.y ? [a, b] : [b, a];
	const y0 = Math.round(p.y);
	const y1 = Math.round(q.y);
	const xAt = (y: number) => (y === y0 ? Math.round(p.x) : y === y1 ? Math.round(q.x) : Math.round(p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y)));
	const slant = q.x - p.x > 0 ? '\\' : '/';
	const cells: Cell[] = [];
	if (y0 === y1) {
		const [from, to] = [Math.round(p.x), Math.round(q.x)];
		for (let x = Math.min(from, to) + 1; x < Math.max(from, to); x++) cells.push({ x, y: y0, glyph: '-' });
		return cells;
	}
	const xs = Array.from({ length: y1 - y0 + 1 }, (_, i) => xAt(y0 + i));
	for (let i = 0; i < xs.length; i++) {
		const y = y0 + i;
		if (i > 0 && i < xs.length - 1) {
			// A slant where the line steps sideways to the next row, a `|` where it goes straight down.
			cells.push({ x: xs[i], y, glyph: xs[i + 1] !== xs[i] ? slant : '|' });
		}
		if (i === xs.length - 1) break;
		const [from, to] = [xs[i], xs[i + 1]];
		const gap = Math.abs(to - from);
		if (gap < 3) continue;
		// The run between this row's cell and the next: each column on the row the line crosses it.
		const step = Math.sign(to - from);
		for (let x = from + step; x !== to; x += step) {
			const ly = q.x === p.x ? y : p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x);
			cells.push({ x, y: Math.max(y, Math.min(y + 1, Math.round(ly))), glyph: '-' });
		}
	}
	return cells;
}

/** The share of each of the square's four edges drawn by `t`, for the trace. */
function traced(t: number, i: number) {
	return phase(t, 3400 + i * 250, 3650 + i * 250);
}

export function frame(t: number): AsciiFrame {
	t = ((t % PERIOD) + PERIOD) % PERIOD;
	const scene = new AsciiScene(cols, rows);
	const loop = t / PERIOD;

	// The far forest: crowns on the top row, neat trunks fading into the fog below.
	for (const x of FAR) {
		scene.put('back', x - 1, 0, '/\\', { tone: 'dim' });
		for (let y = 1; y <= FAR_FOOT; y++) scene.put('back', x, y, ':', { tone: 'dim' });
	}
	// Fog drifting right between the trunks; it passes behind everything that stands in front.
	for (const band of FOG) {
		const n = band.pattern.length;
		const shift = Math.floor(loop * n * band.laps);
		for (let x = 0; x < cols; x++) {
			const ch = band.pattern[(((x - shift) % n) + n) % n];
			if (ch !== ' ') scene.put('back', x, band.y, ch, { tone: ch === '-' ? 'line' : 'dim', soft: true });
		}
	}
	// The forest floor: a few tufts on the bottom row.
	for (let x = 1; x < cols; x += 4) scene.put('back', x, rows - 1, ',', { tone: 'dim', soft: true });

	// The train on its rails, which run in under the trees.
	scene.put('scenery', 0, RAIL_Y, '='.repeat(SHEET.x - 1), { tone: 'line' });
	scene.put('scenery', BOX_X, TRAIN_Y, BOXCAR.pose('car'));
	scene.put('scenery', FLAT_X - 1, TRAIN_Y + 6, '-', { tone: 'line' });
	scene.put('scenery', FLAT_X, TRAIN_Y, FLATCAR.pose('car'));
	// The day 1 cargo, dim through the box car's door.
	scene.put('inside', BOX_X + 4, TRAIN_Y + 4, '[#][=]', { tone: 'dim' });
	scene.put('inside', BOX_X + 4, TRAIN_Y + 3, '[%]', { tone: 'dim' });
	// The thunder crates; the middle one rumbles: two hops, warm to hot and back, a spark above.
	const rumble = t >= 1500 && t < 1900;
	const hop = rumble && Math.floor((t - 1500) / 100) % 2 === 0 ? 1 : 0;
	const crateHeat: Tone = t >= 1500 && t < 2100 ? (t < 1600 || t >= 1950 ? 'warm' : 'hot') : 'warm';
	for (let i = 0; i < 3; i++) {
		const y = THUNDER.y - (i === 1 ? hop : 0);
		scene.put('inside', THUNDER.x + i * 3, y, '[*]', { tone: i === 1 ? crateHeat : 'warm' });
	}
	if (rumble) scene.put('fx', THUNDER.x + 4 + (hop ? 1 : -1), THUNDER.y - 1 - hop, "'", { tone: hop ? 'hot' : 'warm' });

	// The near tree with its long branch; the drips form at the tip.
	scene.put('scenery', TREE.x, 0, ['  /\\  ', ' /  \\ ', '/    \\', "`-||-'"], { tone: 'cool' });
	for (let y = 4; y <= RAIL_Y; y++) scene.put('scenery', TREE.trunk, y, '||', { tone: 'mid' });
	scene.put('scenery', DRIP.x, 5, '_'.repeat(TREE.trunk - DRIP.x), { tone: 'mid' });

	// The map sheet, opaque, its right edge flashing up from where the guide taps it.
	const tap = t >= 7600 && t < 8100;
	const sheetTones = sheetRows.map((row, j) =>
		[...row].map((ch, i) => {
			if (ch === ' ') return undefined;
			if (tap && i === SHEET.w - 1) {
				const front = (SHEET.h - 1) * phase(t, 7600, 7800);
				const behind = front - (SHEET.h - 1 - j);
				if (behind >= 0) return behind < 2 && t < 7800 ? 'hot' : t < 7950 ? 'warm' : 'mid';
			}
			return 'cool';
		})
	);
	scene.put('scenery', SHEET.x, SHEET.y, { rows: sheetRows, tones: sheetTones, mask: sheetRows.map((r) => '#'.repeat(r.length)) });

	// The map: halos of lit trees under everything else on it, then bare points, lines, trees, corners.
	const levels = new Map<string, number>();
	for (let j = 0; j < LATTICE.n; j++)
		for (let i = 0; i < LATTICE.n; i++) if (isTree(i, j)) levels.set(key(point(i, j)), treeLevel(t, point(i, j)));
	for (const [k, level] of levels) {
		const [x, y] = k.split(',').map(Number);
		const ring = toneRamp(level).rings[0];
		// A ghost (a corner tree after its corner left) keeps its core glow but no halo.
		if (!ring || (t >= 7800 && CORNER_KEYS.has(k))) continue;
		for (const [dx, dy] of [[-2, 0], [-1, 0], [1, 0], [2, 0], [0, -1], [0, 1]])
			if (insideSheet(x + dx, y + dy)) scene.put('inside', x + dx, y + dy, ring.glyph, { tone: ring.tone });
	}
	for (let j = 0; j < LATTICE.n; j++)
		for (let i = 0; i < LATTICE.n; i++) if (!isTree(i, j)) scene.put('front', point(i, j).x, point(i, j).y, '.', { tone: 'dim' });

	const tone = lineTone(t);
	const u = turn(t);
	const corners = CORNERS.map((c, i) => ({ x: lerp(c.x, MIDS[i].x, u), y: lerp(c.y, MIDS[i].y, u) }));
	if (tone) {
		for (let i = 0; i < 4; i++) {
			// While tracing, an edge shows from its start corner up to the beam, which glows hot.
			const share = traced(t, i);
			const ordered = edge(corners[i], corners[(i + 1) % 4]).sort((p, q) => dist(p, corners[i]) - dist(q, corners[i]));
			const shown = t < 4400 ? Math.round(share * (ordered.length + 1)) : ordered.length;
			ordered.slice(0, shown).forEach((c, n) => {
				const beam = t < 4400 && share < 1 && n === shown - 1;
				scene.put('front', c.x, c.y, c.glyph, { tone: beam ? 'hot' : tone });
			});
		}
	}
	for (const [k, level] of levels) {
		const [x, y] = k.split(',').map(Number);
		scene.put('front', x, y, 'A', { tone: toneRamp(level).tone });
	}
	// The corners in flight between trees.
	if (tone && t >= 7800 && t < 9700) {
		for (const c of corners) {
			const cell = { x: Math.round(c.x), y: Math.round(c.y) };
			if (!levels.has(key(cell))) scene.put('fx', cell.x, cell.y, 'o', { tone: 'hot' });
		}
	}

	// You, holding the map up by its bottom edge.
	scene.put('front', YOU_AT.x, YOU_AT.y, YOU.pose('hold'));

	// The guide Elf: crouch, step in, raise her arm, tap the sheet, point at the diamond, then step back.
	const guide =
		t < 6800 ? { x: GUIDE_X, pose: 'rest' as const }
		: t < 7000 ? { x: GUIDE_X, pose: 'crouch' as const }
		: t < 7300 ? { x: GUIDE_X, pose: 'step' as const }
		: t < 7600 ? { x: GUIDE_X - 1, pose: 'point' as const }
		: t < 7800 ? { x: GUIDE_X - 1, pose: 'tap' as const }
		: t < 13500 ? { x: GUIDE_X - 1, pose: 'point' as const }
		: t < 13900 ? { x: GUIDE_X - 1, pose: 'rest' as const }
		: t < 14100 ? { x: GUIDE_X - 1, pose: 'step' as const }
		: { x: GUIDE_X, pose: 'rest' as const };
	scene.put('front', guide.x, FLOOR_Y, GUIDE.pose(guide.pose));

	// The jar Elf, the jar and the basket of full jars.
	const j = jar(t);
	scene.put('front', WORKER_X, FLOOR_Y, WORKER.pose(j.pose));
	const jx = Math.round(j.x);
	const jy = Math.round(j.y);
	const full = fill(t);
	const l = lid(t);
	scene.put('front', jx + l.dx, jy, l.row, { tone: 'cool' });
	scene.put('front', jx, jy + 1, ['(', '_.o@'[full], ')'].join(''), { tone: 'cool' });
	if (full > 0) scene.put('fx', jx + 1, jy + 1, '_.o@'[full], { tone: 'ice' });
	scene.put('front', BASKET.x, BASKET.y, ['\\ooo/', ' \\_/ '], { tone: 'mid', mask: ['#####', ' ### '] });
	scene.put('front', BASKET.x + 1, BASKET.y, 'ooo', { tone: 'ice' });

	// The jar's glow once it is shut: up to bright, a halo, then settling.
	const g = Math.min(phase(t, JAR_GLOW.start, JAR_GLOW.start + 200), 1 - phase(t, JAR_GLOW.start + 400, JAR_GLOW.end));
	if (g > 0) {
		const by = JAR_HELD.y + 1;
		const rings: [number, string, Tone][] = [
			[1, '+', g > 0.66 ? 'ice' : 'cool'],
			[2, '·', 'cool']
		];
		for (const [r, glyph, rt] of rings) {
			if (g <= r / 3) continue;
			scene.put('fx', JAR_HELD.x - r, by, glyph, { tone: rt, soft: true });
			scene.put('fx', JAR_HELD.x + 2 + r, by, glyph, { tone: rt, soft: true });
		}
	}

	// The drops: a bead swells under the branch tip, falls under gravity, splashes into the open jar.
	for (const d of DROPS) {
		const s = t - d;
		if (s < 0 || s >= DROP.swell + DROP.fall + DROP.splash) continue;
		if (s < DROP.swell) {
			scene.put('fx', DRIP.x, DRIP.top, s < DROP.swell / 2 ? '.' : 'o', { tone: s < DROP.swell / 3 ? 'mid' : 'ice' });
		} else if (s < DROP.swell + DROP.fall) {
			const k = (s - DROP.swell) / DROP.fall;
			const y = lerp(DRIP.top, DRIP.bottom - 1, easeIn(k));
			scene.put('fx', DRIP.x, y, k < 0.25 ? 'o' : ':', { tone: 'ice' });
		} else {
			// A splash out of the mouth, either side of the lid hinge.
			scene.put('fx', DRIP.x - 1, DRIP.bottom - 2, "'", { tone: 'ice' });
			scene.put('fx', DRIP.x - 2, DRIP.bottom - 1, '.', { tone: 'mid' });
		}
	}

	// A puff of steam from the engine off to the left rolls over the box car and thins into the fog.
	const steam = phase(t, 21400, 23400);
	if (steam > 0 && steam < 1) {
		const x = lerp(-4, 18, easeOut(steam));
		const y = lerp(5, 4, easeOut(steam));
		const puff = steam < 0.2 ? '(o)' : steam < 0.5 ? '(O)' : steam < 0.8 ? '( )' : '. .';
		const tone: Tone = steam < 0.35 ? 'ice' : steam < 0.7 ? 'mid' : 'dim';
		scene.put('fx', x, y, puff, { tone });
	}

	return scene.frame();
}

function dist(p: { x: number; y: number }, q: { x: number; y: number }) {
	return Math.hypot(p.x - q.x, p.y - q.y);
}
