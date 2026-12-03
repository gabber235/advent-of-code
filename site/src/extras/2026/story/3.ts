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
 * | she taps: the sheet jolts a column, its edge flashes       |  7600 |  7800 |
 * | the square turns: corners slide along its edges, overshoot |  7800 |  9400 |
 * | overshoot settles in one step; the midpoint trees reach hot|  9400 |  9700 |
 * | hold the diamond; the old corner trees cool from 10000 and |  9700 | 12700 |
 * |   reach rest at 10800                                      |       |       |
 * | (STILL: the diamond alone, every other tree at rest)       | 11500 |       |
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
import { HALO_GLYPHS, toneRamp, type Glow, type Tone } from '#lib/replay/surface/ascii.js';
import type { AsciiFrame } from '#lib/replay/surface/beat.js';
import { AsciiScene, type Layer, type PutOptions } from '#lib/replay/surface/scene.js';
import { AsciiSprite, type Drawable } from '#lib/replay/surface/sprite.js';
import { easeIn, easeInOut, easeOut } from '#lib/replay/motion/motion.js';

export const cols = 72;
export const rows = 18;
export const PERIOD = 24000;
/** The diamond held on the map, gold, every other tree back at rest. */
export const STILL = 11500;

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
// A blank column inside each side edge leaves the outer trees' halos room; the sheet covers the far
// trunk that stood beside its right edge.
const SHEET = { x: 29, y: 3, w: 23, h: 11 };
const LATTICE = { x: SHEET.x + 3, y: SHEET.y + 1, dx: 4, dy: 2, n: 5 };
const point = (i: number, j: number) => ({ x: LATTICE.x + i * LATTICE.dx, y: LATTICE.y + j * LATTICE.dy });
const isTree = (i: number, j: number) => i % 2 === 0 && j % 2 === 0;
const sheetRows = [
	'.' + '-'.repeat(SHEET.w - 2) + '.',
	...Array.from({ length: SHEET.h - 2 }, () => '|' + ' '.repeat(SHEET.w - 2) + '|'),
	"'" + '-'.repeat(SHEET.w - 2) + "'"
];

/** The square's corners, clockwise from the top left, and where each slides to: the next edge's midpoint. */
const CORNERS = [point(0, 0), point(4, 0), point(4, 4), point(0, 4)];
const MIDS = [point(2, 0), point(4, 2), point(2, 4), point(0, 2)];
const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;
const MID_KEYS = new Set(MIDS.map(key));
const TREES = Array.from({ length: LATTICE.n * LATTICE.n }, (_, n) => ({ i: n % LATTICE.n, j: Math.floor(n / LATTICE.n) }))
	.filter(({ i, j }) => isTree(i, j))
	.map(({ i, j }) => point(i, j));

// The cast. You hold the map and lean with it when it is tapped; the guide Elf points; the jar Elf bottles the drips.
const YOU = new AsciiSprite(
	{ hold: ['| |', '\\O/', ' | ', '/ \\'], jolt: ['\\ \\', '\\O/', ' | ', '/ \\'] },
	{ tone: 'ice', glyphs: { O: 'text' }, solid: true }
);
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
		// The arm reaches up and right; its hand sits under the carried jar's left side.
		lean: [' ^ / ', ' o/  ', '/|   ', '/ \\  '],
		// The arm straight out, holding the jar's side as it goes into or comes out of the basket.
		lower: [' ^   ', ' o__ ', '/|   ', '/ \\  '],
		// Let go: the jar rests in the basket's mouth, the arm drawn back against the body.
		release: [' ^   ', ' o   ', '/|   ', '/ \\  ']
	},
	// The body is solid; the reaching arm hides nothing beside it.
	{ tone: 'cool', glyphs: { '^': 'hot', o: 'text' }, masks: Object.fromEntries(['hold', 'lean', 'lower', 'release'].map((p) => [p, ['###', '###', '###', '###']])) }
);
const WORKER_X = 58;
/** The jar: lid row over body row. Held overhead, its body sits on the row above the worker's hat. */
const JAR_HELD = { x: WORKER_X, y: FLOOR_Y - 2 };
const JAR_AWAY = { x: 62, y: JAR_HELD.y };
/** The basket of full jars at the worker's side; its mouth is the three cells under `JAR_AWAY`. */
const BASKET = { x: 61, y: 16 };
/** The jar's lid row once it has sunk behind the basket's front and bottom, out of sight. */
const JAR_SUNK = BASKET.y + 1;
/** The near tree: canopy, a trunk down to the forest floor, and the branch whose tip drips. */
const TREE = { x: 65, trunk: 67 };
const DRIP = { x: JAR_HELD.x + 1, top: 6, bottom: JAR_HELD.y + 1 };

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const phase = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** The far trees every 6 columns; none where the near tree stands. Their trunks end higher up: farther away. */
const FAR = Array.from({ length: 12 }, (_, i) => 3 + 6 * i).filter((x) => x < TREE.x - 2);
const FAR_FOOT = 11;

/**
 * Fog bands: a pattern per band that drifts right by its own length each loop, so the loop has no seam.
 * A space is clear air; the mist thickens (`·`) and thins (`.`) along it. No dashes, which would read as
 * the map's lines running on past the sheet.
 */
const FOG = [
	{ y: 4, pattern: ' .· .·· ·. ··.· .    .  · .··. · .     ', laps: 1 },
	{ y: 9, pattern: '· .·· ·.   . · .· ··.  · .     .· ·· . ', laps: 1 }
];

const DROPS = [14500, 15800, 17100];
/** A drop: swells on the tip, then falls under gravity into the open jar and splashes. */
const DROP = { swell: 350, fall: 350, splash: 150 };
const LID = { start: 18000, shut: 18150, twist: 18250, back: 18350, end: 18500 };
const JAR_GLOW = { start: 18500, end: 19200 };
const JAR_OUT = { right: 19400, down: 19900, gone: 20400 };
const JAR_IN = { up: 20400, left: 20700, end: 21000 };
/** The tap: the sheet is pushed a column left for a moment and springs back. */
const JOLT = { start: 7650, end: 7750 };

/** How full the jar is at `t`: a step per drop that has landed; the jar that comes up out of the basket is empty. */
function fill(t: number) {
	if (t >= JAR_IN.up) return 0;
	return DROPS.filter((d) => t >= d + DROP.swell + DROP.fall).length;
}

type WorkerPose = 'hold' | 'lean' | 'lower' | 'release';

/**
 * Where the jar is (its lid row) and the worker's pose. Carried right overhead with the arm under it,
 * then lowered by its side into the basket's mouth, let go, and it sinks behind the basket's front;
 * the empty one comes back up the same way.
 */
function jar(t: number): { x: number; y: number; pose: WorkerPose } {
	if (t < JAR_OUT.right || t >= JAR_IN.end) return { ...JAR_HELD, pose: 'hold' };
	if (t < JAR_OUT.down) {
		const x = lerp(JAR_HELD.x, JAR_AWAY.x, easeInOut(phase(t, JAR_OUT.right, JAR_OUT.down)));
		return { x, y: JAR_HELD.y, pose: x > JAR_HELD.x + 0.5 ? 'lean' : 'hold' };
	}
	if (t < JAR_OUT.gone) {
		const y = lerp(JAR_HELD.y, JAR_SUNK, easeInOut(phase(t, JAR_OUT.down, JAR_OUT.gone)));
		const row = Math.round(y);
		return { x: JAR_AWAY.x, y, pose: row <= JAR_HELD.y + 1 ? 'lean' : row === JAR_HELD.y + 2 ? 'lower' : 'release' };
	}
	if (t < JAR_IN.left) {
		const y = lerp(JAR_SUNK, JAR_HELD.y, easeInOut(phase(t, JAR_IN.up, JAR_IN.left)));
		return { x: JAR_AWAY.x, y, pose: Math.round(y) <= JAR_HELD.y + 1 ? 'lean' : 'lower' };
	}
	const x = lerp(JAR_AWAY.x, JAR_HELD.x, easeInOut(phase(t, JAR_IN.left, JAR_IN.end)));
	return { x, y: JAR_HELD.y, pose: x > JAR_HELD.x + 0.5 ? 'lean' : 'hold' };
}

/** The lid: open upright on its right hinge, swinging shut, then twisted one column and back. */
function lid(t: number): { row: string; dx: number } {
	if (t >= JAR_IN.up || t < LID.start) return { row: '  |', dx: 0 };
	if (t < LID.shut) return { row: '  \\', dx: 0 };
	if (t >= LID.twist && t < LID.back) return { row: '___', dx: -1 };
	return { row: '___', dx: 0 };
}

/** How far past the diamond the turn swings before it settles back. */
const OVERSHOOT = 1.15;

/** The square's turn: 0 is the square, 1 the diamond, eased in and out with a small overshoot. */
function turn(t: number) {
	if (t < 7800) return 0;
	if (t < 9400) return OVERSHOOT * easeInOut(phase(t, 7800, 9400));
	return OVERSHOOT - (OVERSHOOT - 1) * easeOut(phase(t, 9400, 9700));
}

/**
 * The turn as drawn. Up to the diamond it is the turn itself. Past it the corners would cross their cell
 * borders at different moments (the top and bottom corners move twice as many columns as the side ones
 * move rows), so the shape would step out and back piece by piece and shiver. Instead the whole overshoot
 * pose is drawn while the swing is past its halfway mark: the shape goes out once and settles once.
 */
function pose(t: number) {
	const u = turn(t);
	if (u <= 1) return u;
	return u - 1 > (OVERSHOOT - 1) / 2 ? OVERSHOOT : 1;
}

/** The square's corners at turn `u`, each slid that far along its edge toward the next edge's midpoint. */
const cornersAt = (u: number) => CORNERS.map((c, i) => ({ x: lerp(c.x, MIDS[i].x, u), y: lerp(c.y, MIDS[i].y, u) }));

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

/**
 * A ghost's glow, a step below warm on the ramp's own rule (a ring one step dimmer than its core): cooler
 * than the diamond's settled trees, yet still haloed, so it reads as where a corner was.
 */
const GHOST: Glow = { tone: 'mid', rings: [{ glyph: HALO_GLYPHS[0], tone: 'dim' }] };
/** When the ghosts cool, as the diamond's trees settle to warm, and when they reach rest. */
const GHOST_COOL = 10000;
const GHOST_REST = 10800;

function treeGlow(t: number, p: { x: number; y: number }): Glow {
	const k = key(p);
	const fadeOut = (level: number) => (t < 12700 ? level : lerp(level, REST, phase(t, 12700, 13500)));
	const c = CORNERS.findIndex((q) => key(q) === k);
	if (c >= 0) {
		// Lit with the square; once its corner has slid away the tree keeps the glow, halo and all, as a
		// ghost of where it was, and steps down the ramp to rest while the diamond holds: from warm to the
		// cooler ghost glow as the diamond settles, then to rest.
		if (t < 7800) return toneRamp(lightUp(t, 2600 + c * 200));
		return t < GHOST_COOL ? toneRamp(SETTLE) : t < GHOST_REST ? GHOST : toneRamp(REST);
	}
	if (MID_KEYS.has(k)) return toneRamp(fadeOut(t < 9400 ? REST : lightUp(t, 9400, 300)));
	return toneRamp(REST);
}

type Cell = { x: number; y: number; glyph: string };

/**
 * The cells of the edge from `a` to `b`, both ends left out, each with its glyph, as one continuous line.
 * A steep edge (the diamond's style) takes one cell a row: a slant where it steps sideways, a `|` where it
 * goes straight down. A flat one takes one cell a column, its glyph set by where the line crosses that
 * cell, top to bottom `'`, `-`, `_`, so a nearly flat edge reads as one smooth slope (`--__''--__`) rather
 * than flat runs joined by steps.
 */
function edge(a: { x: number; y: number }, b: { x: number; y: number }, steep: boolean): Cell[] {
	const cells: Cell[] = [];
	if (!steep) {
		const [p, q] = a.x <= b.x ? [a, b] : [b, a];
		for (let x = Math.round(p.x) + 1; x < Math.round(q.x); x++) {
			const y = p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x);
			const row = Math.round(y);
			const f = y - row;
			cells.push({ x, y: row, glyph: f < -1 / 6 ? "'" : f > 1 / 6 ? '_' : '-' });
		}
		return cells;
	}
	const [p, q] = a.y <= b.y ? [a, b] : [b, a];
	const slope = (q.x - p.x) / (q.y - p.y);
	const glyph = Math.abs(slope) < 0.5 ? '|' : slope > 0 ? '\\' : '/';
	for (let y = Math.round(p.y) + 1; y < Math.round(q.y); y++) cells.push({ x: Math.round(p.x + slope * (y - p.y)), y, glyph });
	return cells;
}

const cellKeys = (cells: Cell[]) => cells.map(key).join(' ');

/**
 * The turn at which the square's flat edges (the top and bottom) take the diamond's style: the first at
 * which that style's cells are already the diamond's own. Each of them is one of the flat style's cells
 * at that moment, so the switch keeps those cells (turning their glyphs to slants) and drops the rest in
 * the same frame, and none of them moves again until the overshoot; no cell blanks and comes back.
 * The side edges are steep from the start.
 */
const U_STEEP = (() => {
	const diamond = cellKeys(edge(MIDS[0], MIDS[1], true));
	for (let n = 0; n <= 1000; n++) {
		const [a, b] = cornersAt(n / 1000);
		if (cellKeys(edge(a, b, true)) === diamond) return n / 1000;
	}
	return 1;
})();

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
	// Fog drifting right between the trunks; it passes behind everything that stands in front, and
	// keeps a column clear either side of the map.
	for (const band of FOG) {
		const n = band.pattern.length;
		const shift = Math.floor(loop * n * band.laps);
		for (let x = 0; x < cols; x++) {
			if (x >= SHEET.x - 1 && x <= SHEET.x + SHEET.w) continue;
			const ch = band.pattern[(((x - shift) % n) + n) % n];
			if (ch !== ' ') scene.put('back', x, band.y, ch, { tone: ch === '·' ? 'line' : 'dim', soft: true });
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

	// The near tree with its long branch; the drips form at the tip. The trunk stands on the floor row.
	scene.put('scenery', TREE.x, 0, ['  /\\  ', ' /  \\ ', '/    \\', "`-||-'"], { tone: 'cool' });
	for (let y = 4; y < rows; y++) scene.put('scenery', TREE.trunk, y, '||', { tone: 'mid' });
	scene.put('scenery', DRIP.x, 5, '_'.repeat(TREE.trunk - DRIP.x), { tone: 'mid' });

	// Everything on the map moves with the sheet, which the tap pushes a column left for a moment.
	const jolted = t >= JOLT.start && t < JOLT.end;
	const mx = jolted ? -1 : 0;
	const onMap = (layer: Layer, x: number, y: number, what: string | Drawable, options?: PutOptions) => scene.put(layer, x + mx, y, what, options);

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
	onMap('scenery', SHEET.x, SHEET.y, { rows: sheetRows, tones: sheetTones, mask: sheetRows.map((r) => '#'.repeat(r.length)) });

	// The map: halos of lit trees (a column either side) under everything else on it, then bare points,
	// lines, trees, corners.
	const glows = new Map<string, Glow>();
	for (const p of TREES) glows.set(key(p), treeGlow(t, p));
	for (const p of TREES) {
		const ring = glows.get(key(p))!.rings[0];
		if (ring) for (const dx of [-1, 1]) onMap('inside', p.x + dx, p.y, ring.glyph, { tone: ring.tone });
	}
	for (let j = 0; j < LATTICE.n; j++)
		for (let i = 0; i < LATTICE.n; i++) if (!isTree(i, j)) onMap('front', point(i, j).x, point(i, j).y, '.', { tone: 'dim' });

	const tone = lineTone(t);
	const u = pose(t);
	const corners = cornersAt(u);
	if (tone) {
		for (let i = 0; i < 4; i++) {
			const [a, b] = [corners[i], corners[(i + 1) % 4]];
			const steep = i % 2 === 1 || u >= U_STEEP;
			const cells = edge(a, b, steep);
			// A line runs through any tree it is drawn through (its own corners, and the midpoints the
			// square's edges start on). Once its drawn cell beside a tree is no longer the tree's cell
			// (a steep line's cell on the tree's row, a flat line's in the tree's column), it passes
			// behind that tree, and the cells beside, above and below the tree are drawn dimmed. That
			// follows the drawn cells alone, so the dimming comes in the very frame the line steps off
			// the tree, never while nothing moves. A tree still beside one of the line's ends (the corner
			// just leaving it, or overshooting it) is where the line starts, not something it passes, so
			// its cells keep their tone and the line keeps its corner.
			const passes = (p: { x: number; y: number }) => {
				const own = cells.find((c) => (steep ? c.y === p.y : c.x === p.x));
				return own !== undefined && key(own) !== key(p) && dist(a, p) > 1.5 && dist(b, p) > 1.5;
			};
			const touches = (c: Cell, p: { x: number; y: number }) =>
				(c.y === p.y && Math.abs(c.x - p.x) <= 1) || (c.x === p.x && Math.abs(c.y - p.y) <= 1);
			const behind = (c: Cell) => TREES.some((p) => touches(c, p) && passes(p));
			// A lit tree's halo is its light in front of the line, so there the halo shows instead.
			const inHalo = (c: Cell) => TREES.some((p) => c.y === p.y && Math.abs(c.x - p.x) === 1 && glows.get(key(p))!.rings.length > 0);
			// While tracing, an edge shows from its start corner up to the beam, which glows hot.
			const share = traced(t, i);
			const ordered = cells.sort((p, q) => dist(p, a) - dist(q, a));
			const shown = t < 4400 ? Math.round(share * (ordered.length + 1)) : ordered.length;
			ordered.slice(0, shown).forEach((c, n) => {
				const beam = t < 4400 && share < 1 && n === shown - 1;
				const back = behind(c);
				if (back && inHalo(c)) return;
				onMap('front', c.x, c.y, c.glyph, { tone: beam ? 'hot' : back ? 'dim' : tone });
			});
		}
	}
	for (const p of TREES) onMap('front', p.x, p.y, 'A', { tone: glows.get(key(p))!.tone });
	// The corners in flight between trees.
	if (tone && t >= 7800 && t < 9700) {
		for (const c of corners) {
			const cell = { x: Math.round(c.x), y: Math.round(c.y) };
			if (!glows.has(key(cell))) onMap('fx', cell.x, cell.y, 'o', { tone: 'hot' });
		}
	}

	// You, holding the map up by its bottom edge, leaning with it when it is tapped.
	scene.put('front', YOU_AT.x, YOU_AT.y, YOU.pose(jolted ? 'jolt' : 'hold'));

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

	// The jar's glow once it is shut starts in the jar: lid and glass brighten to ice, the petrichor to
	// white, with a halo either side, then all settle. Its light is the cool of what it holds.
	const g = Math.min(phase(t, JAR_GLOW.start, JAR_GLOW.start + 200), 1 - phase(t, JAR_GLOW.start + 400, JAR_GLOW.end));
	const glass: Tone = g > 1 / 3 ? 'ice' : 'cool';
	const content: Tone = g > 2 / 3 ? 'text' : 'ice';

	// The jar Elf, the jar and the basket of full jars. The jar is one thing (lid, glass and what is
	// in it), drawn before the basket so the basket's front hides all of it at once.
	const j = jar(t);
	scene.put('front', WORKER_X, FLOOR_Y, WORKER.pose(j.pose));
	const jx = Math.round(j.x);
	const jy = Math.round(j.y);
	const full = fill(t);
	const l = lid(t);
	scene.put('front', jx + l.dx, jy, l.row, { tone: glass });
	scene.put('front', jx, jy + 1, { rows: ['(' + '_.o@'[full] + ')'], tones: [[glass, full > 0 ? content : glass, glass]] });
	scene.put('front', BASKET.x, BASKET.y, ['\\ooo/', ' \\_/ '], { tone: 'mid', mask: ['#####', ' ### '] });
	scene.put('front', BASKET.x + 1, BASKET.y, 'ooo', { tone: 'ice' });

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
	// Like the fog, it passes behind the far trunks.
	const steam = phase(t, 21400, 23400);
	if (steam > 0 && steam < 1) {
		const x = lerp(-4, 18, easeOut(steam));
		const y = lerp(5, 4, easeOut(steam));
		const puff = steam < 0.2 ? '(o)' : steam < 0.5 ? '(O)' : steam < 0.8 ? '( )' : '. .';
		const tone: Tone = steam < 0.35 ? 'ice' : steam < 0.7 ? 'mid' : 'dim';
		scene.put('back', x, y, puff, { tone, soft: true });
	}

	return scene.frame();
}

function dist(p: { x: number; y: number }, q: { x: number; y: number }) {
	return Math.hypot(p.x - q.x, p.y - q.y);
}
