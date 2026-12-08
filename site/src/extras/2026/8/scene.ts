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
 * Hover (part 2): the warden refuses `sno` (lamp red, the slot types it away) and the mitten goes to
 * wait under the slot; the marks crouch and dive into the snow, the ribbon unspools below as a fanfold
 * of dim `·`, too long to write (a `:` in the gutter says the far folds are not to scale), and the
 * marks come up out of its last fold, a hundred trillion letters on. The board types the spot's
 * position, 100000000000016. A spark (`?`) follows the first letter back, copy by copy: four far hops
 * up the folds on link beams, the board ticking down as each lands, then three near hops on the
 * ribbon, the bracket first marking the window each copy came from, the letter it lands on lighting
 * up, until it lands on the seed's `s`. Letters 2 and 3 run the path again faster, side by side up
 * the folds, then one after the other along the ribbon to `o` and `n`; `son` goes up into the slot,
 * the lamp lights, the gate swings open on the neutrino hall, faint violet flashes blink inside. The
 * gate shuts and the folds reel up.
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
 * Tones, one job each: ribbon `mid`, new tail letters land faint `violet` and step through faint `mid`
 * to `mid`; seed `ice`; bracket and
 * lifted copies `violet`; mitten and warden `text`; marks `dim`, `red` on the miss, `warm` on the hit;
 * the word in the slot `warm`; lamp `ice` (accepted) or `red` (refused); the board `cool`; the fanfold
 * `dim`; link beams and the ghosts a spark leaves on the folds (`°`) `mid`, the path's tone; a ribbon
 * letter a spark lands on lights in its own tone, and once passed shows `text`; the spark `hot`; rock,
 * gate, booth `line`, the gate's leaf and the snow `dim`; neutrino flashes `violet`. Snow lying on the
 * ground stays on top of the unspooled folds, and no spark, beam or mark ever lands on a snow cell.
 * Lights inside the ribbon (the hit, the seed) glow by their step alone, with no halo ring, so no
 * ring glyph lands on the bracket, mark or fold rows.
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
 * | hover beat                                                      | ms              |
 * | hand in `sno`                                                   | 0 to 600        |
 * | refused: warden frowns, lamp red, the slot types the word away; | 600 to 1500     |
 * |   then the mitten walks to wait under the slot                  |                 |
 * | the marks crouch                                                | 1500 to 1700    |
 * | they dive into the snow                                         | 1700 to 1950    |
 * | the fanfold unspools, each fold faster than the last            | 1950 to 2850    |
 * | the marks come up out of the last fold                          | 2850 to 3090    |
 * | the board types the position, held to be read                  | 3090 to 4090    |
 * | the first letter's spark lights on its mark                     | 4090 to 4290    |
 * | four far hops: beam 150, spark 420 to 260 by distance, land,    | 4290 to 7680    |
 * |   rest; the board dims as it leaves and ticks as it lands       |                 |
 * | three near hops: bracket marks the window, spark hops (the arc  | 7680 to 10480   |
 * |   along the ribbon rises 3 rows), the letter lights, bracket off|                 |
 * | `S` flares in the seed, held (`HOVER_STILL` 10780)              | 10480 to 11080  |
 * | its copy flies up to the tray (600), its ghosts die down        | 11080 to 11680  |
 * | letters 2 and 3 run up the folds side by side, at 0.7 the time  | 11680 to 13643  |
 * | letter 2 along the ribbon, `O` flares, flies to the tray        | 13643 to 15183  |
 * | letter 3 the same, to `N`                                       | 15183 to 16723  |
 * | the mitten pushes `son` into the slot; the board wipes          | 16723 to 17023  |
 * | accepted: lamp ice, the gate tugs, swings open, flashes inside  | 17023 to 17923  |
 * | the gate shuts, the folds reel up, the slot clears              | 17923 to 18623  |
 */
import { Beats, Canvas, cellArc, cellGlow, clamp01, place, quadInOut, scroll, wrap, type Point, type Tone } from '#lib/scene.js';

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
/** A light glowing by its step alone (`cellGlow`'s tone and step, no halo ring): for letters packed in the ribbon. */
type Glow = Light;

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

/** The snow lying in the core at (x, y), if any: none on a cell the hover's sparks, beams or marks use. */
function snowAt(x: number, y: number): string | null {
	if (y < 10 || y >= core.rows || TRACK.has(`${x},${y}`)) return null;
	return groundSnow(x, y);
}

function drawGround(set: SetCell) {
	for (let y = 10; y < core.rows; y++)
		for (let x = 0; x < core.cols; x++) {
			const ch = snowAt(x, y);
			if (ch) set(x, y, ch, 'dim');
		}
}

/** The bracket over positions `a` to `b`, its first `shown` cells. */
function drawBracket(set: SetCell, a: number, b: number, shown = Infinity) {
	const n = b - a + 1;
	for (let i = 0; i < Math.min(n, shown); i++) set(a + i, BRACKET, n === 1 ? 'v' : i === 0 ? ',' : i === n - 1 ? '.' : '-', 'violet');
}

/**
 * The bracket moving from one window to the next, `k` (0 to 1) of the way: one pose between, so each
 * end only ever moves the way it is going. Forward it stretches its right end out a cell, then slides
 * a place; back it slides a place, then pulls its right end in.
 */
function bracketBetween(from: [number, number], to: [number, number], k: number): [number, number] {
	const e = quadInOut(clamp01(k));
	const wider = to[1] - to[0] > from[1] - from[0];
	const between: [number, number] = wider ? [from[0], from[1] + 1] : [to[0], to[1] + 1];
	return e < 1 / 3 ? from : e < 2 / 3 ? between : to;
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

function drawIdle(set: SetCell, light: Light, glow: Glow, t: number) {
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
		const since = t - landed;
		// A landed copy steps down to faint violet, swaps to faint mid, and comes up to mid: a tone change faded like a glow.
		if (inSpot && hitLevel !== null) glow(p, RIB, ch, hitLevel, 'warm');
		else if (inSpot && hitDone) set(p, RIB, ch, 'warm');
		else if (since >= 0 && since < 160) light(p, RIB, ch, FAINT, since < 80 ? 'violet' : 'mid');
		else set(p, RIB, ch, p <= SEED ? 'ice' : 'mid');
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

type HoverKind =
	| 'handin'
	| 'refuse'
	| 'crouch'
	| 'dive'
	| 'unspool'
	| 'emerge'
	| 'type'
	| 'born'
	| 'far'
	| 'near'
	| 'flare'
	| 'fly'
	| 'run'
	| 'ribbon'
	| 'seed'
	| 'push'
	| 'accept'
	| 'reset';
const hover = new Beats<{ kind: HoverKind; k: number }>();

/**
 * Spark travel in ms for the first letter's seven hops (four far hops up the folds, the drop onto the
 * ribbon, two hops along it), each as long as its distance needs to read as travel; letters 2 and 3
 * run the path the viewer has already seen at `FAST` of that.
 */
const T1 = [420, 380, 330, 260, 200, 450, 350];
const FAST = 0.7;
const TF = T1.map((ms) => Math.round(ms * FAST));
/** A far hop: the beam draws in, the spark runs, lands bright, rests. */
const FAR_BEAM = 150;
const FAR_LAND = 120;
const FAR_REST = 230;
/** A near hop: the bracket marks the source window first, the spark hops, the letter lights, the bracket goes. */
const NEAR_IN = 250;
const NEAR_LAND = 150;
const NEAR_WIPE = 120;
const NEAR_REST = 80;
/** Letters 2 and 3: each landing's flare and rest. */
const RUN_LAND = 60;
const RUN_REST = 80;
/** The board types a character every `TYPE_MS`, then holds the position to be read. */
const TYPE_MS = 35;
const FLY_MS = [600, 450, 450];

hover.push(600, { kind: 'handin', k: 0 });
hover.push(900, { kind: 'refuse', k: 0 });
hover.push(200, { kind: 'crouch', k: 0 });
const H_DIVE = hover.push(250, { kind: 'dive', k: 0 });
const H_UNSPOOL = hover.push(900, { kind: 'unspool', k: 0 });
hover.push(240, { kind: 'emerge', k: 0 });
const H_TYPE = hover.push(1000, { kind: 'type', k: 0 });
const H_BORN = hover.push(200, { kind: 'born', k: 0 });
const H_FAR = [0, 1, 2, 3].map((k) => hover.push(FAR_BEAM + T1[k] + FAR_LAND + FAR_REST, { kind: 'far', k }));
const H_NEAR = [0, 1, 2].map((k) => hover.push(NEAR_IN + T1[4 + k] + NEAR_LAND + NEAR_WIPE + NEAR_REST, { kind: 'near', k }));
hover.hold(600, { kind: 'flare', k: 0 });
const H_FLY = [hover.push(FLY_MS[0], { kind: 'fly', k: 0 })];
const H_RUN = hover.push(150 + TF.slice(0, 5).reduce((a, ms) => a + ms + RUN_LAND + RUN_REST, 0), { kind: 'run', k: 0 });
const H_RIB: number[] = [];
const H_SEED: number[] = [];
for (const k of [1, 2]) {
	H_RIB[k] = hover.push(TF[5] + TF[6] + 2 * (RUN_LAND + RUN_REST), { kind: 'ribbon', k });
	H_SEED[k] = hover.push(250, { kind: 'seed', k });
	H_FLY[k] = hover.push(FLY_MS[k], { kind: 'fly', k });
}
const H_PUSH = hover.push(300, { kind: 'push', k: 0 });
hover.push(900, { kind: 'accept', k: 0 });
const H_RESET = hover.push(700, { kind: 'reset', k: 0 });

export const HOVER = hover.length;
/** Under reduced motion, hovered: the first letter home, `S` flaring in the seed, its ghosts down the folds. */
export const HOVER_STILL = hover.held;

/** The fanfold's rows below the ribbon: which way each runs, and where its fold glyph sits at its end. */
const FOLDS = [MARKS, 10, 11, 12, 13];
const leftward = (y: number) => (y - RIB) % 2 === 1;
/** Ms each fold takes to unspool (each faster than the last), and when it starts into the unspool beat. */
const UNSPOOL = [300, 230, 170, 120, 80];
const UNSPOOL_AT = UNSPOOL.map((_, i) => UNSPOOL.slice(0, i).reduce((a, b) => a + b, 0));
/** The reel up at the end, bottom fold first. */
const REEL_AT = 100;
const REEL = 90;

/** Each letter's way back, stop by stop: the far folds 13 to 9, then the ribbon, ending on the seed. */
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

/** A cell of a spark's way, with the glyph its link beam draws there. */
type WayCell = Point & { ch: string };

/**
 * A spark's way from one stop to the next. Up the folds it is a link beam that rises a row at once and
 * then runs along the next fold, so it never runs along its own fold over the marks still waiting
 * there; onto the ribbon it is a straight drop; along the ribbon it is an arc rising 3 rows (less only
 * when the hop is too short for that to change column on two thirds of its frames).
 */
function wayOf(a: Point, b: Point): WayCell[] {
	if (a.y === RIB) {
		for (const rise of [3, 2, 1]) {
			try {
				return cellArc(a, b, { peak: RIB - rise }).cells.map((c) => ({ ...c, ch: '?' }));
			} catch {
				// Too short a hop for this rise; try a lower one.
			}
		}
		throw new RangeError(`no arc from ${a.x} to ${b.x}`);
	}
	if (a.x === b.x) return [{ ...a, ch: '|' }, { ...b, ch: '|' }];
	const sx = Math.sign(b.x - a.x);
	const way: WayCell[] = [{ ...a, ch: '?' }, { x: a.x + sx, y: b.y, ch: sx < 0 ? '\\' : '/' }];
	for (let x = a.x + 2 * sx; x !== b.x + sx; x += sx) way.push({ x, y: b.y, ch: '-' });
	return way;
}

interface Hop {
	way: WayCell[];
	leave: number;
	land: number;
}

/**
 * Each letter's hops with when its spark leaves and lands. The first letter's come from its beats; letters
 * 2 and 3 go up the folds side by side (their ways are the same shape a column apart, so the two
 * sparks read as one), then along the ribbon one after the other.
 */
const HOPS: Hop[][] = [0, 1, 2].map((k) => {
	const times: [number, number][] = [];
	if (k === 0) {
		H_FAR.forEach((at, i) => times.push([at + FAR_BEAM, at + FAR_BEAM + T1[i]]));
		H_NEAR.forEach((at, n) => times.push([at + NEAR_IN, at + NEAR_IN + T1[4 + n]]));
	} else {
		let at = H_RUN + 150;
		for (let i = 0; i < 5; i++) {
			times.push([at, at + TF[i]]);
			at += TF[i] + RUN_LAND + RUN_REST;
		}
		at = H_RIB[k];
		for (const i of [5, 6]) {
			times.push([at, at + TF[i]]);
			at += TF[i] + RUN_LAND + RUN_REST;
		}
	}
	return times.map(([leave, land], i) => ({ way: wayOf(PATHS[k][i], PATHS[k][i + 1]), leave, land }));
});
/** When each letter's spark lights on its mark, when its copy flies to the tray, and when its ghosts die down. */
const BORN = [H_BORN, H_RUN, H_RUN];
const FLY_AT = [H_FLY[0], H_FLY[1], H_FLY[2]];
const DECAY = [H_FLY[0] + 100, H_FLY[1] + 100, H_FLY[1] + 100];
/** When letter `k`'s spark reaches stop `i` (its birth for the first stop), and when it leaves it. */
const reachAt = (k: number, i: number) => (i === 0 ? BORN[k] : HOPS[k][i - 1].land);
const leaveAt = (k: number, i: number) => (i < 7 ? HOPS[k][i].leave : Infinity);
const landMs = (k: number, i: number) => (k > 0 ? RUN_LAND : PATHS[k][i].y === RIB ? NEAR_LAND : FAR_LAND);

/** Every cell a spark, beam or mark uses below the ribbon, and the fold gutters: no snow lies there. */
const TRACK = new Set<string>([
	...HOPS.flat().flatMap((h) => h.way.map((c) => `${c.x},${c.y}`)),
	...[16, 17, 18].map((x) => `${x},10`),
	...FOLDS.flatMap((y) => [`0,${y}`, `20,${y}`])
]);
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

/**
 * Where letter `k`'s spark is at hover time `h`, with its glow level, or null when it is not out: before
 * its birth, and while it rests on a ribbon letter (the letter lights instead, so it stays readable).
 */
function sparkAt(k: number, h: number): { at: Point; level: number } | null {
	if (h < BORN[k]) return null;
	for (let i = 0; i < 7; i++) {
		const hop = HOPS[k][i];
		const stop = PATHS[k][i];
		if (h < hop.leave) {
			if (stop.y === RIB) return null;
			if (i === 0) return { at: stop, level: h - BORN[k] < 100 ? FAINT : LIT };
			return { at: stop, level: h - reachAt(k, i) < landMs(k, i) ? BRIGHT : LIT };
		}
		if (h < hop.land) {
			// The spark never covers a ribbon letter: off one it shows from the first cell of its arc, and
			// onto one it sinks in from the cell before, the letter lighting as it lands.
			const way = hop.way.slice(stop.y === RIB ? 1 : 0, PATHS[k][i + 1].y === RIB ? -1 : undefined);
			return { at: along(way, quadInOut((h - hop.leave) / (hop.land - hop.leave))), level: LIT };
		}
	}
	return null;
}

/**
 * The board at hover time `h`: its text and glow level, or null when blank. It types the first
 * position into place left to right; from then on it always shows a whole position. Each one dims a
 * step as the spark leaves the stop it names, and as the spark lands the next one takes its place,
 * faint for a moment and then lit: a counter tick, never a blank board or a part of a number.
 */
interface Shown {
	text: string;
	/** When it takes the board, and when it dims because the spark has left. */
	from: number;
	dim: number;
}
const SHOWN: Shown[] = [
	...POSITIONS.map((p, i) => ({ text: `#${p}`, from: i === 0 ? H_TYPE : reachAt(0, i), dim: leaveAt(0, i) })),
	// Then the board keeps the latest letter found: letter 2 lands on 3, letter 3 on 2.
	{ text: '#3', from: reachAt(1, 7), dim: leaveAt(2, 6) },
	{ text: '#2', from: reachAt(2, 7), dim: Infinity }
];
// The `#1` letter 1 leaves on the board dims when letter 2 leaves its last ribbon stop, so the tick to `#3` is not a dip.
SHOWN[7].dim = leaveAt(1, 6);

/** The board is right aligned to column 19; `x` is where its text starts. */
function boardAt(h: number): { text: string; x: number; level: number } | null {
	if (h < H_TYPE || h >= H_PUSH + 60) return null;
	// It wipes from its left as the word goes up, so the word never brushes it.
	if (h >= H_PUSH) return { text: '2', x: 19, level: LIT };
	let i = 0;
	while (i + 1 < SHOWN.length && h >= SHOWN[i + 1].from) i++;
	const s = SHOWN[i];
	const x = 20 - s.text.length;
	if (i === 0 && h < H_TYPE + s.text.length * TYPE_MS) return { text: s.text.slice(0, 1 + Math.floor((h - H_TYPE) / TYPE_MS)), x, level: LIT };
	const level = h >= s.dim || (i > 0 && h < s.from + 100) ? FAINT : LIT;
	return { text: s.text, x, level };
}

/** How many cells of fold `i` show at hover time `h`, and whether its end fold glyph shows. */
function foldShown(i: number, h: number): number {
	if (h >= H_UNSPOOL && h < H_UNSPOOL + 900) return Math.max(0, Math.min(20, Math.ceil(((h - H_UNSPOOL - UNSPOOL_AT[i]) / UNSPOOL[i]) * 20)));
	if (h < H_UNSPOOL) return 0;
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
/**
 * The mitten's walk under the tray once the slot has typed the refused word away: it waits there for the
 * found letters, out of the near hops' arcs, and walks home again after the push.
 */
const TO_TRAY = walk([HOME, { x: 13, y: LANE }, { x: 15, y: HELD }, MITTEN_UNDER]);
const TO_TRAY_AT = 550;
const TO_TRAY_MS = 300;
const FROM_SLOT = walk([{ x: SLOT + 1, y: BOARD }, { x: SLOT + 1, y: LANE }, HOME]);

/** Neutrino flashes in the hall once the gate is open: cell, and when each starts into the accept beat. */
const FLASHES: [number, number, number][] = [
	[5, 2, 380],
	[4, 3, 500],
	[6, 3, 610],
	[5, 2, 720],
	[4, 2, 800]
];

function drawHover(set: SetCell, light: Light, glow: Glow, h: number) {
	const { beat, u } = hover.beatAt(h);
	const kind = beat.kind;

	// The far folds, drawn first so beams, ghosts and sparks sit on them; the snow lying there stays on top.
	FOLDS.forEach((y, i) => {
		const shown = foldShown(i, h);
		if (y !== MARKS && shown > 0 && i === 1) set(0, y, ':', 'dim');
		foldCells(i)
			.slice(0, shown)
			.forEach((c) => !snowAt(c.x, y) && set(c.x, y, c.ch, 'dim'));
	});
	if (foldShown(0, h) > 0) set(20, RIB, ')', 'dim');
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

	// A ribbon letter a spark rests on lights in its own tone, bright as it lands, then lit.
	for (let k = 0; k < 3; k++)
		for (const i of [5, 6]) {
			const p = PATHS[k][i];
			const at = reachAt(k, i);
			if (h >= at && h < leaveAt(k, i)) glow(p.x, p.y, RIBBON[p.x - 1], h - at < landMs(k, i) ? BRIGHT : LIT, 'mid');
		}

	// Ghosts where a spark has been on the folds; once the letter is home they die down, bottom fold first.
	for (let k = 0; k < 3; k++)
		PATHS[k].forEach((p, i) => {
			if (p.y === RIB || h < leaveAt(k, i) || !foldUp(p)) return;
			const out = DECAY[k] + 60 * i;
			if (h < out) set(p.x, p.y, '°', 'mid');
			else if (h < out + 80) light(p.x, p.y, '°', FAINT, 'mid');
		});

	// The marks: crouch, dive into the snow, come up out of the last fold and wait there for their sparks;
	// back under the ribbon at the end.
	if (h < H_DIVE) {
		const crouch = kind === 'crouch';
		drawText(set, SPOT, MARKS, crouch && u >= 60 ? '---' : '^^^', crouch ? 'mid' : 'dim');
	} else if (kind === 'dive') {
		if (u < 90) drawText(set, SPOT, 10, 'vvv', 'mid');
		else if (u < 150) drawText(set, SPOT, 10, '*.*', 'dim');
		else if (u < 200) drawText(set, SPOT, 10, '. .', 'dim');
		else drawText(set, SPOT, 10, ' . ', 'dim');
	} else if (kind === 'emerge') {
		for (let k = 0; k < 3; k++) {
			const v = u - 60 * k;
			if (v >= 0) set(PATHS[k][0].x, PATHS[k][0].y, v < 60 ? '-' : '^', 'mid');
		}
	} else if (kind !== 'unspool' && h < H_RESET) {
		for (let k = 0; k < 3; k++) if (h < BORN[k]) set(PATHS[k][0].x, PATHS[k][0].y, '^', 'mid');
	} else if (kind === 'reset' && u >= 560) {
		drawText(set, SPOT, MARKS, '^^^'.slice(0, Math.min(3, 1 + Math.floor((u - 560) / 20))), 'dim');
	}

	// The bracket: on step 5's window at rest, wiped in the dive; in a near hop it marks the window the
	// copy came from before the spark leaves, holds until it has landed, then goes.
	if (h < H_DIVE) drawBracket(set, ...windowOf(5));
	else if (kind === 'dive' && u < 150) drawBracket(set, ...windowOf(5), 5 - Math.floor(u / 30));
	else if (kind === 'near') {
		const [a, b] = NEAR_WINDOWS[beat.k];
		const n = b - a + 1;
		const off = NEAR_IN + T1[4 + beat.k] + NEAR_LAND;
		if (u < 150) drawBracket(set, a, b, Math.ceil((u / 150) * n));
		else if (u < off) drawBracket(set, a, b);
		else if (u < off + NEAR_WIPE) drawBracket(set, a, b, Math.ceil((1 - (u - off) / NEAR_WIPE) * n));
	} else if (kind === 'reset' && u >= 550) drawBracket(set, ...windowOf(5), Math.ceil((u - 550) / 30));

	// The link beam of a far hop: draws in up to the next fold, then clears from its foot behind the spark.
	if (kind === 'far') {
		const hop = HOPS[0][beat.k];
		const beam = hop.way.slice(1, -1);
		const shown = h < hop.leave ? Math.ceil((u / FAR_BEAM) * beam.length) : beam.length;
		const passedTo = h < hop.leave ? 0 : h < hop.land ? Math.round(quadInOut((h - hop.leave) / (hop.land - hop.leave)) * (hop.way.length - 1)) : Infinity;
		beam.slice(0, shown).forEach((c, j) => j + 1 > passedTo && set(c.x, c.y, c.ch, 'mid'));
	}

	// The board.
	const board = boardAt(h);
	if (board) [...board.text].forEach((ch, i) => light(board.x + i, BOARD, ch, board.level, 'cool'));

	// The sparks.
	for (let k = 0; k < 3; k++) {
		const spark = sparkAt(k, h);
		if (spark) light(spark.at.x, spark.at.y, '?', spark.level, 'hot');
	}

	// The seed letters flare as their sparks land, then their copies fly up to the tray and wait there.
	const trayed: number[] = [];
	for (let k = 0; k < 3; k++) {
		const seed = PATHS[k][7];
		const ch = RIBBON[seed.x - 1];
		const home = reachAt(k, 7);
		if (h >= home && h < FLY_AT[k]) {
			const level = k === 0 ? keyed(h - home, [[0, BRIGHT], [120, FLARE], [300, BRIGHT]]) : BRIGHT;
			glow(seed.x, seed.y, ch.toUpperCase(), level, 'ice');
		}
		if (h >= FLY_AT[k] && h < FLY_AT[k] + FLY_MS[k]) {
			const c = FLIGHTS[k].at(quadInOut((h - FLY_AT[k]) / FLY_MS[k]));
			set(c.x, c.y, ch, 'violet');
		}
		if (h >= FLY_AT[k] + FLY_MS[k] && h < H_PUSH) trayed.push(k);
	}
	trayed.forEach((k) => set(tray(k).x, tray(k).y, RIBBON[PATHS[k][7].x - 1], 'violet'));

	// The mitten and the hand ins.
	let slot = '___';
	if (kind === 'handin') {
		if (drawHandIn(set, HOVER_HANDIN, u, 'sno')) slot = 'sno';
	} else if (kind === 'refuse') {
		// Refused: the slot types the word away from its end, then the mitten goes to wait under the tray.
		slot = u < 250 ? 'sno' : u < 350 ? 'sn_' : u < 450 ? 's__' : '___';
		drawMitten(set, along(TO_TRAY, quadInOut((u - TO_TRAY_AT) / TO_TRAY_MS)), false);
	} else if (kind !== 'push' && kind !== 'accept' && kind !== 'reset') {
		drawMitten(set, MITTEN_UNDER, false);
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
	const glow: Glow = (x, y, ch, level, tone) => {
		const g = cellGlow(level, tone);
		canvas.set(ox + x, oy + y, ch, g.tone, g.step);
	};
	drawGround(set);
	if (hoverAt === null) drawIdle(set, light, glow, t);
	else drawHover(set, light, glow, hoverAt);
	return canvas.frame();
}
