/**
 * 2026, day 8, Word Pass: the comic panel. A station in a mountain pass: a heavy gate in the rock on
 * the left, the warden's booth on the right with his face, a lamp and the word slot under it. Below
 * them a ribbon of letters grows from the seed `snow`, the way the day's code grows its word.
 *
 * Idle (part 1): a bracket (`,---.`) slides one place along the ribbon and stretches one letter wider;
 * the Elf's mitten lifts a copy of the letters under it, carries it to the tail, flips it end for end
 * (edge on as `---` in between) and drops it on. Step 3 ends far short of the marks (`^^^`, the spot),
 * step 4 two letters short of them (the marks blink red), step 5 lands on them: `sno` flares, the
 * mitten pushes a copy up into the slot, the lamp lights and the warden nods. Then the ribbon reels
 * back in to `snowson`.
 * Hover (part 2): the warden refuses `sno` (lamp red, the word slides back out); the marks crouch and
 * dive a hundred trillion letters on, and the ribbon unspools below as a fanfold of dim `·`, too long
 * to write (a `:` in the gutter says the far folds are not to scale). The board types the spot's
 * position, 100000000000016. A spark (`?`) follows the first letter back, copy by copy: four far hops
 * up the folds on link beams, the board counting down, then three near hops on the ribbon, the bracket
 * flashing the window each copy came from, until it lands on the seed's `s`. Letters 2 and 3 run their
 * own paths fast to `o` and `n`; `son` goes up into the slot, the lamp lights, the gate swings open on
 * the neutrino hall, faint violet flashes blink inside. The gate shuts and the folds reel up.
 *
 * The example is made up for the panel; nothing comes from a puzzle input. Seed `snow`; step `s` copies
 * positions `s` to `2s - 1`, reversed, onto the end: `snows`, `snowson`, `snowsonswo`,
 * `snowsonswonosw`, `snowsonswonoswwsnos`. The spot is position 16, three letters: `sno`. Moved on by
 * 10^14 (the puzzle's rule, not input) the letters trace back as
 *   1: 100000000000016, 26534440, 12104, 302, 26, 13, 5, 1 (`s`)
 *   2: 100000000000017, 26534439, 12105, 301, 27, 12, 6, 3 (`o`)
 *   3: 100000000000018, 26534438, 12106, 300, 28, 11, 7, 2 (`n`)
 * The fanfold runs right on row 8 (positions 1 to 19 at columns 1 to 19), left on row 9 (20 at column
 * 19 to 38 at column 1), so position 26 sits right under 13: step 7's mirror is the fold itself. Rows
 * 10 to 13 are far folds, not to scale; each far row's letter k sits one column left of letter k - 1,
 * as the positions there run against the row.
 *
 * Core: 21 by 14 cells. Rows 0 to 3 the station (row 3 its floor, with the slot), row 4 the board, row
 * 5 the mitten's lane, row 6 the lifted copy, row 7 the bracket, row 8 the ribbon, row 9 the marks (idle)
 * or the first fold (hover), rows 10 to 13 snow on the ground (idle) or the far folds (hover). Around
 * the core the pass goes on: peaks above with snow falling, rock walls at the sides, rails along the
 * platform, snow on the ground below.
 *
 * Tones, one job each: ribbon `mid`, new tail letters land `warm` and settle; seed `ice`; bracket and
 * lifted copies `violet`; mitten and warden `text`; marks `dim`, `red` on the miss, `warm` on the hit;
 * the word in the slot `warm`; lamp `ice` (accepted) or `red` (refused); the board `cool`; the fanfold
 * `dim`; link beams and the ghosts a spark leaves on the folds (`°`) `mid`, the path's tone; a letter
 * the spark has passed on the ribbon `text`; the spark `hot`; rock, gate, booth `line`, the gate's leaf
 * and the snow `dim`; neutrino flashes `violet`.
 *
 * | idle beat                                                       | ms           |
 * | rest on `snowson`, bracket on step 2's window                   | 0 to 200     |
 * | step 3: slide 250, copy 250, carry 5 cols 400, flip 300, drop 250 | 200 to 1650 |
 * | step 4: the same, carry 7 cols 500                              | 1650 to 3200 |
 * | near miss: the marks and the gap blink red                      | 3200 to 3650 |
 * | step 5: the same, carry 10 cols 600                             | 3650 to 5300 |
 * | hit: the marks turn warm, `sno` flares                          | 5300 to 5700 |
 * | hand in: the mitten pushes a copy of `sno` up into the slot     | 5700 to 6600 |
 * | accepted: the lamp lights ice, the warden nods                  | 6600 to 7000 |
 * | held (`STILL` 7400)                                             | 7000 to 7800 |
 * | rewind: slot clears, tail reels in, bracket steps back a window | 7800 to 8400 |
 *   as each copy is reeled in
 *
 * | hover beat                                                      | ms            |
 * | hand in `sno`                                                   | 0 to 600      |
 * | refused: warden frowns, lamp red, the word slides out and fades | 600 to 1500   |
 * | the marks crouch                                                | 1500 to 1700  |
 * | they dive; the fanfold unspools; the board types the position   | 1700 to 2900  |
 * | four far hops, 500 each: beam, spark runs, board counts down    | 2900 to 4900  |
 * | three near hops, 650 each: the spark lands, the bracket flashes | 4900 to 6850  |
 * | `S` flares in the seed, held (`HOVER_STILL` 7150)               | 6850 to 7450  |
 * | its copy flies up to wait under the slot                        | 7450 to 7700  |
 * | letters 2 and 3 run their paths fast, flare and fly up          | 7700 to 8700  |
 * | the mitten pushes `son` into the slot; the board wipes          | 8700 to 9000  |
 * | accepted: lamp ice, the gate tugs, swings open, flashes inside  | 9000 to 9900  |
 * | the gate shuts, the folds reel up, the slot clears              | 9900 to 10600 |
 */
import { Beats, Canvas, asciiLine, cellArc, clamp01, place, quadInOut, scroll, wrap, type Point, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 14 };

const RIBBON = 'snowsonswonoswwsnos';
const SEED = 4;
const BOARD = 4;
const LANE = 5;
const HELD = 6;
const BRACKET = 7;
const RIB = 8;
const MARKS = 9;
const SLOT_ROW = 3;
/** The slot's first letter column; its brackets sit either side of three letters. */
const SLOT = 15;
const HOME: Point = { x: 10, y: LANE };
const LAMP: Point = { x: 20, y: 1 };
/** The marks under the spot, positions 16 to 18. */
const SPOT = 16;

/** Glow levels for `Canvas.light`, one per step. */
const FAINT = 0.2;
const LIT = 0.5;
const BRIGHT = 0.9;
const FLARE = 1.2;

/** The ribbon's length after step `s`. */
const lengthAfter = (s: number) => SEED + (s * (s + 1)) / 2;
/** Step `s`'s window: positions `s` to `2s - 1`. */
const windowOf = (s: number): [number, number] => [s, 2 * s - 1];
/** The cell over the middle of a run of `n` cells from `x`. */
const middle = (x: number, n: number) => x + Math.floor((n - 1) / 2);

/** The level of the last key at or before `u`, or `before` when none is. */
function keyed(u: number, keys: [number, number][], before = 0): number {
	let level = before;
	for (const [at, l] of keys) if (u >= at) level = l;
	return level;
}

/** The cell `k` (0 to 1) of the way along a path of cells. */
const along = (path: readonly Point[], k: number) => path[Math.round(clamp01(k) * (path.length - 1))];

const hash = (x: number, y: number) => (((x + 101) * 73856093) ^ ((y + 37) * 19349663)) >>> 0;

type SetCell = (x: number, y: number, ch: string, tone: Tone) => void;
type Light = (x: number, y: number, ch: string, level: number, tone: Tone) => void;

// ---- Shared parts ----

interface Station {
	face: string;
	lamp: { level: number; tone: Tone };
	/** The slot's three letters, `_` where empty. */
	slot: string;
	/** The gate's leaf width: 4 shut, down to 1 edge on, 0 swung past into the wall. */
	leaf: number;
	/** Neutrino flashes in the hall: cell and level. */
	flashes: { x: number; y: number; level: number }[];
}

const SHUT: Omit<Station, 'face' | 'lamp' | 'slot'> = { leaf: 4, flashes: [] };

function drawStation(set: SetCell, light: Light, s: Station) {
	// The gate in the rock: the rock's crest, the frame, the leaf on its hinge at column 3.
	[...' _/\\__/\\__'].forEach((ch, x) => ch !== ' ' && set(x, 0, ch, 'line'));
	set(0, 1, '|', 'line');
	set(9, 1, '|', 'line');
	[...'____'].forEach((ch, i) => set(3 + i, 1, ch, 'line'));
	for (const y of [2, 3]) {
		set(0, y, '|', 'line');
		set(2, y, '|', 'line');
		set(7, y, '|', 'line');
		set(9, y, '|', 'line');
	}
	set(1, 3, '_', 'line');
	set(8, 3, '_', 'line');
	for (let i = 0; i < 4; i++) {
		if (i < s.leaf) {
			const edge = i === s.leaf - 1;
			const ch = s.leaf === 1 ? '|' : edge ? ']' : '=';
			set(3 + i, 2, ch, 'dim');
			set(3 + i, 3, ch, 'dim');
		} else set(3 + i, 3, '_', 'line');
	}
	for (const f of s.flashes) if (f.x >= 3 + s.leaf && f.level > 0) light(f.x, f.y, '*', f.level, 'violet');

	// The platform, with the slot under the booth.
	for (let x = 10; x <= 20; x++) set(x, SLOT_ROW, '_', 'line');
	set(SLOT - 1, SLOT_ROW, '[', 'line');
	set(SLOT + 3, SLOT_ROW, ']', 'line');
	[...s.slot].forEach((ch, i) => set(SLOT + i, SLOT_ROW, ch, ch === '_' ? 'line' : 'warm'));

	// The booth: roof, the warden's face, its counter; the lamp beside it.
	[...'._____.'].forEach((ch, i) => set(13 + i, 0, ch, 'line'));
	set(13, 1, '|', 'line');
	set(19, 1, '|', 'line');
	[...s.face].forEach((ch, i) => set(15 + i, 1, ch, 'text'));
	set(13, 2, '|', 'line');
	set(19, 2, '|', 'line');
	for (let x = 14; x <= 18; x++) set(x, 2, '_', 'line');
	if (s.lamp.level > 0) light(LAMP.x, LAMP.y, '*', s.lamp.level, s.lamp.tone);
	else set(LAMP.x, LAMP.y, '*', 'dim');
}

/** Snow lying on the ground, rows 10 to 13 of the core and below it. */
function groundSnow(x: number, y: number): string | null {
	const h = hash(x, y);
	if (h % 13 === 0) return '.';
	if (h % 31 === 1) return '*';
	return null;
}

function drawGround(set: SetCell) {
	for (let y = 10; y < core.rows; y++)
		for (let x = 0; x < core.cols; x++) {
			const ch = groundSnow(x, y);
			if (ch) set(x, y, ch, 'dim');
		}
}

/** The bracket over positions `a` to `b`, its first `shown` cells. */
function drawBracket(set: SetCell, a: number, b: number, shown = Infinity) {
	const n = b - a + 1;
	for (let i = 0; i < Math.min(n, shown); i++) set(a + i, BRACKET, n === 1 ? 'v' : i === 0 ? ',' : i === n - 1 ? '.' : '-', 'violet');
}

/** The bracket moving from one window to another, `k` (0 to 1) of the way, both ends stepping a cell at a time. */
function bracketBetween(from: [number, number], to: [number, number], k: number): [number, number] {
	const e = quadInOut(clamp01(k));
	return [Math.round(from[0] + (to[0] - from[0]) * e), Math.round(from[1] + (to[1] - from[1]) * e)];
}

function drawMitten(set: SetCell, at: Point, grip: boolean) {
	set(at.x, at.y, grip ? 'w' : 'V', 'text');
}

function drawText(set: SetCell, x: number, y: number, text: string, tone: Tone) {
	[...text].forEach((ch, i) => ch !== ' ' && set(x + i, y, ch, tone));
}

/** Cells the mitten walks between two points: along its lane, then down or up a column. */
function walk(points: readonly Point[]): Point[] {
	const cells: Point[] = [{ ...points[0] }];
	for (const p of points.slice(1)) {
		let c = cells[cells.length - 1];
		while (c.x !== p.x || c.y !== p.y) {
			c = { x: c.x + Math.sign(p.x - c.x), y: c.y + Math.sign(p.y - c.y) };
			cells.push(c);
		}
	}
	return cells;
}

// ---- Idle ----

type IdleKind = 'rest' | 'slide' | 'lift' | 'carry' | 'flip' | 'drop' | 'miss' | 'hit' | 'handin' | 'accept' | 'hold' | 'rewind';
const idle = new Beats<{ kind: IdleKind; s: number }>();
const CARRY: Record<number, number> = { 3: 400, 4: 500, 5: 600 };
/** When a dropped copy lands on the ribbon, into its drop beat. */
const LAND = 125;
/** The rewind reels the tail in from `REEL_FROM` ms, a letter every `REEL_MS`. */
const REEL_FROM = 60;
const REEL_MS = 40;
const STEPS = [3, 4, 5];
const AT: Record<number, { slide: number; lift: number; carry: number; flip: number; drop: number }> = {};
idle.push(200, { kind: 'rest', s: 2 });
let I_HIT = 0;
for (const s of STEPS) {
	const slide = idle.push(250, { kind: 'slide', s });
	const lift = idle.push(250, { kind: 'lift', s });
	const carry = idle.push(CARRY[s], { kind: 'carry', s });
	const flip = idle.push(300, { kind: 'flip', s });
	const drop = idle.push(250, { kind: 'drop', s });
	AT[s] = { slide, lift, carry, flip, drop };
	if (s === 4) idle.push(450, { kind: 'miss', s });
	if (s === 5) I_HIT = idle.push(400, { kind: 'hit', s });
}
idle.push(900, { kind: 'handin', s: 5 });
idle.push(400, { kind: 'accept', s: 5 });
idle.hold(800, { kind: 'hold', s: 5 });
idle.push(600, { kind: 'rewind', s: 5 });

export const PERIOD = idle.length;
/** At rest: `sno` handed in, the lamp lit, the warden pleased, the ribbon full and the marks warm. */
export const STILL = idle.held;

/** Where step `s`'s copy lands: the first new position. */
const destOf = (s: number) => lengthAfter(s - 1) + 1;
/** The mitten's cell over step `s`'s window, and over its copy at the tail. */
const overWindow = (s: number) => middle(s, s);
const overDest = (s: number) => middle(destOf(s), s);

/** The hand in, shared by both loops: the mitten gets under the word, it is typed on row 6, then pushed up into the slot. */
interface HandIn {
	/** The mitten's walk under the word. */
	to: Point[];
	/** The mitten's walk home after. */
	back: Point[];
	/** Ms of each part: walk under, type, push (four rows), walk home. */
	walk: number;
	type: number;
	push: number;
	home: number;
}

/** The word's place and the mitten's while the word goes up: rows 6, 5, 4, then the slot. */
function pushAt(u: number, ms: number): { word: Point; mitten: Point } {
	const k = Math.min(3, Math.floor((u / ms) * 4));
	const y = HELD - k;
	const x = k >= 2 ? SLOT : SLOT + 1;
	return { word: { x, y }, mitten: { x: x + 1, y: y + 1 } };
}

/** Draws a hand in `u` ms in; returns whether the word is in the slot yet. */
function drawHandIn(set: SetCell, h: HandIn, u: number, word: string): boolean {
	const typeAt = h.walk;
	const pushStart = typeAt + h.type;
	const homeAt = pushStart + h.push;
	if (u < typeAt) {
		drawMitten(set, along(h.to, u / h.walk), false);
		return false;
	}
	if (u < pushStart) {
		const shown = Math.min(word.length, 1 + Math.floor(((u - typeAt) / h.type) * word.length));
		drawText(set, SLOT + 1, HELD, word.slice(0, shown), 'violet');
		drawMitten(set, h.to[h.to.length - 1], true);
		return false;
	}
	if (u < homeAt) {
		const p = pushAt(u - pushStart, h.push);
		const inSlot = p.word.y === SLOT_ROW;
		if (!inSlot) drawText(set, p.word.x, p.word.y, word, 'violet');
		drawMitten(set, p.mitten, !inSlot);
		return inSlot;
	}
	drawMitten(set, along(h.back, quadInOut((u - homeAt) / h.home)), false);
	return true;
}

const IDLE_HANDIN: HandIn = {
	to: walk([{ x: overDest(5), y: LANE }, { x: overDest(5), y: BRACKET }]),
	back: walk([{ x: SLOT + 1, y: BOARD }, { x: SLOT + 1, y: LANE }, HOME]),
	walk: 150,
	type: 150,
	push: 400,
	home: 200
};

function drawIdle(set: SetCell, light: Light, t: number) {
	const { beat, u } = idle.beatAt(t);
	const kind = beat.kind;

	// The ribbon: as long as the copies that have landed, reeling back in at the end.
	let length = lengthAfter(2);
	for (const s of STEPS) if (t >= AT[s].drop + LAND) length = lengthAfter(s);
	if (kind === 'rewind' && u >= REEL_FROM) length = Math.max(lengthAfter(2), lengthAfter(5) - 1 - Math.floor((u - REEL_FROM) / REEL_MS));
	const hitLevel = kind === 'hit' ? keyed(u, [[0, LIT], [60, BRIGHT], [150, FLARE], [280, BRIGHT]]) : null;
	const hitDone = t >= I_HIT + 400 && kind !== 'rewind';
	for (let p = 1; p <= length; p++) {
		const ch = RIBBON[p - 1];
		const s = STEPS.find((q) => p >= destOf(q) && p < destOf(q) + q);
		const landed = s === undefined ? -Infinity : AT[s].drop + LAND;
		const inSpot = p >= SPOT && p < SPOT + 3;
		if (inSpot && hitLevel !== null) light(p, RIB, ch, hitLevel, 'warm');
		else set(p, RIB, ch, p <= SEED ? 'ice' : (inSpot && hitDone) || t - landed < 300 ? 'warm' : 'mid');
	}

	// The marks under the spot: dim, a red blink on the near miss, warm from the hit on.
	let markTone: Tone = 'dim';
	if (kind === 'miss') markTone = u < 30 ? 'mid' : u < 140 ? 'red' : u < 350 ? 'dim' : u < 380 ? 'mid' : 'red';
	if (kind === 'hit') markTone = u < 40 ? 'mid' : 'warm';
	if (t >= I_HIT + 400 && kind !== 'rewind') markTone = 'warm';
	drawText(set, SPOT, MARKS, '^^^', markTone);
	if (markTone === 'red') set(destOf(5), RIB, '_', 'red');

	// The bracket.
	let win = windowOf(2);
	for (const s of STEPS) {
		if (t >= AT[s].slide + 250) win = windowOf(s);
		else if (t >= AT[s].slide) win = bracketBetween(windowOf(s - 1), windowOf(s), (t - AT[s].slide) / 250);
	}
	// In the rewind it steps back a window each time a step's copy has reeled in.
	if (kind === 'rewind')
		for (const s of [5, 4, 3]) {
			const back = REEL_FROM + (lengthAfter(5) - lengthAfter(s - 1) - 1) * REEL_MS;
			if (u >= back) win = bracketBetween(windowOf(s), windowOf(s - 1), (u - back) / 80);
		}
	drawBracket(set, win[0], win[1]);

	// The mitten and the copy it carries.
	let slot = '___';
	if (STEPS.includes(beat.s) && ['slide', 'lift', 'carry', 'flip', 'drop'].includes(kind)) {
		const s = beat.s;
		const text = RIBBON.slice(s - 1, 2 * s - 1);
		const back = [...text].reverse().join('');
		const from = s === 3 ? HOME.x : overDest(s - 1);
		const d = destOf(s) - s;
		if (kind === 'slide') drawMitten(set, { x: Math.round(from + (overWindow(s) - from) * quadInOut(u / 250)), y: LANE }, false);
		if (kind === 'lift') {
			const shown = Math.min(s, 1 + Math.floor((u * s) / 200));
			drawText(set, s, HELD, text.slice(0, shown), 'violet');
			drawMitten(set, { x: overWindow(s), y: LANE }, u >= 200);
		}
		if (kind === 'carry') {
			const dx = Math.round(d * quadInOut(u / CARRY[s]));
			drawText(set, s + dx, HELD, text, 'violet');
			drawMitten(set, { x: overWindow(s) + dx, y: LANE }, true);
		}
		if (kind === 'flip') {
			drawText(set, destOf(s), HELD, u < 100 ? text : u < 200 ? '-'.repeat(s) : back, 'violet');
			drawMitten(set, { x: overDest(s), y: LANE }, true);
		}
		if (kind === 'drop') {
			if (u < LAND) drawText(set, destOf(s), BRACKET, back, 'violet');
			drawMitten(set, { x: overDest(s), y: LANE }, false);
		}
	} else if (kind === 'miss' || kind === 'hit') {
		drawMitten(set, { x: overDest(beat.s), y: LANE }, false);
	} else if (kind === 'handin') {
		if (drawHandIn(set, IDLE_HANDIN, u, 'sno')) slot = 'sno';
	} else {
		drawMitten(set, HOME, false);
		if (kind === 'accept' || kind === 'hold') slot = 'sno';
		if (kind === 'rewind') slot = u < 60 ? 'sno' : u < 120 ? 'sn_' : u < 180 ? 's__' : '___';
	}

	// The warden and the lamp.
	let face = 'o_o';
	let lamp = 0;
	if (kind === 'accept') {
		face = u < 120 ? 'o_o' : u < 220 ? '-_-' : '^_^';
		lamp = keyed(u, [[0, FAINT], [60, LIT], [160, BRIGHT], [300, LIT]]);
	}
	if (kind === 'hold') [face, lamp] = ['^_^', LIT];
	if (kind === 'rewind') lamp = keyed(u, [[0, LIT], [100, FAINT], [200, 0]]);
	drawStation(set, light, { ...SHUT, face, lamp: { level: lamp, tone: 'ice' }, slot });
}

// ---- Hover ----

type HoverKind = 'handin' | 'refuse' | 'crouch' | 'dive' | 'far' | 'near' | 'flare' | 'fly' | 'run' | 'push' | 'accept' | 'reset';
const hover = new Beats<{ kind: HoverKind; k: number }>();
hover.push(600, { kind: 'handin', k: 0 });
hover.push(900, { kind: 'refuse', k: 0 });
hover.push(200, { kind: 'crouch', k: 0 });
const H_DIVE = hover.push(1200, { kind: 'dive', k: 0 });
const H_FAR = [0, 1, 2, 3].map((k) => hover.push(500, { kind: 'far', k }));
const H_NEAR = [0, 1, 2].map((k) => hover.push(650, { kind: 'near', k }));
hover.hold(600, { kind: 'flare', k: 0 });
const H_FLY = hover.push(250, { kind: 'fly', k: 0 });
const H_RUN = hover.push(1000, { kind: 'run', k: 0 });
const H_PUSH = hover.push(300, { kind: 'push', k: 0 });
hover.push(900, { kind: 'accept', k: 0 });
const H_RESET = hover.push(700, { kind: 'reset', k: 0 });

export const HOVER = hover.length;
/** Under reduced motion, hovered: the first letter home, `S` flaring in the seed, its ghosts down the folds. */
export const HOVER_STILL = hover.held;

/** The fanfold's rows below the ribbon: which way each runs, and where its fold glyph sits at its end. */
const FOLDS = [MARKS, 10, 11, 12, 13];
const leftward = (y: number) => (y - RIB) % 2 === 1;
/** Ms each fold takes to unspool in the dive (each faster than the last), and when it starts. */
const UNSPOOL = [360, 270, 200, 130, 90];
const UNSPOOL_AT = UNSPOOL.map((_, i) => 150 + UNSPOOL.slice(0, i).reduce((a, b) => a + b, 0));
/** The reel up at the end, bottom fold first. */
const REEL_AT = 100;
const REEL = 90;

/** Each letter's way back, cell by cell: the far folds 13 to 9, then the ribbon, ending on the seed. */
const FAR_COLS = [18, 7, 16, 9, 13];
const pathOf = (k: number): Point[] => [
	...FOLDS.slice()
		.reverse()
		.map((y, i) => ({ x: FAR_COLS[i] - k, y })),
	{ x: 13 - k, y: RIB },
	{ x: 5 + k, y: RIB },
	{ x: [1, 3, 2][k], y: RIB }
];
const PATHS = [0, 1, 2].map(pathOf);
/** The first letter's position at each stop, for the board. */
const POSITIONS = ['100000000000016', '26534440', '12104', '302', '26', '13', '5', '1'];
/** The window each near hop's letter was copied from: steps 7, 4 and 1. */
const NEAR_WINDOWS = [windowOf(7), windowOf(4), windowOf(1)];
/** When a near hop lands, into its beat: the drop onto the ribbon is quick, the hops along it arc. */
const NEAR_LAND = [150, 300, 300];
const NEAR_ARCS = [null, cellArc(PATHS[0][5], PATHS[0][6], { peak: 6 }), cellArc(PATHS[0][6], PATHS[0][7], { peak: 6 })];
/** Letters 2 and 3 run fast: a hop every `RUN_HOP` ms, letter 3 `RUN_LAG` behind letter 2. */
const RUN_HOP = 90;
const RUN_LAG = 110;
const RUN_FLARE = 100;
/** The tray under the slot, where found letters wait: row 6, one column per letter. */
const tray = (k: number): Point => ({ x: SLOT + 1 + k, y: HELD });
/** A found letter flies from over its seed letter up to the tray, clear of the gate, the board and the mitten. */
const MITTEN_UNDER: Point = { x: SLOT + 2, y: BRACKET };
const flight = (k: number) => {
	const from = { x: PATHS[k][7].x, y: BRACKET };
	const taken = [tray(0), tray(1), MITTEN_UNDER, HOME, { x: 18, y: BOARD }, { x: 19, y: BOARD }];
	return cellArc(from, tray(k), { peak: 4, top: 4, mask: (x, y) => y <= SLOT_ROW || taken.some((c) => c.x === x && c.y === y) });
};
const FLIGHTS = [0, 1, 2].map(flight);
/** Each letter's run: when it starts and when its flight starts and lands, in hover time. */
const RUNS = [0, 1, 2].map((k) => {
	if (k === 0) return { start: H_FAR[0], seed: H_NEAR[2] + NEAR_LAND[2], fly: H_FLY, fly_ms: 250 };
	const start = H_RUN + (k - 1) * RUN_LAG;
	const seed = start + 7 * RUN_HOP;
	const fly = seed + RUN_FLARE;
	return { start, seed, fly, fly_ms: k === 1 ? 170 : 160 };
});

/** When letter `k` leaves stop `i` of its path (Infinity for the seed, which it never leaves). */
function leaveAt(k: number, i: number): number {
	if (i >= 7) return Infinity;
	if (k > 0) return RUNS[k].start + (i + 1) * RUN_HOP;
	if (i < 4) return H_FAR[i] + 200;
	const n = i - 4;
	return H_NEAR[n] + (n === 0 ? NEAR_LAND[0] : 0);
}

/** Where letter `k`'s spark is at hover time `h`, with its glow level, or null when it is not on its way. */
function sparkAt(k: number, h: number): { at: Point; level: number } | null {
	const run = RUNS[k];
	if (h < run.start || h >= run.seed) return null;
	const path = PATHS[k];
	if (k > 0) {
		const i = Math.min(7, Math.floor((h - run.start) / RUN_HOP));
		return { at: path[i], level: LIT };
	}
	for (let i = 0; i < 4; i++) {
		const u = h - H_FAR[i];
		if (u < 0 || u >= 500) continue;
		if (u < 200) return { at: path[i], level: i === 0 && u < 100 ? FAINT : LIT };
		if (u < 350) {
			const cells = asciiLine(path[i], path[i + 1]);
			const ordered = cells[0].x === path[i].x && cells[0].y === path[i].y ? cells : [...cells].reverse();
			return { at: along(ordered, quadInOut((u - 200) / 150)), level: LIT };
		}
		return { at: path[i + 1], level: u < 450 ? BRIGHT : LIT };
	}
	for (let n = 0; n < 3; n++) {
		const u = h - H_NEAR[n];
		if (u < 0 || u >= 650) continue;
		const land = NEAR_LAND[n];
		if (u >= land) return { at: path[5 + n], level: u < land + 150 ? BRIGHT : LIT };
		const arc = NEAR_ARCS[n];
		return { at: arc ? arc.at(quadInOut(u / land)) : path[4 + n], level: LIT };
	}
	return null;
}

/**
 * The board's text at hover time `h`: typed in the dive; at every hop it wipes as the spark leaves and
 * types the new position as it lands, so the board stays blank while the spark is in the air.
 */
function boardAt(h: number): string {
	// The board is right aligned, so it wipes and types from its left: the digits it keeps never move.
	const tail = (text: string, n: number) => (n <= 0 ? '' : text.slice(-Math.min(text.length, n)));
	const typeIn = (text: string, u: number, ms: number) => tail(text, Math.ceil((u / ms) * text.length));
	const swap = (from: string, to: string, leave: number, land: number) => {
		if (h < leave) return from;
		if (h < leave + 60) return tail(from, Math.ceil(from.length * (1 - (h - leave) / 60)));
		return h < land ? '' : typeIn(to, h - land, 90);
	};
	const num = (i: number) => `#${POSITIONS[i]}`;
	if (h < H_DIVE + 200) return '';
	if (h < H_FAR[0] + 200) return typeIn(num(0), h - H_DIVE - 200, 16 * 60);
	for (let i = 0; i < 4; i++) if (h < H_FAR[i] + 500) return swap(num(i), num(i + 1), H_FAR[i] + 200, H_FAR[i] + 350);
	for (let n = 0; n < 3; n++) {
		const next = n < 2 ? H_NEAR[n + 1] : RUNS[1].seed;
		if (h < next) return swap(num(4 + n), num(5 + n), H_NEAR[n], H_NEAR[n] + NEAR_LAND[n]);
	}
	// It wipes as the word goes up, so the word never brushes it.
	if (h < H_PUSH) return h < RUNS[2].seed ? '#3' : '#2';
	return tail('#2', Math.ceil(2 * (1 - (h - H_PUSH) / 60)));
}

/** How many cells of fold `i` show at hover time `h`, and whether its end fold glyph shows. */
function foldShown(i: number, h: number): number {
	if (h >= H_DIVE && h < H_DIVE + 1200) return Math.max(0, Math.min(20, Math.ceil(((h - H_DIVE - UNSPOOL_AT[i]) / UNSPOOL[i]) * 20)));
	if (h < H_DIVE) return 0;
	if (h < H_RESET) return 20;
	const start = REEL_AT + (FOLDS.length - 1 - i) * REEL;
	return Math.max(0, Math.min(20, Math.ceil((1 - (h - H_RESET - start) / REEL) * 20)));
}

/** The cells of fold `i` in drawing order: its 19 cells from where it starts, then its fold glyph. */
function foldCells(i: number): { x: number; ch: string }[] {
	const y = FOLDS[i];
	const cells = Array.from({ length: 19 }, (_, j) => ({ x: leftward(y) ? 19 - j : 1 + j, ch: '·' }));
	cells.push(leftward(y) ? { x: 0, ch: '(' } : { x: 20, ch: ')' });
	return cells;
}

const HOVER_HANDIN: HandIn = {
	to: walk([HOME, { x: 14, y: LANE }, { x: SLOT + 2, y: BRACKET }]),
	back: walk([{ x: SLOT + 1, y: BOARD }, { x: SLOT + 1, y: LANE }, HOME]),
	walk: 150,
	type: 100,
	push: 240,
	home: 110
};
/** The mitten's walk under the tray while letters 2 and 3 run, and home again after the push. */
const TO_TRAY = walk([HOME, { x: 13, y: LANE }, { x: 15, y: HELD }, MITTEN_UNDER]);
const FROM_SLOT = walk([{ x: SLOT + 1, y: BOARD }, { x: SLOT + 1, y: LANE }, HOME]);

/** Neutrino flashes in the hall once the gate is open: cell, and when each starts into the accept beat. */
const FLASHES: [number, number, number][] = [
	[5, 2, 380],
	[4, 3, 500],
	[6, 3, 610],
	[5, 2, 720],
	[4, 2, 800]
];

function drawHover(set: SetCell, light: Light, h: number) {
	const { beat, u } = hover.beatAt(h);
	const kind = beat.kind;

	// The far folds, drawn first so beams, ghosts and sparks sit on them.
	FOLDS.forEach((y, i) => {
		const shown = foldShown(i, h);
		if (y !== MARKS && shown > 0 && i === 1) set(0, y, ':', 'dim');
		foldCells(i)
			.slice(0, shown)
			.forEach((c) => set(c.x, y, c.ch, 'dim'));
	});
	if (h >= H_DIVE + UNSPOOL_AT[0] && foldShown(0, h) > 0) set(20, RIB, ')', 'dim');
	const foldUp = (p: Point) => {
		const i = FOLDS.indexOf(p.y);
		if (i < 0) return true;
		const shown = foldShown(i, h);
		const j = foldCells(i).findIndex((c) => c.x === p.x);
		return j >= 0 && j < shown;
	};

	// The ribbon, full; a letter a spark has passed shows `text` until the reset.
	const passed = new Set<number>();
	for (let k = 0; k < 3; k++)
		PATHS[k].forEach((p, i) => {
			if (p.y === RIB && i < 7 && h >= leaveAt(k, i) && h < H_RESET) passed.add(p.x);
		});
	for (let p = 1; p <= RIBBON.length; p++) set(p, RIB, RIBBON[p - 1], p <= SEED ? 'ice' : passed.has(p) ? 'text' : 'mid');

	// Ghosts where a spark has been on the folds.
	for (let k = 0; k < 3; k++)
		PATHS[k].forEach((p, i) => {
			if (p.y !== RIB && h >= leaveAt(k, i) && foldUp(p)) set(p.x, p.y, '°', 'mid');
		});

	// The marks: crouch, dive to the far spot, wait there for their sparks; back under the ribbon at the end.
	if (h < H_DIVE) {
		const crouch = kind === 'crouch';
		drawText(set, SPOT, MARKS, crouch && u >= 60 ? '---' : '^^^', crouch ? 'mid' : 'dim');
	} else if (kind === 'dive' && u < 240) {
		drawText(set, SPOT, 10 + Math.floor(u / 60), 'vvv', 'mid');
	} else if (h < H_RESET) {
		for (let k = 0; k < 3; k++) if (h < RUNS[k].start) set(PATHS[k][0].x, PATHS[k][0].y, '^', 'mid');
	} else if (u >= 560) {
		drawText(set, SPOT, MARKS, '^^^'.slice(0, Math.min(3, 1 + Math.floor((u - 560) / 20))), 'dim');
	}

	// The bracket: on step 5's window at rest, wiped in the dive, flashing each near hop's window.
	if (h < H_DIVE) drawBracket(set, ...windowOf(5));
	else if (kind === 'dive' && u < 150) drawBracket(set, ...windowOf(5), 5 - Math.floor(u / 30));
	else if (kind === 'near') {
		const [a, b] = NEAR_WINDOWS[beat.k];
		const n = b - a + 1;
		const land = NEAR_LAND[beat.k];
		if (u >= land + 50 && u < 530) drawBracket(set, a, b, Math.ceil(((u - land - 50) / 120) * n));
		else if (u >= 530) drawBracket(set, a, b, Math.ceil((1 - (u - 530) / 120) * n));
	} else if (kind === 'reset' && u >= 550) drawBracket(set, ...windowOf(5), Math.ceil((u - 550) / 30));

	// The link beam of a far hop: draws in up to the next fold, then clears from its foot behind the spark.
	if (kind === 'far') {
		const from = PATHS[0][beat.k];
		const to = PATHS[0][beat.k + 1];
		const cells = asciiLine(from, to);
		const ordered = (cells[0].x === from.x && cells[0].y === from.y ? cells : [...cells].reverse()).slice(1, -1);
		const n = ordered.length;
		const lo = u < 350 ? 0 : Math.ceil(((u - 350) / 100) * n);
		const hi = u < 200 ? Math.ceil((u / 200) * n) : n;
		ordered.slice(lo, hi).forEach((c) => set(c.x, c.y, c.ch, 'mid'));
	}

	// The board.
	const board = boardAt(h);
	drawText(set, 20 - board.length, BOARD, board, 'cool');

	// The sparks.
	for (let k = 0; k < 3; k++) {
		const spark = sparkAt(k, h);
		if (spark) light(spark.at.x, spark.at.y, '?', spark.level, 'hot');
	}

	// The seed letters flare as their sparks land, then their copies fly up to the tray and wait there.
	const trayed: number[] = [];
	for (let k = 0; k < 3; k++) {
		const run = RUNS[k];
		const seed = PATHS[k][7];
		const ch = RIBBON[seed.x - 1];
		if (h >= run.seed && h < run.fly) {
			const v = h - run.seed;
			const level = k === 0 ? keyed(v, [[0, LIT], [60, BRIGHT], [150, FLARE], [250, BRIGHT]]) : keyed(v, [[0, LIT], [40, BRIGHT]]);
			light(seed.x, seed.y, ch.toUpperCase(), level, 'ice');
		}
		if (h >= run.fly && h < run.fly + run.fly_ms) {
			const c = FLIGHTS[k].at((h - run.fly) / run.fly_ms);
			set(c.x, c.y, ch, 'violet');
		}
		if (h >= run.fly + run.fly_ms && h < H_PUSH) trayed.push(k);
	}
	trayed.forEach((k) => set(tray(k).x, tray(k).y, RIBBON[PATHS[k][7].x - 1], 'violet'));

	// The mitten and the hand ins.
	let slot = '___';
	if (kind === 'handin') {
		if (drawHandIn(set, HOVER_HANDIN, u, 'sno')) slot = 'sno';
	} else if (kind === 'refuse') {
		if (u < 250) slot = 'sno';
		else if (u < 450) drawText(set, SLOT, u < 350 ? BOARD : LANE, 'sno', 'warm');
		else if (u < 750) drawText(set, SLOT, LANE, 'sno', u < 600 ? 'mid' : 'dim');
		drawMitten(set, HOME, false);
	} else if (kind === 'run') {
		drawMitten(set, u < 300 ? HOME : along(TO_TRAY, quadInOut((u - 300) / 300)), false);
	} else if (kind === 'push') {
		const p = pushAt(u, 300);
		if (p.word.y === SLOT_ROW) slot = 'son';
		else drawText(set, p.word.x, p.word.y, 'son', 'violet');
		drawMitten(set, p.mitten, p.word.y !== SLOT_ROW);
	} else if (kind === 'accept') {
		slot = 'son';
		drawMitten(set, u < 250 ? along(FROM_SLOT, quadInOut(u / 250)) : HOME, false);
	} else if (kind === 'reset') {
		slot = u < 60 ? 'son' : u < 120 ? 'so_' : u < 180 ? 's__' : '___';
		drawMitten(set, HOME, false);
	} else drawMitten(set, HOME, false);

	// The warden, the lamp and the gate.
	let face = 'o_o';
	let lamp = { level: 0, tone: 'ice' as Tone };
	let leaf = 4;
	const flashes: Station['flashes'] = [];
	if (kind === 'refuse') {
		face = u >= 50 && u < 850 ? '>_<' : 'o_o';
		lamp = { level: keyed(u, [[0, FAINT], [50, LIT], [120, BRIGHT], [300, LIT], [700, FAINT], [850, 0]]), tone: 'red' };
	}
	if (kind === 'accept') {
		face = u < 100 ? '-_-' : '^_^';
		lamp = { level: keyed(u, [[0, FAINT], [60, LIT], [140, BRIGHT], [260, LIT]]), tone: 'ice' };
		leaf = u < 150 ? 4 : u < 220 ? 3 : u < 300 ? 4 : u < 380 ? 3 : u < 460 ? 2 : u < 520 ? 1 : u < 600 ? 0 : 1;
		for (const [x, y, at] of FLASHES) {
			const v = u - at;
			if (v >= 0) flashes.push({ x, y, level: keyed(v, [[0, FAINT], [50, LIT], [130, FAINT], [190, 0]]) });
		}
	}
	if (kind === 'reset') {
		lamp = { level: keyed(u, [[0, LIT], [100, FAINT], [250, 0]]), tone: 'ice' };
		leaf = u < 60 ? 1 : u < 130 ? 2 : u < 200 ? 3 : 4;
	}
	drawStation(set, light, { face, lamp, slot, leaf, flashes });
}

// ---- Around the core ----

/** The pass goes on: peaks with snow falling above, rock walls at the sides, the rails, snow below. */
function scenery(canvas: Canvas, t: number, ox: number, oy: number) {
	const drift = scroll(t, 7, { period: PERIOD, ms: 380 });
	/** Ridge height above the core, in rows, repeating every 14 columns. */
	const ridge = (x: number) => [0, 1, 2, 3, 2, 1, 1, 2, 3, 4, 3, 2, 1, 0][wrap(x - ox, 14)];
	for (let y = 0; y < canvas.rows; y++)
		for (let x = 0; x < canvas.cols; x++) {
			const cx = x - ox;
			const cy = y - oy;
			const inCore = cx >= 0 && cx < core.cols && cy >= 0 && cy < core.rows;
			if (inCore) continue;
			if (cy < 0) {
				const top = -1 - ridge(x);
				if (cy === top) {
					const l = ridge(x - 1);
					const r = ridge(x + 1);
					const here = ridge(x);
					const ch = here > l && here > r ? '^' : r > here ? '/' : l > here ? '\\' : '_';
					canvas.set(x, y, ch, ch === '^' ? 'dim' : 'line');
				} else if (cy < top && wrap(x, 3) === 0 && wrap(y - drift - (hash(x, 0) % 7), 7) === 0) canvas.set(x, y, hash(x, 1) % 3 ? '.' : '*', 'dim');
			} else if (cy === SLOT_ROW) canvas.set(x, y, '=', 'line');
			else if (cy >= core.rows) {
				const ch = groundSnow(wrap(cx, 40), cy);
				if (ch) canvas.set(x, y, ch, 'dim');
			} else if (cy > SLOT_ROW) {
				// Rock walls: a cliff face beside the core, broken rock beyond, snow on its ledges.
				const out = cx < 0 ? -cx : cx - core.cols + 1;
				const h = hash(cx, cy);
				if (out === 1) canvas.set(x, y, '|', 'line');
				else if (wrap(cy, 4) === 2 && h % 3 !== 0) canvas.set(x, y, '_', 'dim');
				else if (h % 9 === 0) canvas.set(x, y, '/', 'line');
				else if (h % 11 === 1) canvas.set(x, y, '\\', 'line');
			} else if (cy < SLOT_ROW && (cx < 0 ? -cx : cx - core.cols + 1) === 1) canvas.set(x, y, '|', 'line');
		}
}

export function frame(t: number, grid: { cols: number; rows: number }, hoverAt: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	scenery(canvas, t, ox, oy);
	const set: SetCell = (x, y, ch, tone) => canvas.set(ox + x, oy + y, ch, tone);
	const light: Light = (x, y, ch, level, tone) => canvas.light(ox + x, oy + y, ch, level, tone);
	drawGround(set);
	if (hoverAt === null) drawIdle(set, light, t);
	else drawHover(set, light, hoverAt);
	return canvas.frame();
}
