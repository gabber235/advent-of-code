/**
 * 2026, day 6, Obscured Airfield: the comic panel. The new runway lighting lies on the tarmac in the
 * fog as one knot of lamps and cable: nine lamps, each a number tag, wired to their neighbours. The
 * ground crew's mitten pulls the knot apart the way the day's code reads it.
 *
 * Idle (part 1): the lamps with fewer than four wires light first, because they are the grid's rim.
 * The mitten drags the four corners out to their slots, the edge lamps follow on their two wires, and
 * the one dark lamp tied in on every side is drawn into the middle as its wires go taut. The light
 * runs in along those wires and the centre lamp flares. A gust tosses the knot back together.
 * Hover (part 2): the square is right, but it may be turned or mirrored. Three marks are painted on
 * the tarmac; the mitten turns the sheet a quarter and flips it top over bottom until lamps 1, 2 and 3
 * sit in their marks (the quarter turn gets two marks right and misses only on the third). Then lamp 6
 * lights where it really belongs, the runway's edge lights come on, and the sheet flips back.
 *
 * The grid is made up for the panel; nothing comes from a puzzle input. Positions are `(x, y)` from
 * lamp 5, y down; a lamp sits 6 columns and 3 rows from its neighbours. Marks: `[1]` at (1,0), `[2]`
 * at (-1,0), `[3]` at (1,-1). A quarter turn clockwise is `(x,y) -> (-y,x)`, the flip `(x,y) ->
 * (x,-y)`, the way back `(x,y) -> (-y,-x)`. Checked by hand, marks in order, stopping at a miss:
 *
 * | try              | `[1]`  | `[2]` | `[3]`                      | ends                         |
 * | S0 `613/754/928` | holds 4 |      |                            | miss on the first mark       |
 * | S1 `976/251/843` | 1      | 2     | holds 6, 3 right under it  | miss on the third, near miss |
 * | T  `843/251/976` | 1      | 2     | 3                          | holds; 6 lights bottom right |
 *
 * Core: 21 by 14 cells. Rows 2 to 10 hold the lamps (rows 3, 6, 9 at rest, columns 4, 10, 16; the
 * turn's corners reach rows 2 and 10 and columns 2 and 18), row 11 the runway's edge, row 12 its edge
 * lights, rows 0, 1 and 13 fog. Around it the airfield goes on: the control tower looming on the left,
 * fog drifting, the runway and its lights, wet tarmac below.
 *
 * Tones, one job each: dark lamps `dim`, lit lamps `warm` (lamp 3's miss blinks `red`); wires `line`
 * slack and `mid` taut; the mitten `text`; the marks `violet`, a wrong one `red`; the edge lights
 * `ice`; the gust `mid`; the tower, runway and fog `line` and `dim`.
 *
 * | idle beat                                                          | ms           |
 * | the knot rests; the wind bows two wires a row and back             | 0 to 500     |
 * | the eight rim lamps light, 90 apart, faint then lit; 5 stays dark  | 500 to 1300  |
 * | four corner pulls, 600 each: the mitten to the lamp (150), a tug a | 1300 to 3700 |
 * |   cell back (100), a drag to its slot on an arc (350); an edge lamp|              |
 * |   glides to its slot 100 after its second corner lands (300)       |              |
 * | the mitten heads home; lamp 5 is drawn to the middle (from 3950)   | 3700 to 4300 |
 * | a spark runs in along each of 5's four wires                       | 4300 to 5100 |
 * | lamp 5 flares, holds (`STILL`), settles to lit                     | 5100 to 6700 |
 * | the lamps step down, 5 last                                        | 6700 to 7300 |
 * | a gust crosses right to left with the fog and tosses the lamps back | 7300 to 8500 |
 * |   in the reverse of the build (centre, edges, corners), 100 apart, |              |
 * |   each on an arc (350, ease in)                                    |              |
 * | rest                                                               | 8500 to 8800 |
 *
 * | hover beat                                                         | ms            |
 * | the three marks are typed on, 120 apart                            | 0 to 400      |
 * | try S0: `[1]` holds 4 and turns red                                | 400 to 1150   |
 * | the mitten reaches lamp 6 (180), tugs back (120), turns the sheet  | 1150 to 2350  |
 * |   a quarter (900)                                                  |               |
 * | try S1: `[1]`, `[2]` bright; `[3]` holds 6, red, lamp 3 blinks red | 2350 to 3850  |
 * | the mitten grips the top edge, tugs up, flips it top over bottom   | 3850 to 5050  |
 * | try T: the marks step to bright 300 apart, then flare together     | 5050 to 6350  |
 * | lamp 6 flares at the bottom right, holds (`HOVER_STILL` 7050)      | 6350 to 7750  |
 * | the runway's edge lights come on outward, 80 apart                 | 7750 to 8550  |
 * | lights step down, the marks wipe                                   | 8550 to 8950  |
 * | the mitten grips lamp 4 and flips the sheet corner over corner     | 8950 to 10150 |
 * |   back to S0 (4 rides clear of the axis, so the mitten never      |               |
 * |   covers a lamp)                                                   |               |
 * | rest                                                               | 10150 to 10400 |
 *
 * A flip turns the sheet over about an axis through lamp 5: each lamp's distance from the axis scales
 * by the cosine, easing in to edge on and out of it; edge on, the sheet is drawn as its edge for
 * 150 ms with the lamps on the axis still on it. Digits never mirror.
 */
import { Beats, Canvas, asciiLine, lerp, place, quadIn, quadInOut, scroll, within, wrap, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 14 };

/** Lamp 5's cell in the core, and the spacing of the grid. */
const CX = 10;
const CY = 6;
const SX = 6;
const SY = 3;

interface V {
	x: number;
	y: number;
}

/** The sheet as idle lays it out (S0), in grid units from lamp 5. */
const S0: Record<number, V> = {
	6: { x: -1, y: -1 },
	1: { x: 0, y: -1 },
	3: { x: 1, y: -1 },
	7: { x: -1, y: 0 },
	5: { x: 0, y: 0 },
	4: { x: 1, y: 0 },
	9: { x: -1, y: 1 },
	2: { x: 0, y: 1 },
	8: { x: 1, y: 1 }
};
const LAMPS = [6, 1, 3, 7, 5, 4, 9, 2, 8];
/** The wires: every pair of lamps side by side in the square. */
const WIRES: [number, number][] = [];
for (const a of LAMPS)
	for (const b of LAMPS) if (a < b && Math.abs(S0[a].x - S0[b].x) + Math.abs(S0[a].y - S0[b].y) === 1) WIRES.push([a, b]);

/** A grid point's cell in the core. */
const cellOf = (p: V): V => ({ x: CX + p.x * SX, y: CY + p.y * SY });
const SLOT: Record<number, V> = Object.fromEntries(LAMPS.map((n) => [n, cellOf(S0[n])]));

/** Where each lamp lies in the knot, in core cells; every corner rests 6 columns or more from its slot. */
const KNOT: Record<number, V> = {
	6: { x: 13, y: 9 },
	1: { x: 6, y: 2 },
	3: { x: 5, y: 8 },
	7: { x: 2, y: 9 },
	5: { x: 13, y: 5 },
	4: { x: 11, y: 10 },
	9: { x: 15, y: 4 },
	2: { x: 3, y: 5 },
	8: { x: 8, y: 7 }
};

/** Glow levels for `Canvas.light`, one per step. */
const FAINT = 0.2;
const LIT = 0.5;
const BRIGHT = 0.9;
const FLARE = 1.2;

// ---- Idle ----

type IdleBeat = { kind: 'rattle' | 'light' | 'pulls' | 'centre' | 'spark' | 'flare' | 'down' | 'gust' | 'rest' };
const idle = new Beats<IdleBeat>();
const RATTLE_AT = idle.push(500, { kind: 'rattle' });
const LIGHT_AT = idle.push(800, { kind: 'light' });
const PULLS_AT = idle.push(2400, { kind: 'pulls' });
const CENTRE_AT = idle.push(600, { kind: 'centre' });
const SPARK_AT = idle.push(800, { kind: 'spark' });
const FLARE_AT = idle.hold(1600, { kind: 'flare' });
const DOWN_AT = idle.push(600, { kind: 'down' });
const GUST_AT = idle.push(1200, { kind: 'gust' });
idle.push(300, { kind: 'rest' });

export const PERIOD = idle.length;
/** At rest: the square laid out, its rim lit, lamp 5 flaring in the middle. */
export const STILL = idle.held;

const PULL = 600;
const TRAVEL = 150;
const TUG = 100;
const DRAG = PULL - TRAVEL - TUG;
const GLIDE = 300;
/** The corners in the order the mitten pulls them, clockwise from the top left. */
const CORNERS = [6, 3, 8, 9];
const pullAt = (i: number) => PULLS_AT + i * PULL;
/** Each edge lamp glides 100 ms after the later of its two corners lands. */
const GLIDE_AT: Record<number, number> = { 1: pullAt(2) + 100, 4: pullAt(3) + 100, 2: pullAt(4) + 100, 7: pullAt(4) + 100 };
const DRAWN_AT = CENTRE_AT + 250;
const DRAWN = CENTRE_AT + 600 - DRAWN_AT;
/** The rim lamps light left to right as they lie in the knot. */
const RIM = LAMPS.filter((n) => n !== 5).sort((a, b) => KNOT[a].x - KNOT[b].x);
const LIGHT_GAP = 90;
const DOWN_GAP = 50;
/** The lamps step down in the order the eye last saw them: the rim around, then 5. */
const DOWN_ORDER = [6, 1, 3, 4, 8, 2, 9, 7];
const MITTEN_HOME: V = { x: 19, y: 1 };

/** The gust's front, blowing right to left like the fog: from two columns past the core to well past its left edge. */
const GUST_MS = 1100;
const GUST_SPAN = 34;
const GUST_FROM = core.cols + 2;
const frontAt = (t: number) => GUST_FROM - (GUST_SPAN * (t - GUST_AT)) / GUST_MS;
const TOSS = 350;
/** How high each lamp is thrown, in rows (below the line when negative), so none flies through another. */
const TOSS_LIFT: Record<number, number> = { 3: 2.5 };
/**
 * The gust undoes the square in the reverse of the order it was built, so each lamp flies back along
 * a path the knot left clear: the centre first, then the edges, then the corners.
 */
const TOSS_ORDER = [[5], [2, 7], [4], [9], [1], [3], [8], [6]];
const TOSS_GAP = 100;
const tossAt = (n: number) => GUST_AT + 50 + TOSS_ORDER.findIndex((g) => g.includes(n)) * TOSS_GAP;
/** The gust's streaks: a row and how far each trails the front. */
const STREAKS: [number, number][] = [
	[2, 1],
	[3, 6],
	[4, 3],
	[5, 8],
	[6, 0],
	[7, 5],
	[8, 2],
	[9, 7],
	[10, 4]
];

/** One cell back from a drag, the way it came from. */
function tugOf(from: V, to: V): V {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	return { x: -Math.sign(dx), y: Math.abs(dy) * 2 >= Math.abs(dx) ? -Math.sign(dy) : 0 };
}

/** A move on an arc that lifts `lift` rows at its middle. */
function arc(a: V, b: V, k: number, lift: number): V {
	return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - Math.sin(Math.PI * k) * lift };
}

/** A lamp's cell (unrounded) at idle time `t`. */
function idlePos(n: number, t: number): V {
	if (t >= tossAt(n)) return arc(SLOT[n], KNOT[n], quadIn(within(t, tossAt(n), TOSS)), TOSS_LIFT[n] ?? 1.5);
	const c = CORNERS.indexOf(n);
	if (c >= 0) {
		const ps = pullAt(c);
		const tug = tugOf(KNOT[n], SLOT[n]);
		const back = { x: KNOT[n].x + tug.x, y: KNOT[n].y + tug.y };
		if (t < ps + TRAVEL) return KNOT[n];
		if (t < ps + TRAVEL + TUG) return arc(KNOT[n], back, quadInOut(within(t, ps + TRAVEL, TUG)), 0);
		return arc(back, SLOT[n], quadInOut(within(t, ps + TRAVEL + TUG, DRAG)), 1.5);
	}
	if (n === 5) return arc(KNOT[5], SLOT[5], quadInOut(within(t, DRAWN_AT, DRAWN)), 0);
	return arc(KNOT[n], SLOT[n], quadInOut(within(t, GLIDE_AT[n], GLIDE)), 0);
}

/** A lamp's glow level at idle time `t`, 0 when dark. */
function idleLight(n: number, t: number): number {
	if (n === 5) {
		const u = t - SPARK_AT - 800;
		const steps: [number, number][] = [
			[0, FAINT],
			[60, LIT],
			[140, BRIGHT],
			[220, FLARE],
			[1100, BRIGHT],
			[1350, LIT],
			[2000, FAINT],
			[2120, 0]
		];
		let level = 0;
		for (const [at, l] of steps) if (u >= at) level = l;
		return level;
	}
	const on = LIGHT_AT + RIM.indexOf(n) * LIGHT_GAP;
	const off = DOWN_AT + DOWN_ORDER.indexOf(n) * DOWN_GAP;
	if (t < on) return 0;
	if (t < on + 120) return FAINT;
	if (t < off) return LIT;
	if (t < off + 120) return FAINT;
	return 0;
}

/** Where the mitten is at idle time `t`, and whether it grips. */
function idleMitten(t: number): { at: V; grip: boolean } {
	let from = MITTEN_HOME;
	for (let i = 0; i < CORNERS.length; i++) {
		const n = CORNERS[i];
		const ps = pullAt(i);
		const to = { x: KNOT[n].x - 1, y: KNOT[n].y - 1 };
		if (t < ps) return { at: from, grip: false };
		if (t < ps + TRAVEL) return { at: arc(from, to, quadInOut(within(t, ps, TRAVEL)), 0), grip: false };
		if (t < ps + PULL) {
			const p = idlePos(n, t);
			return { at: { x: p.x - 1, y: p.y - 1 }, grip: true };
		}
		from = { x: SLOT[n].x - 1, y: SLOT[n].y - 1 };
	}
	return { at: arc(from, MITTEN_HOME, quadInOut(within(t, CENTRE_AT, 250)), 0), grip: false };
}

// ---- Hover ----

type Move =
	| { kind: 'turn'; from: number; to: number }
	| { kind: 'flip'; normal: V; from: number; to: number };

type HoverBeat = { kind: 'marks' | 'try' | 'move' | 'reveal' | 'lights' | 'back' | 'rest' };
const hover = new Beats<HoverBeat>();
const H_TRAVEL = 180;
const H_TUG = 120;
const SWING = 900;
/** A flip: easing in to edge on, held there, easing out of it. */
const EDGE_HOLD = 150;
const HALF = (SWING - EDGE_HOLD) / 2;
/** The depth scale under which a flipping sheet is drawn as its edge. */
const EDGE_ON = 0.27;
const MOVE_MS = H_TRAVEL + H_TUG + SWING;

const MARKS_AT = hover.push(400, { kind: 'marks' });
const TRY0_AT = hover.push(750, { kind: 'try' });
const TURN_AT = hover.push(MOVE_MS, { kind: 'move' });
const TRY1_AT = hover.push(1500, { kind: 'try' });
const FLIP_AT = hover.push(MOVE_MS, { kind: 'move' });
const TRY2_AT = hover.push(1300, { kind: 'try' });
const REVEAL_AT = hover.hold(1400, { kind: 'reveal' });
const LIGHTS_AT = hover.push(800, { kind: 'lights' });
const BACK_AT = hover.push(400, { kind: 'back' });
const UNFLIP_AT = hover.push(MOVE_MS, { kind: 'move' });
hover.push(250, { kind: 'rest' });

export const HOVER = hover.length;
/** Under reduced motion, hovered: the sheet the right way round, all three marks bright, lamp 6 lit. */
export const HOVER_STILL = hover.held;

const DIAGONAL = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
/**
 * The moves, each started by the mitten: the lamp it grips, the cell beside that lamp it holds from
 * (outside the sheet, so it never covers the lamps on a flip's axis), and the sheet's change.
 */
const MOVES: { at: number; grip: number; hand: V; move: Move }[] = [
	{ at: TURN_AT, grip: 6, hand: { x: -1, y: -1 }, move: { kind: 'turn', from: -8, to: 90 } },
	{ at: FLIP_AT, grip: 7, hand: { x: -1, y: -1 }, move: { kind: 'flip', normal: { x: 0, y: 1 }, from: 0, to: 1 } },
	{ at: UNFLIP_AT, grip: 4, hand: { x: -1, y: -1 }, move: { kind: 'flip', normal: DIAGONAL, from: 0, to: 1 } }
];

const rotate = (p: V, deg: number): V => {
	const a = (deg * Math.PI) / 180;
	return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) };
};

/** A flip's pose: the cosine the sheet's depth scales by, and how far the gripped side is lifted. */
function flipPose(u: number): { cos: number; lift: number } {
	const angle = u < HALF ? (Math.PI / 2) * quadInOut(u / HALF) : u < HALF + EDGE_HOLD ? Math.PI / 2 : Math.PI / 2 + (Math.PI / 2) * quadInOut((u - HALF - EDGE_HOLD) / HALF);
	return { cos: Math.cos(angle), lift: 0.34 * Math.max(0, 1 - angle / (Math.PI / 2)) };
}

/**
 * A point turned over: its distance along `normal` scaled by `c`, and by `lift` more on the gripped
 * side (`side`, the sign of the gripped lamp's distance).
 */
function flipPoint(p: V, normal: V, c: number, lift: number, side = -1): V {
	const d = p.x * normal.x + p.y * normal.y;
	const k = d * side > 0 ? c * (1 + lift) : c;
	return { x: p.x + d * (k - 1) * normal.x, y: p.y + d * (k - 1) * normal.y };
}

/** The sheet after a move, rounded back onto the grid. */
function after(sheet: Record<number, V>, move: Move): Record<number, V> {
	return Object.fromEntries(
		LAMPS.map((n) => {
			const p = move.kind === 'turn' ? rotate(sheet[n], move.to) : flipPoint(sheet[n], move.normal, -1, 0);
			return [n, { x: Math.round(p.x), y: Math.round(p.y) }];
		})
	);
}
const SHEETS = [S0];
for (const m of MOVES) SHEETS.push(after(SHEETS.at(-1)!, m.move));

/**
 * The mitten's place at the hover loop's start: above lamp 4 on the right edge, where the last flip
 * (which carries 4 over from the top edge, clear of the axis) leaves it.
 */
const H_HOME: V = { x: SLOT[4].x + MOVES[2].hand.x, y: SLOT[4].y + MOVES[2].hand.y };

interface SheetPose {
	/** Each lamp's place in grid units. */
	at: Record<number, V>;
	/** Edge on: the axis to draw as the sheet's edge, and which lamps sit on it. */
	edge: { from: V; to: V; glyph?: string; on: Set<number> } | null;
	mitten: { at: V; grip: boolean };
}

function hoverSheet(h: number): SheetPose {
	let mitten = { at: H_HOME, grip: false };
	for (let i = 0; i < MOVES.length; i++) {
		const { at, grip, hand, move } = MOVES[i];
		const sheet = SHEETS[i];
		if (h < at) return { at: sheet, edge: null, mitten };
		const target = cellOf(sheet[grip]);
		const hold = { x: target.x + hand.x, y: target.y + hand.y };
		if (h < at + H_TRAVEL) return { at: sheet, edge: null, mitten: { at: arc(mitten.at, hold, quadInOut(within(h, at, H_TRAVEL)), 0), grip: false } };
		if (h < at + MOVE_MS) {
			const u = h - at - H_TRAVEL;
			let pos: Record<number, V>;
			let edge: SheetPose['edge'] = null;
			if (move.kind === 'turn') {
				const deg = u < H_TUG ? move.from * quadInOut(u / H_TUG) : lerp(move.from, move.to, quadInOut((u - H_TUG) / SWING));
				pos = Object.fromEntries(LAMPS.map((n) => [n, rotate(sheet[n], deg)]));
			} else {
				const pose = u < H_TUG ? { cos: 1, lift: 0.34 * quadInOut(u / H_TUG) } : flipPose(u - H_TUG);
				const side = Math.sign(sheet[grip].x * move.normal.x + sheet[grip].y * move.normal.y);
				pos = Object.fromEntries(LAMPS.map((n) => [n, flipPoint(sheet[n], move.normal, pose.cos, pose.lift, side)]));
				// Edge on once the far lamps are within about a cell of the axis, so none crowds the lamps on it.
				if (Math.abs(pose.cos) < EDGE_ON) {
					const on = new Set(LAMPS.filter((n) => Math.abs(sheet[n].x * move.normal.x + sheet[n].y * move.normal.y) < 1e-6));
					const ends = [...on].map((n) => cellOf(sheet[n])).sort((a, b) => a.x - b.x);
					edge = { from: ends[0], to: ends.at(-1)!, glyph: move.normal.x === 0 ? '=' : undefined, on };
				}
			}
			const g = cellOf(pos[grip]);
			return { at: pos, edge, mitten: { at: { x: g.x + hand.x, y: g.y + hand.y }, grip: true } };
		}
		const landed = cellOf(SHEETS[i + 1][grip]);
		mitten = { at: { x: landed.x + hand.x, y: landed.y + hand.y }, grip: false };
	}
	return { at: SHEETS.at(-1)!, edge: null, mitten };
}

/** The painted marks: the lamp each wants, its slot, and the side its number stands on. */
const MARKS = [
	{ lamp: 1, slot: { x: 1, y: 0 }, side: 1 },
	{ lamp: 2, slot: { x: -1, y: 0 }, side: -1 },
	{ lamp: 3, slot: { x: 1, y: -1 }, side: 1 }
];
const TYPE_GAP = 40;
const MARK_GAP = 120;
/** The order the marks' glyphs wipe: the reverse of typing. */
const WIPE_AT = BACK_AT + 60;

type Look = { tone: Tone; glow?: 0 | 1 | 2 | 3 | 4; wrong: boolean };

/** How mark `k` looks at hover time `h`: lit violet, bright when it holds, flaring, or red with an `x`. */
function markLook(k: number, h: number): Look {
	const violet = (glow?: 2 | 3 | 4): Look => ({ tone: 'violet', glow, wrong: false });
	const red: Look = { tone: 'red', wrong: true };
	const flare = TRY2_AT + 1000;
	if (h >= flare && h < flare + 300) return violet(4);
	if (h >= TRY2_AT + 200 + k * 300) return violet(3);
	if (k === 0) {
		if (h >= FLIP_AT) return violet();
		if (h >= TRY1_AT + 200) return violet(3);
		if (h >= TRY0_AT + 250) return red;
	}
	if (k === 1) {
		if (h >= FLIP_AT) return violet();
		if (h >= TRY1_AT + 500) return violet(3);
	}
	if (k === 2 && h >= TRY1_AT + 800) return red;
	return violet();
}

/** Lamp 3's red blink under the third mark, as glow levels over ms into the blink. */
function blinkLevel(u: number): number {
	if (u < 0) return 0;
	if (u < 60) return FAINT;
	if (u < 460) return LIT;
	if (u < 520) return FAINT;
	return 0;
}

/** Lamp 6's light at its true place: up to a flare, held, down to lit, then out as the lights go. */
function revealLevel(h: number): number {
	const u = h - REVEAL_AT;
	if (u < 0) return 0;
	if (h >= BACK_AT + 120) return 0;
	if (h >= BACK_AT) return FAINT;
	if (u < 60) return FAINT;
	if (u < 140) return LIT;
	if (u < 220) return BRIGHT;
	if (u < 1100) return FLARE;
	if (u < 1250) return BRIGHT;
	return LIT;
}

/** The runway edge light `ring` steps out from the grid; the glow level at hover time `h`. */
function edgeLightLevel(ring: number, h: number): number {
	const on = LIGHTS_AT + ring * 80;
	const off = BACK_AT + Math.max(0, 6 - ring) * 30;
	if (h < on) return 0;
	if (h < on + 80) return FAINT;
	if (h < off) return LIT;
	if (h < off + 120) return FAINT;
	return 0;
}

// ---- Drawing ----

/**
 * A wire cell gone for less than `GAP_MS` (four frames) and back stays drawn through the gap; `GAP`
 * are the frame steps looked back and ahead.
 */
const GAP = [16, 32, 48];
const GAP_MS = 64;

/**
 * The wires' cells at idle time `t`, or at hover time `hoverAt`: straight between the lamps' cells,
 * `line` while slack and `mid` once taut; edge on, the sheet's edge instead.
 */
function wireCells(t: number, hoverAt: number | null): { x: number; y: number; ch: string; tone: Tone }[] {
	const out: { x: number; y: number; ch: string; tone: Tone }[] = [];
	const line = (p: V, q: V, tone: Tone, glyph?: string) => {
		for (const c of asciiLine(p, q)) out.push({ x: c.x, y: c.y, ch: glyph ?? c.ch, tone });
	};
	const at = (p: V): V => ({ x: Math.round(p.x), y: Math.round(p.y) });
	if (hoverAt !== null) {
		const pose = hoverSheet(hoverAt);
		if (pose.edge) line(pose.edge.from, pose.edge.to, 'mid', pose.edge.glyph);
		else for (const [a, b] of WIRES) line(at(cellOf(pose.at[a])), at(cellOf(pose.at[b])), 'mid');
		return out;
	}
	const pos = Object.fromEntries(LAMPS.map((n) => [n, idlePos(n, t)]));
	const still = (n: number) => Math.abs(pos[n].x - SLOT[n].x) < 1e-6 && Math.abs(pos[n].y - SLOT[n].y) < 1e-6;
	/** Wires the wind bows at the loop's start: the row their middle is pushed to. */
	const bow = new Map<string, number>();
	if (t >= RATTLE_AT + 100 && t < RATTLE_AT + 300) bow.set('1-6', 1);
	if (t >= RATTLE_AT + 250 && t < RATTLE_AT + 450) bow.set('7-9', -1);
	for (const [a, b] of WIRES) {
		const pa = at(pos[a]);
		const pb = at(pos[b]);
		const tone: Tone = still(a) && still(b) ? 'mid' : 'line';
		const push = bow.get(`${a}-${b}`);
		if (push === undefined) line(pa, pb, tone);
		else {
			const mid = { x: Math.round((pa.x + pb.x) / 2), y: Math.round((pa.y + pb.y) / 2) + push };
			line(pa, mid, tone);
			line(mid, pb, tone);
		}
	}
	return out;
}

const FOG = '--  -   ---  .  -    ';
const TOWER = [' .-----. ', ' |=====| ', " '-._.-' ", '   |:|   ', '   |:|   ', '   |:|   ', '   |:|   ', '   |:|   ', '   |:|   ', '   |:|   ', ' __|:|__ '];

export function frame(t: number, grid: { cols: number; rows: number }, hoverAt: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const set = (x: number, y: number, ch: string, tone: Tone, glow?: 0 | 1 | 2 | 3 | 4) => canvas.set(ox + x, oy + y, ch, tone, glow);
	const at = (p: V): V => ({ x: Math.round(p.x), y: Math.round(p.y) });

	// Fog drifting left on the wind, about a cell per 400 ms, a whole number of lengths per idle loop:
	// across the rows clear of the lamps, and beside the core on the rows between lamp rows.
	const drift = scroll(t, FOG.length, { period: PERIOD, ms: 400 });
	for (let y = 0; y < grid.rows; y++) {
		const rel = y - oy;
		const open = rel < 2 || rel === 13 || rel > core.rows;
		const side = rel === 4 || rel === 8;
		if (!open && !side) continue;
		for (let x = 0; x < grid.cols; x++) {
			if (!open && x >= ox - 1 && x <= ox + core.cols) continue;
			const ch = FOG[wrap(x + drift + rel * 7, FOG.length)];
			if (ch !== ' ') canvas.set(x, y, ch, ch === '.' ? 'dim' : 'line');
		}
	}

	// The control tower looms on the left where the panel has room for it.
	const towerX = ox - TOWER[0].length - 2;
	if (towerX >= -2) canvas.sprite(towerX, oy, TOWER, (ch) => (ch === '=' || ch === ':' ? 'dim' : 'line'));

	// The runway's edge, its row of edge lights, wet tarmac below.
	for (let x = 0; x < grid.cols; x++) {
		canvas.set(x, oy + 11, '_', 'line');
		const k = (x - ox - CX) / 4;
		if (Number.isInteger(k)) {
			const level = hoverAt === null ? 0 : edgeLightLevel(Math.abs(k), hoverAt);
			if (level > 0) canvas.light(x, oy + 12, 'o', level, 'ice');
			else canvas.set(x, oy + 12, 'o', 'dim');
		}
		for (let y = oy + core.rows; y < grid.rows; y++) if (wrap(x * 5 + y * 11, 9) === 0) canvas.set(x, y, '.', 'dim');
	}

	const lamps: Record<number, V> = {};
	const lights: Record<number, { level: number; tone: Tone }> = {};
	let mitten: { at: V; grip: boolean };
	let edge: SheetPose['edge'] = null;

	if (hoverAt === null) {
		// The gust's streaks, behind the lamps, inside the core.
		if (t >= GUST_AT && t < GUST_AT + GUST_MS) {
			const front = frontAt(t);
			STREAKS.forEach(([row, lag], i) => {
				// Each streak is a gust mark and its tail, trailing behind it to the right.
				const x = Math.round(front + lag);
				const [head, tail] = i % 2 ? [',', "'"] : ["'", ','];
				if (x >= 0 && x < core.cols) set(x, row, head, 'mid');
				if (x + 1 >= 0 && x + 1 < core.cols) set(x + 1, row, tail, 'dim');
			});
		}
		for (const n of LAMPS) {
			lamps[n] = idlePos(n, t);
			lights[n] = { level: idleLight(n, t), tone: 'warm' };
		}
		mitten = idleMitten(t);
	} else {
		const pose = hoverSheet(hoverAt);
		for (const n of LAMPS) {
			lamps[n] = cellOf(pose.at[n]);
			lights[n] = { level: n === 5 ? LIT : 0, tone: 'warm' };
		}
		lights[3] = { level: blinkLevel(hoverAt - TRY1_AT - 800), tone: 'red' };
		if (hoverAt >= REVEAL_AT) lights[6] = { level: revealLevel(hoverAt), tone: 'warm' };
		mitten = pose.mitten;
		edge = pose.edge;
	}

	// The wires, straight between the lamps' cells; edge on, the sheet's edge instead. As a wire's ends
	// step from cell to cell its raster shifts, and a cell can drop out for a frame or two and come back
	// as the next step lands. Such a cell stays drawn through the gap, so a wire never blinks.
	const wiresAt = (lag: number) => (hoverAt === null ? wireCells(wrap(t + lag, PERIOD), null) : wireCells(t, wrap(hoverAt + lag, HOVER)));
	const key = (c: { x: number; y: number; ch: string }) => `${c.x},${c.y},${c.ch}`;
	const ahead = GAP.map((lag) => new Set(wiresAt(lag).map(key)));
	GAP.forEach((back, i) => {
		for (const c of wiresAt(-back)) if (ahead.some((cells, j) => GAP[i] + GAP[j] <= GAP_MS && cells.has(key(c)))) set(c.x, c.y, c.ch, c.tone);
	});
	for (const c of wiresAt(0)) set(c.x, c.y, c.ch, c.tone);

	// Idle's spark: a `*` running in along each of lamp 5's wires from the rim.
	if (hoverAt === null && t >= SPARK_AT && t < SPARK_AT + 800) {
		for (const e of [1, 7, 4, 2]) {
			const path = asciiLine(SLOT[e], SLOT[5]).slice(1, -1);
			const i = Math.min(path.length - 1, Math.floor(((t - SPARK_AT) / 800) * path.length));
			set(path[i].x, path[i].y, '*', 'warm');
		}
	}

	// The painted marks, typed on and wiped off glyph by glyph.
	if (hoverAt !== null) {
		const glyphs: { x: number; y: number; ch: string; k: number; i: number }[] = [];
		MARKS.forEach((m, k) => {
			const c = cellOf(m.slot);
			const look = markLook(k, hoverAt);
			glyphs.push(
				{ x: c.x - 1, y: c.y, ch: '[', k, i: 0 },
				{ x: c.x + 1, y: c.y, ch: ']', k, i: 1 },
				{ x: c.x + 3 * m.side, y: c.y, ch: look.wrong ? 'x' : String(m.lamp), k, i: 2 }
			);
		});
		glyphs.forEach((g, order) => {
			const typed = MARKS_AT + 40 + g.k * MARK_GAP + g.i * TYPE_GAP;
			const wiped = WIPE_AT + (glyphs.length - 1 - order) * TYPE_GAP;
			if (hoverAt < typed || hoverAt >= wiped) return;
			const look = markLook(g.k, hoverAt);
			set(g.x, g.y, g.ch, look.tone, look.glow);
		});
	}

	// The lamps: dark tags in `dim`, lit ones glowing; edge on, only the ones on the axis show.
	for (const n of LAMPS) {
		if (edge && !edge.on.has(n)) continue;
		const p = at(lamps[n]);
		const { level, tone } = lights[n];
		if (level > 0) canvas.light(ox + p.x, oy + p.y, String(n), level, tone);
		else set(p.x, p.y, String(n), 'dim');
	}

	// The ground crew's mitten: `V` on its way, `w` gripping a lamp.
	const m = at(mitten.at);
	set(m.x, m.y, mitten.grip ? 'w' : 'V', 'text');

	return canvas.frame();
}
