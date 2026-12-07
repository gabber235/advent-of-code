/**
 * 2026, day 7, Lava Flows: the comic panel. A patch of ash at the foot of the volcano, with a strip of
 * the hat Elf's note along the bottom. Invisible spots lie on the ash, each a dim `.`; two are nailed
 * to coordinates (`[P]`, `[K]`, ice) and a heap of rocks (`oOo`) sits on one of the others.
 *
 * Idle (part 1): the note is read from the shovel's line backwards. Each name on a line is asked in
 * turn: a known spot turns ice and its stake flares; an unknown one blinks red and the note scrolls on
 * to that spot's own line (the line just read stays dim on the row above). When a line ends on a
 * stake, the chain fills in forward: an arrow steps out by its offset and the spot lands, the note
 * scrolls back a line, until a cord stretches between two spots and a plumb bead (`*`) drops on its
 * middle, onto the heap. The mitten presses the heap, the rocks roll aside, the bead falls into the
 * spot (`S`) and the mitten pulls the shovel out.
 * Hover (part 2): chasing X the same way runs in a circle; the trail `X > Y > Z > X` builds on the row
 * above the note as each name turns up unknown, its last X red. So the mitten sets X down as a ring at
 * a guess and every clue becomes a cord at once: the cord's middle (`*`) misses the ring by two rows
 * (the red gap). The cords pull tight and X slides up until all of them hold; the giant X stamps there,
 * the cords reel in, the mitten brings the shovel from the heap and digs the X out in three bites, and
 * the barrel rises out of the pit, humming.
 *
 * The map is made up for the panel; nothing comes from a puzzle input. Map units are 6 columns by 3
 * rows; unit (u, v) sits at core cell (1 + 6u, 1 + 3v). P is (0,2), K is (3,0), the heap is on (1,1).
 * Idle: `S is between P and C`, `C is -1,-3 from D`, `D is +0,+3 from K`; so D = (3,3), C = (2,0),
 * S = ((0 + 2) / 2, (2 + 0) / 2) = (1,1), the heap. Hover: `X is between P and Y`, `Y is +0,+1 from
 * Z`, `Z is between X and K`; together 4X = 2P + X + K + (0,2), so X = (1,2), Z = (2,1), Y = (2,2).
 * Every hover frame derives Z, Y and the cord's middle from X's height v: Z = (2, v/2), Y = (2, v/2 +
 * 1), the middle of the cord P to Y = (1, 1.5 + v/4). From the guess v = 3 the middle sits about two
 * rows above X (the near miss); at v = 2 they meet.
 *
 * Core: 21 by 14 cells. Rows 0 to 10 hold the map, rows 11 and 12 the note (the line read on 12, the
 * one before it dim on 11; in hover row 11 holds the trail), row 13 its torn edge. Around the core the
 * volcano's flanks rise toward the middle, lava tongues creep down them beside each flank, a lava river
 * runs along the bottom, ash drifts down and smoke drifts up.
 *
 * Tones, one job each: unit points `dim`; stakes and known names `ice`, a stake flaring in ice;
 * unknown names blink `red`; found spots `text`; arrows, the idle cord and its bead `mid` (the
 * measuring marks); the rocks `deep`; the shovel `warm`, flaring; the mitten `text`; the hover cords and
 * their middle `violet` (faint while slack, lit as they pull, bright at the lock), the red gap `red`, the
 * giant X `hot`, the barrel `violet`, its lower hoop glowing; the pit `dim`; lava `hot` at a tongue's
 * head and `warm` behind it, the river `hot` (`=`) and `warm` (`-`), the flanks `line`, ash and smoke
 * `dim`.
 *
 * | idle beat                                                            | ms           |
 * | rest                                                                 | 0 to 300     |
 * | two dim unrelated lines flick past                                   | 300 to 700   |
 * | `S is between P and C` types in                                      | 700 to 1300  |
 * | P known: turns ice, [P] flares                                       | 1300 to 1650 |
 * | C unknown: blinks red twice                                          | 1650 to 2050 |
 * | the note scrolls; `C is -1,-3 from D` types in; D blinks red         | 2050 to 2970 |
 * | the note scrolls; `D is +0,+3 from K` types in; K known, [K] flares  | 2970 to 3840 |
 * | arrow from [K] down the right edge; D lands                          | 3840 to 4600 |
 * | the note scrolls back to C's line, D now ice                         | 4600 to 4860 |
 * | arrow from D up to C; C lands                                        | 4860 to 5560 |
 * | the note scrolls back to S's line, C now ice                         | 5560 to 5820 |
 * | the cord P to C draws in                                             | 5820 to 6340 |
 * | the bead drops onto the heap                                         | 6340 to 6700 |
 * | the mitten's trip to the heap                                        | 6700 to 7100 |
 * | it presses: the rocks roll aside, the bead falls in, S lands         | 7100 to 7340 |
 * | the mitten pulls the shovel up                                       | 7340 to 7640 |
 * | the shovel flares, held (`STILL` 7940)                               | 7640 to 8240 |
 * | the shovel sinks back                                                | 8240 to 8490 |
 * | S steps down, the rocks roll back, the mitten heads home             | 8490 to 8740 |
 * | cord, arrows and letters step down and retract; the note wipes       | 8740 to 9540 |
 * | rest                                                                 | 9540 to 9840 |
 *
 * | hover beat                                                           | ms            |
 * | rest                                                                 | 0 to 300      |
 * | `X is between P and Y`; P flares; Y blinks red, trail `X > Y`        | 300 to 1390   |
 * | `Y is +0,+1 from Z`; Z blinks red, trail `> Z`                       | 1390 to 2290  |
 * | `Z is between X and K`; K flares; X blinks red, trail `> X`          | 2290 to 3500  |
 * | the clue wipes; the trail's last X blinks red: a circle              | 3500 to 4000  |
 * | the mitten carries the ring X to the guess and sets it down          | 4000 to 4620  |
 * | the mitten goes up to wait above the heap                            | 4620 to 5070  |
 * | the cords draw in, slack: X to K (Z on it), Z to Y, P to Y           | 5070 to 5870  |
 * | near miss held: the cord's middle two rows above X, the red gap      | 5870 to 6770  |
 * | the cords pull tight: X slides up, overshoots a row, settles         | 6770 to 8070  |
 * | lock: the cords flare, the giant X stamps (`HOVER_STILL` 8420)       | 8070 to 8770  |
 * | the cords and Z, Y step down and reel in; the trail wipes            | 8770 to 9220  |
 * | the mitten presses the heap and pulls the shovel up                  | 9220 to 9760  |
 * | it carries the shovel down to X                                      | 9760 to 10110 |
 * | three digs, the X dug out, ash thrown off on arcs                    | 10110 to 10950|
 * | the shovel lifts                                                     | 10950 to 11150|
 * | the barrel rises out of the pit and hums                             | 11150 to 12050|
 * | the barrel sinks, the pit fills                                      | 12050 to 12530|
 * | the shovel sinks into the heap, the rocks roll back, the mitten home | 12530 to 13180|
 * | rest                                                                 | 13180 to 13480|
 */
import { Beats, Canvas, asciiLine, cellArc, cruise, lineShare, place, quadInOut, scroll, within, wrap, type GlowStep, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 14 };

interface V {
	x: number;
	y: number;
}

/** A map unit's core cell. */
const col = (u: number) => 1 + 6 * u;
const row = (v: number) => 1 + 3 * v;
const UNITS: V[] = [0, 1, 2, 3].flatMap((v) => [0, 1, 2, 3].map((u) => ({ x: col(u), y: row(v) })));

const P: V = { x: col(0), y: row(2) };
const K: V = { x: col(3), y: row(0) };
const D: V = { x: col(3), y: row(3) };
const C: V = { x: col(2), y: row(0) };
const S: V = { x: col(1), y: row(1) };
const NOTE_ROW = 12;
const UPPER_ROW = 11;
const EDGE_ROW = 13;
/** The note's torn edge (VT323 draws `~` high, like a small `N`, so the tear is zigzags). */
const EDGE = '\\/\\_/\\/\\__/\\/\\_/\\/\\_/';

/** Glow levels for `Canvas.light`, one per step. */
const FAINT = 0.2;
const LIT = 0.5;
const BRIGHT = 0.9;
const FLARE = 1.2;

/** The level of the last key at or before `u`, or `before` when none is. */
function keyed(u: number, keys: [number, number][], before = 0): number {
	let level = before;
	for (const [at, l] of keys) if (u >= at) level = l;
	return level;
}

/** A stake's flare `u` ms after its name is found known: from its resting ice up to a flare, settling back. */
const stakeLevel = (u: number) =>
	keyed(u, [
		[0, BRIGHT],
		[80, FLARE],
		[180, BRIGHT],
		[260, LIT],
		[350, 0]
	]);

// ---- The note ----

interface Mark {
	/** The character's place in the line. */
	i: number;
	at: number;
	/** `ice` once known; `red` blinks twice and goes back; `stay` blinks and stays red. */
	kind: 'ice' | 'red' | 'stay';
}

interface NoteLine {
	text: string;
	/** When it starts typing, and ms a character. */
	start: number;
	ms: number;
	/** Typed in parts instead: each part's first character and when it starts. */
	parts?: [number, number][];
	/**
	 * Which row it sits on from each time on (`null`: scrolled out of the strip). The note scrolls a
	 * row at a time, all its lines together, as a terminal does.
	 */
	rows: [number, number | null][];
	/** When it wipes from its end, and ms a character. */
	wipe?: number;
	wipeMs?: number;
	quiet?: boolean;
	/** Keeps its tones on the upper row (the trail) instead of dimming there. */
	keep?: boolean;
	marks?: Mark[];
}

function noteTone(line: NoteLine, i: number, at: number): Tone {
	if (line.quiet || line.text[i] === '>') return 'dim';
	let tone: Tone = 'text';
	for (const m of line.marks ?? []) {
		if (m.i !== i || at < m.at) continue;
		const u = at - m.at;
		const on = u < 100 || (u >= 180 && (m.kind === 'stay' || u < 280));
		tone = m.kind === 'ice' ? 'ice' : on ? 'red' : 'text';
	}
	return tone;
}

function typedOf(line: NoteLine, at: number): number {
	const n = line.text.length;
	if (!line.parts) return Math.max(0, Math.min(n, Math.floor((at - line.start) / line.ms)));
	let typed = 0;
	line.parts.forEach(([first, start], k) => {
		const end = line.parts![k + 1]?.[0] ?? n;
		if (at >= start) typed = Math.max(typed, Math.min(end, first + Math.floor((at - start) / line.ms)));
	});
	return typed;
}

function drawNote(set: SetCell, lines: NoteLine[], at: number) {
	for (const line of lines) {
		if (at < line.start) continue;
		const y = keyed(at, line.rows.map(([from, r]) => [from, r ?? -1]), -1);
		if (y < 0) continue;
		const n = line.text.length;
		let shown = typedOf(line, at);
		if (line.wipe !== undefined && at >= line.wipe) shown = Math.min(shown, n - Math.floor((at - line.wipe) / (line.wipeMs ?? 7)));
		const dim = y !== NOTE_ROW && !line.keep;
		for (let i = 0; i < shown; i++) if (line.text[i] !== ' ') set(i, y, line.text[i], dim ? 'dim' : noteTone(line, i, at));
	}
}

// ---- Shared parts ----

type SetCell = (x: number, y: number, ch: string, tone: Tone, glow?: GlowStep) => void;
type Light = (x: number, y: number, ch: string, level: number, tone: Tone) => void;

/** The inner cells of a line between two spots: the spots themselves keep their letters. */
const inner = (a: V, b: V) => asciiLine(a, b).slice(1, -1);

interface PathCell extends V {
	ch: string;
	/** The glyph it shows while it is the arrow's head. */
	head: string;
}

/** An arrow along `from` to `to`'s inner cells. */
const arrowPath = (from: V, to: V): PathCell[] => inner(from, to).map((c) => ({ ...c, head: to.y > from.y ? 'v' : '^' }));

/** An arrow stepping out along its path: its first `shown` cells, the last one its head. */
function drawArrow(set: SetCell, path: PathCell[], shown: number) {
	const cells = path.slice(0, Math.max(0, shown));
	cells.forEach((c, k) => set(c.x, c.y, k === cells.length - 1 ? c.head : c.ch, 'mid'));
}

/** Ms an arrow takes per cell. */
const ARROW_CELL = 75;
/** Cells shown `u` ms into an arrow of `n`: one per `ARROW_CELL`; the spot lands a cell later. */
const arrowShown = (u: number, n: number) => Math.max(0, Math.min(n, Math.floor(u / ARROW_CELL)));
/** And while it retracts over `ms`, from its head back. */
const arrowBack = (u: number, n: number, ms: number) => Math.max(0, n - Math.ceil((u / ms) * n));

/** The rock heap at rest, and rolled aside by the mitten's press: the two on the right roll right, the left one left. */
const ROCKS = ['o', 'O', 'o'];
const ROCKS_REST: V[] = [
	{ x: 6, y: 4 },
	{ x: 7, y: 4 },
	{ x: 8, y: 4 }
];
const ROCKS_ROLLED: V[] = [
	{ x: 5, y: 4 },
	{ x: 8, y: 4 },
	{ x: 9, y: 4 }
];
/** Where the rocks are: rolled out at `out` (the left one 40 ms later) and back at `back`. */
function rocksAt(at: number, out: number, back: number): V[] {
	return ROCKS_REST.map((rest, i) => {
		const lag = i === 0 ? 40 : 0;
		return at >= out + lag && at < back + lag ? ROCKS_ROLLED[i] : rest;
	});
}
function drawRocks(set: SetCell, rocks: V[]) {
	// The right rock first, so the big one shows where it rolls onto the right one's old cell.
	[2, 1, 0].forEach((i) => set(rocks[i].x, rocks[i].y, ROCKS[i], 'deep'));
}

function drawStake(set: SetCell, light: Light, at: V, name: string, level: number) {
	set(at.x - 1, at.y, '[', 'ice');
	set(at.x + 1, at.y, ']', 'ice');
	if (level > 0) light(at.x, at.y, name, level, 'ice');
	else set(at.x, at.y, name, 'ice');
}

/** The ground crew's mitten: home above the map's left side; its trip to the heap and back. */
const HOME: V = { x: 3, y: 2 };
const TO_HEAP: V[] = [HOME, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }];
const FROM_HEAP: V[] = [{ x: 7, y: 3 }, { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }, HOME];
const TRIP_MS = 400;
const along = (path: V[], u: number, ms: number) => path[Math.round(cruise(u, ms, 100) * (path.length - 1))];

interface Hand {
	at: V;
	grip: boolean;
}
interface Shovel {
	/** The handle's cell; the shaft hangs below it. */
	top: V;
	shaft: boolean;
	level: number;
}

/** The press and the pull, shared by both loops: `press` and `rise` are when those beats start. */
function pressAndRise(at: number, press: number, rise: number, peak: number): { hand: Hand; shovel: Shovel | null } | null {
	if (at < press) return null;
	if (at < rise) return { hand: { at: { x: 7, y: at < press + 80 ? 2 : 3 }, grip: false }, shovel: null };
	const u = at - rise;
	if (u < 100) return { hand: { at: { x: 7, y: 3 }, grip: true }, shovel: null };
	if (u < 200) return { hand: { at: { x: 7, y: 2 }, grip: true }, shovel: { top: { x: 7, y: 3 }, shaft: false, level: FAINT } };
	return { hand: { at: { x: 7, y: 1 }, grip: true }, shovel: { top: { x: 7, y: 2 }, shaft: true, level: u < 260 ? LIT : peak } };
}

function drawShovel(set: SetCell, light: Light, s: Shovel | null) {
	if (!s) return;
	if (s.shaft) set(s.top.x, s.top.y + 1, '|', 'warm');
	light(s.top.x, s.top.y, 'T', s.level, 'warm');
}

function drawHand(set: SetCell, h: Hand) {
	set(h.at.x, h.at.y, h.grip ? 'w' : 'V', 'text');
}

function drawBase(set: SetCell) {
	for (const u of UNITS) set(u.x, u.y, '.', 'dim');
	[...EDGE].forEach((ch, x) => set(x, EDGE_ROW, ch, 'dim'));
}

// ---- Idle ----

const idle = new Beats<{ kind: string }>();
idle.push(300, { kind: 'rest' });
const I_FLICK = idle.push(400, { kind: 'flick' });
const I_TYPE_S = idle.push(20 * 30, { kind: 'type S' });
const I_P = idle.push(350, { kind: 'P known' });
const I_C = idle.push(400, { kind: 'C unknown' });
const I_TYPE_C = idle.push(520, { kind: 'type C' });
const I_D = idle.push(400, { kind: 'D unknown' });
const I_TYPE_D = idle.push(520, { kind: 'type D' });
const I_K = idle.push(350, { kind: 'K known' });
const I_KD = idle.push(760, { kind: 'arrow K to D' });
const I_FLIP_C = idle.push(260, { kind: 'back to C' });
const I_DC = idle.push(700, { kind: 'arrow D to C' });
const I_FLIP_S = idle.push(260, { kind: 'back to S' });
const I_CORD = idle.push(520, { kind: 'cord' });
const I_BEAD = idle.push(360, { kind: 'bead' });
const I_TRIP = idle.push(TRIP_MS, { kind: 'trip' });
const I_PRESS = idle.push(240, { kind: 'press' });
const I_RISE = idle.push(300, { kind: 'rise' });
const I_FLARE = idle.hold(600, { kind: 'flare' });
const I_SINK = idle.push(250, { kind: 'sink' });
const I_ROLL = idle.push(250, { kind: 'roll back' });
const I_RETRACT = idle.push(800, { kind: 'retract' });
idle.push(300, { kind: 'rest' });

export const PERIOD = idle.length;
/** At rest: the chain found, the shovel up out of the heap, flaring. */
export const STILL = idle.held;

/**
 * The arrow from [K] down to D runs in its own lane along the core's right edge, clear of the spots
 * on column 19, and turns its head in to D; the arrow from D up to C leaves D's other side.
 */
const KD_PATH: PathCell[] = [
	...Array.from({ length: 8 }, (_, k) => ({ x: K.x + 1, y: K.y + 1 + k, ch: '|', head: 'v' })),
	{ x: D.x + 1, y: D.y, ch: '<', head: '<' }
];
const DC_PATH = arrowPath(D, C);
const D_LAND = I_KD + (KD_PATH.length + 1) * ARROW_CELL;
const C_LAND = I_DC + (DC_PATH.length + 1) * ARROW_CELL;
const S_LAND = I_PRESS + 200;
const CORD_MS = 500;
/** The cord P to C, passing under the heap and the spot S at its middle. */
const PC_CORD = inner(P, C).filter((c) => !(c.x === S.x && c.y === S.y));
const I_WIPE = I_RETRACT + 550;

const IDLE_NOTE: NoteLine[] = [
	{
		text: 'Q is +2,+0 from R',
		start: I_FLICK,
		ms: 10,
		quiet: true,
		rows: [
			[I_FLICK, NOTE_ROW],
			[I_FLICK + 200, UPPER_ROW],
			[I_TYPE_S, null]
		]
	},
	{
		text: 'M is between N and F',
		start: I_FLICK + 200,
		ms: 9,
		quiet: true,
		rows: [
			[I_FLICK + 200, NOTE_ROW],
			[I_TYPE_S, UPPER_ROW],
			[I_TYPE_C, null],
			[I_FLIP_S, UPPER_ROW]
		],
		wipe: I_WIPE,
		wipeMs: 10
	},
	{
		text: 'S is between P and C',
		start: I_TYPE_S,
		ms: 30,
		rows: [
			[I_TYPE_S, NOTE_ROW],
			[I_TYPE_C, UPPER_ROW],
			[I_TYPE_D, null],
			[I_FLIP_C, UPPER_ROW],
			[I_FLIP_S, NOTE_ROW]
		],
		wipe: I_WIPE,
		wipeMs: 10,
		marks: [
			{ i: 13, at: I_P, kind: 'ice' },
			{ i: 19, at: I_C, kind: 'red' },
			{ i: 19, at: I_FLIP_S + 100, kind: 'ice' },
			{ i: 0, at: S_LAND, kind: 'ice' }
		]
	},
	{
		text: 'C is -1,-3 from D',
		start: I_TYPE_C,
		ms: 30,
		rows: [
			[I_TYPE_C, NOTE_ROW],
			[I_TYPE_D, UPPER_ROW],
			[I_FLIP_C, NOTE_ROW],
			[I_FLIP_S, null]
		],
		marks: [
			{ i: 16, at: I_D, kind: 'red' },
			{ i: 16, at: I_FLIP_C + 100, kind: 'ice' },
			{ i: 0, at: C_LAND, kind: 'ice' }
		]
	},
	{
		text: 'D is +0,+3 from K',
		start: I_TYPE_D,
		ms: 30,
		rows: [
			[I_TYPE_D, NOTE_ROW],
			[I_FLIP_C, null]
		],
		marks: [
			{ i: 16, at: I_K, kind: 'ice' },
			{ i: 0, at: D_LAND, kind: 'ice' }
		]
	}
];

function idleHand(t: number): { hand: Hand; shovel: Shovel | null } {
	const home = { hand: { at: HOME, grip: false }, shovel: null };
	if (t < I_TRIP) return home;
	if (t < I_PRESS) return { hand: { at: along(TO_HEAP, t - I_TRIP, TRIP_MS), grip: false }, shovel: null };
	if (t < I_FLARE) return pressAndRise(t, I_PRESS, I_RISE, BRIGHT)!;
	const hold = { x: 7, y: 1 };
	if (t < I_SINK) return { hand: { at: hold, grip: true }, shovel: { top: { x: 7, y: 2 }, shaft: true, level: t < I_FLARE + 150 ? FLARE : BRIGHT } };
	const u = t - I_SINK;
	if (u < 150) return { hand: { at: { x: 7, y: 2 }, grip: true }, shovel: { top: { x: 7, y: 3 }, shaft: false, level: u < 120 ? LIT : FAINT } };
	const away = I_ROLL + 150;
	if (t < away) return { hand: { at: { x: 7, y: 3 }, grip: u < 200 }, shovel: null };
	return { hand: { at: along(FROM_HEAP, t - away, TRIP_MS), grip: false }, shovel: null };
}

function drawIdle(set: SetCell, light: Light, t: number) {
	drawBase(set);

	// The cord from P to C, drawn in from P, reeled back in at the reset.
	let share = within(t, I_CORD, CORD_MS);
	if (t >= I_RETRACT) share = 1 - within(t, I_RETRACT, 250);
	for (const c of lineShare(PC_CORD, share)) set(c.x, c.y, c.ch, 'mid');

	// The arrows, each stepping out from its known spot and back at the reset.
	const kd = t >= I_RETRACT + 500 ? arrowBack(t - I_RETRACT - 500, KD_PATH.length, 250) : t >= I_KD ? arrowShown(t - I_KD, KD_PATH.length) : 0;
	const dc = t >= I_RETRACT + 250 ? arrowBack(t - I_RETRACT - 250, DC_PATH.length, 250) : t >= I_DC ? arrowShown(t - I_DC, DC_PATH.length) : 0;
	drawArrow(set, KD_PATH, kd);
	drawArrow(set, DC_PATH, dc);

	const rollBack = I_ROLL + 150;
	drawRocks(set, rocksAt(t, I_PRESS + 80, rollBack));

	// The found spots land in text with a puff of ash beside them, and step down at the reset.
	if (t >= D_LAND && t < I_RETRACT + 500) set(D.x, D.y, 'D', t >= I_RETRACT + 450 ? 'dim' : 'text');
	if (t >= C_LAND && t < I_RETRACT + 250) set(C.x, C.y, 'C', t >= I_RETRACT + 200 ? 'dim' : 'text');
	// S stays, dimmed, until the big rock rolls back over it.
	if (t >= S_LAND && t < rollBack) set(S.x, S.y, 'S', t >= I_ROLL ? 'dim' : 'text');
	if (t >= D_LAND && t < D_LAND + 150) set(D.x, D.y - 1, "'", 'dim');
	if (t >= C_LAND && t < C_LAND + 150) set(C.x + 1, C.y, ',', 'dim');

	// The plumb bead: drops onto the heap over the cord's middle, then into the spot as the rocks part.
	if (t >= I_BEAD && t < S_LAND) set(S.x, t < I_BEAD + 120 ? 2 : t < I_PRESS + 80 ? 3 : 4, '*', 'mid');

	drawStake(set, light, P, 'P', t >= I_P ? stakeLevel(t - I_P) : 0);
	drawStake(set, light, K, 'K', t >= I_K ? stakeLevel(t - I_K) : 0);

	const { hand, shovel } = idleHand(t);
	drawShovel(set, light, shovel);
	drawHand(set, hand);
	drawNote(set, IDLE_NOTE, t);
}

// ---- Hover ----

const hover = new Beats<{ kind: string }>();
const H_TYPE = 22;
const WIPE_MS = 6;
/** The clue before wipes in this long before the next types in. */
const H_CLEAR = 120;
hover.push(300, { kind: 'rest' });
const H_TYPE_X = hover.push(20 * H_TYPE, { kind: 'type X' });
const H_P = hover.push(250, { kind: 'P known' });
const H_Y = hover.push(400, { kind: 'Y unknown' });
const H_TYPE_Y = hover.push(500, { kind: 'type Y' });
const H_Z = hover.push(400, { kind: 'Z unknown' });
const H_TYPE_Z = hover.push(560, { kind: 'type Z' });
const H_K = hover.push(250, { kind: 'K known' });
const H_X = hover.push(400, { kind: 'X unknown' });
const H_CIRCLE = hover.push(500, { kind: 'circle' });
const RING_MS = 500;
const H_RING = hover.push(RING_MS, { kind: 'ring carried' });
const H_DROP = hover.push(120, { kind: 'ring set down' });
const PARK_MS = 450;
const H_PARK = hover.push(PARK_MS, { kind: 'mitten to the heap' });
const H_CORDS = hover.push(800, { kind: 'cords' });
const H_NEAR = hover.push(900, { kind: 'near miss' });
const SLIDE_MS = 1300;
const H_SLIDE = hover.push(SLIDE_MS, { kind: 'slide' });
const H_LOCK = hover.hold(700, { kind: 'lock' });
const H_RETRACT = hover.push(450, { kind: 'cords reel in' });
const H_PRESS = hover.push(240, { kind: 'press' });
const H_RISE = hover.push(300, { kind: 'rise' });
const H_DOWN = hover.push(350, { kind: 'carry down' });
const DIG = 280;
const H_DIGS = hover.push(3 * DIG, { kind: 'digs' });
const H_LIFT = hover.push(200, { kind: 'lift' });
const H_BARREL = hover.push(900, { kind: 'barrel' });
const H_BSINK = hover.push(480, { kind: 'barrel sinks' });
const H_RETURN = hover.push(650, { kind: 'shovel back' });
hover.push(300, { kind: 'rest' });

export const HOVER = hover.length;
/** Under reduced motion, hovered: the three cords pulled tight, crossing at the giant X, the trail still on the note. */
export const HOVER_STILL = hover.held;

/** The cords draw in one after another: X to K, the arrow Z to Y, P to Y. */
const XK_AT = H_CORDS;
const XK_MS = 250;
const ZY_AT = H_CORDS + 250;
const PY_AT = ZY_AT + 3 * ARROW_CELL + 15;
const PY_MS = 250;
const STAMP = H_LOCK + 100;
const ARMS_AT = STAMP + 60;
const ARMS = [
	{ x: 6, y: 6, ch: '\\' },
	{ x: 8, y: 6, ch: '/' },
	{ x: 6, y: 8, ch: '/' },
	{ x: 8, y: 8, ch: '\\' }
];
/** The digs: each bite's shovel goes in for `BITE` ms, then comes up and throws its ash. */
const BITE = 120;
/** When each bite's ash flies and that part of the X is gone: the middle, the upper arms, the lower arms (the pit's rim shows). */
const biteUp = (i: number) => H_DIGS + i * DIG + BITE;
/** The pit's rim, left to right, filling back in one cell after another as the barrel sinks. */
const RIM = [
	{ x: 6, y: 8, ch: '\\' },
	{ x: 7, y: 8, ch: '_' },
	{ x: 8, y: 8, ch: '/' }
];
const RIM_GONE = (i: number) => H_BSINK + 240 + 60 * i;

const HOVER_NOTE: NoteLine[] = [
	{
		text: 'X is between P and Y',
		start: H_TYPE_X,
		ms: H_TYPE,
		rows: [[H_TYPE_X, NOTE_ROW]],
		wipe: H_TYPE_Y,
		wipeMs: WIPE_MS,
		marks: [
			{ i: 13, at: H_P, kind: 'ice' },
			{ i: 19, at: H_Y, kind: 'red' }
		]
	},
	{
		text: 'Y is +0,+1 from Z',
		start: H_TYPE_Y + H_CLEAR,
		ms: H_TYPE,
		rows: [[H_TYPE_Y, NOTE_ROW]],
		wipe: H_TYPE_Z,
		wipeMs: WIPE_MS,
		marks: [{ i: 16, at: H_Z, kind: 'red' }]
	},
	{
		text: 'Z is between X and K',
		start: H_TYPE_Z + H_CLEAR,
		ms: H_TYPE,
		rows: [[H_TYPE_Z, NOTE_ROW]],
		wipe: H_CIRCLE,
		wipeMs: WIPE_MS,
		marks: [
			{ i: 19, at: H_K, kind: 'ice' },
			{ i: 13, at: H_X, kind: 'red' }
		]
	},
	{
		// The chase so far, one name added as each turns up unknown; it ends where it began.
		text: 'X > Y > Z > X',
		start: H_Y + 100,
		ms: 30,
		parts: [
			[0, H_Y + 100],
			[5, H_Z + 100],
			[9, H_X + 100]
		],
		rows: [[0, UPPER_ROW]],
		keep: true,
		wipe: H_RETRACT,
		wipeMs: 8,
		marks: [{ i: 12, at: H_CIRCLE + 150, kind: 'stay' }]
	}
];

/**
 * X's height in map units: the guess; pulled up at an even pace, easing in and out, until it just
 * passes the fit into the row above (the overshoot, held briefly); settling back onto the fit. The pull
 * takes about 200 ms a row; the overshoot shows for about 240 ms.
 */
const PULL = 1000;
const PEAK = 1.8;
const OVERSHOOT_HOLD = 60;
const SETTLE_MS = 240;
function heightAt(h: number): number {
	if (h < H_SLIDE) return 3;
	const u = h - H_SLIDE;
	if (u < PULL) return 3 - (3 - PEAK) * cruise(u, PULL, 300);
	if (u < PULL + OVERSHOOT_HOLD) return PEAK;
	return PEAK + (2 - PEAK) * quadInOut(Math.min(1, (u - PULL - OVERSHOOT_HOLD) / SETTLE_MS));
}

/** The cords' glow step: faint while slack, lit as they pull, flaring at the lock, then stepping down. */
function cordStep(h: number): GlowStep {
	if (h < H_SLIDE) return 1;
	if (h < H_LOCK) return 2;
	if (h < H_RETRACT) return keyed(h - H_LOCK, [[0, 3], [60, 4], [200, 3]]) as GlowStep;
	return keyed(h - H_RETRACT, [[0, 2], [100, 1]]) as GlowStep;
}

const REEL = H_RETRACT + 150;
/** A cord's share drawn in from its first end, and reeled in from its far end once the lock is over. */
function cordShare(h: number, at: number, ms: number): number {
	if (h >= REEL) return 1 - within(h, REEL, 300);
	return within(h, at, ms);
}

/** Where two segments cross, if they do. */
function crossing(a: V, b: V, c: V, d: V): V | null {
	const r = { x: b.x - a.x, y: b.y - a.y };
	const s = { x: d.x - c.x, y: d.y - c.y };
	const den = r.x * s.y - r.y * s.x;
	if (den === 0) return null;
	const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
	const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
	if (t < 0 || t > 1 || u < 0 || u > 1) return null;
	return { x: a.x + t * r.x, y: a.y + t * r.y };
}

/** The mitten carries the ring down to the guess, then goes up to wait above the heap. */
const RING_PATH: V[] = [HOME, { x: 4, y: 3 }, { x: 4, y: 4 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 7 }, { x: 6, y: 8 }, { x: 7, y: 9 }];
const PARK_PATH: V[] = [{ x: 7, y: 9 }, { x: 6, y: 8 }, { x: 5, y: 7 }, { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 3 }, { x: 6, y: 2 }, { x: 7, y: 2 }];

/** The mitten, the shovel and, while carried, the ring. */
function hoverHand(h: number): { hand: Hand; shovel: Shovel | null } {
	if (h < H_RING) return { hand: { at: HOME, grip: false }, shovel: null };
	if (h < H_DROP) return { hand: { at: along(RING_PATH, h - H_RING, RING_MS), grip: true }, shovel: null };
	if (h < H_PARK) return { hand: { at: RING_PATH[RING_PATH.length - 1], grip: h < H_DROP + 60 }, shovel: null };
	if (h < H_PRESS) return { hand: { at: along(PARK_PATH, h - H_PARK, PARK_MS), grip: false }, shovel: null };
	if (h < H_DOWN) return pressAndRise(h, H_PRESS, H_RISE, LIT)!;
	/** The mitten's row, the handle a row below it. */
	const at = (y: number, shaft = true, level = LIT) => ({ hand: { at: { x: 7, y }, grip: true }, shovel: { top: { x: 7, y: y + 1 }, shaft, level } });
	if (h < H_DIGS) return at(1 + Math.min(3, Math.floor((h - H_DOWN) / 100)));
	if (h < H_LIFT) return at((h - H_DIGS) % DIG < BITE ? 5 : 4);
	if (h < H_RETURN) return at(h < H_LIFT + 100 ? 3 : 2);
	const u = h - H_RETURN;
	if (u < 150) return { hand: { at: { x: 7, y: 2 }, grip: true }, shovel: { top: { x: 7, y: 3 }, shaft: false, level: u < 100 ? LIT : FAINT } };
	if (u < 250) return { hand: { at: { x: 7, y: 3 }, grip: u < 170 }, shovel: null };
	return { hand: { at: along(FROM_HEAP, u - 250, TRIP_MS), grip: false }, shovel: null };
}

/** The ash a bite throws off: a fleck on an arc over the right of the map, clear of the rocks, the spots and the stake. */
const ASH = (() => {
	const taken = new Set<string>([...UNITS, ...ROCKS_ROLLED, { x: K.x - 1, y: K.y }, { x: K.x + 1, y: K.y }, ...ARMS].map((c) => `${c.x},${c.y}`));
	return cellArc({ x: 9, y: 7 }, { x: 18, y: 8 }, { mask: (x, y) => taken.has(`${x},${y}`), top: 0 });
})();
const ASH_MS = 350;

/** The barrel's lower hoop glow, `u` ms after it is out: breathing between bright and lit. */
const hoopLevel = (u: number) => (Math.floor(u / 400) % 2 === 0 ? BRIGHT : LIT);

function drawHover(set: SetCell, light: Light, h: number) {
	drawBase(set);

	const v = heightAt(h);
	const X = { x: 7, y: Math.round(1 + 3 * v) };
	const Z = { x: 13, y: Math.round(1 + 1.5 * v) };
	const Y = { x: 13, y: Math.round(4 + 1.5 * v) };
	const mid = { x: 7, y: Math.round(5.5 + 0.75 * v) };
	const step = cordStep(h);
	const stamped = h >= ARMS_AT && h < biteUp(2);

	// The cords: X to K (Z rides at its middle), P to Y (its middle the bead), and the arrow Z to Y.
	// Where P to Y crosses X to K away from X, P to Y passes under it (a gap), so the cords only ever
	// read as meeting at X; once the giant X stands, X to K starts clear of its arms.
	const xk = cordShare(h, XK_AT, XK_MS);
	const py = cordShare(h, PY_AT, PY_MS);
	const cross = crossing(P, Y, X, K);
	const under = cross && Math.max(Math.abs(cross.x - X.x), Math.abs(cross.y - X.y)) > 1.5 ? cross : null;
	for (const c of lineShare(inner(P, Y), py)) {
		if (under && Math.abs(c.x - under.x) <= 1 && Math.abs(c.y - under.y) <= 1) continue;
		set(c.x, c.y, c.ch, 'violet', step);
	}
	for (const c of lineShare(inner(X, K), xk)) {
		if (stamped && Math.max(Math.abs(c.x - X.x), Math.abs(c.y - X.y)) <= 3) continue;
		set(c.x, c.y, c.ch, 'violet', step);
	}
	const zyPath = arrowPath(Z, Y);
	const zy = h >= H_RETRACT + 100 ? arrowBack(h - H_RETRACT - 100, zyPath.length, 150) : h >= ZY_AT ? arrowShown(h - ZY_AT, zyPath.length) : 0;
	drawArrow(set, zyPath, zy);

	drawRocks(set, rocksAt(h, H_PRESS + 80, H_RETURN + 200));

	const stepDown = h >= H_RETRACT;
	if (xk >= 0.5 && h < H_RETRACT + 300) set(Z.x, Z.y, 'Z', stepDown ? 'dim' : 'text');
	if (h >= ZY_AT + (zyPath.length + 1) * ARROW_CELL && h < H_RETRACT + 250) set(Y.x, Y.y, 'Y', stepDown ? 'dim' : 'text');

	// The near miss: the cord's middle, and the red gap down to X while they do not meet; the gap
	// blinks twice as the near miss starts, then stays.
	if (py >= 0.5 && h < STAMP) {
		set(mid.x, mid.y, '*', 'violet', step);
		const g = h - H_NEAR;
		const gap = g >= 0 && h < H_LOCK && (g < 150 || (g >= 270 && g < 420) || g >= 540);
		if (gap) for (let y = mid.y + 1; y < X.y; y++) set(X.x, y, ':', 'red');
	}

	// X: a ring carried in and set down, the giant X stamped where it fits, dug out bite by bite.
	if (h >= H_DROP && h < STAMP) set(X.x, X.y, 'o', 'text');
	if (h >= STAMP && h < H_DIGS) set(X.x, X.y, 'X', 'hot');
	ARMS.forEach((a, i) => {
		if (h >= ARMS_AT && h < biteUp(i < 2 ? 1 : 2)) set(a.x, a.y, a.ch, 'hot');
	});
	RIM.forEach((r, i) => {
		if (h >= biteUp(2) && h < RIM_GONE(i)) set(r.x, r.y, r.ch, 'dim');
	});

	// The ash thrown off each bite.
	for (let i = 0; i < 3; i++) {
		const u = h - biteUp(i);
		if (u >= 0 && u < ASH_MS) {
			const c = ASH.at(u / ASH_MS);
			set(c.x, c.y, "'", 'dim');
		}
	}

	// The barrel rises out of the pit: its lid peeks, its top hoop comes up, then it stands two hoops
	// tall, the lower one humming; it sinks back the same way.
	const bu = h - H_BARREL;
	const su = h - H_BSINK;
	if (bu >= 0 && su < 200) {
		const stage = su >= 100 ? 0 : su >= 0 ? 1 : bu < 80 ? 0 : bu < 200 ? 1 : 2;
		if (stage === 0) light(7, 7, '=', FAINT, 'violet');
		else if (stage === 1) {
			set(6, 7, '(', 'violet');
			set(8, 7, ')', 'violet');
			light(7, 7, '=', LIT, 'violet');
		} else {
			for (const y of [6, 7]) {
				set(6, y, '(', 'violet');
				set(8, y, ')', 'violet');
			}
			set(7, 6, '=', 'violet');
			light(7, 7, '=', hoopLevel(bu - 200), 'violet');
		}
	}

	drawStake(set, light, P, 'P', h >= H_P ? stakeLevel(h - H_P) : 0);
	drawStake(set, light, K, 'K', h >= H_K ? stakeLevel(h - H_K) : 0);

	const { hand, shovel } = hoverHand(h);
	drawShovel(set, light, shovel);
	drawHand(set, hand);
	if (h >= H_RING && h < H_DROP) set(hand.at.x, hand.at.y + 1, 'o', 'text');
	drawNote(set, HOVER_NOTE, h);
}

// ---- Scenery ----

/** The river along the bottom, `=` hot and `-` warm; ash and smoke. */
const RIVER = '=-===-==--===-= ';
const ASH_LEN = 23;
const SMOKE = "'  . '   .'  ";
/** A lava tongue's run: five cells of lava, its lowest two (the head) hot, then a gap. */
const TONGUE_LEN = 9;
const TONGUE_HEAD = 3;
const TONGUE_RUN = 5;
/** Tongues run parallel to each flank, this many cells inside it, each with its own phase. */
const TONGUES: [number, number][] = [
	[2, 0],
	[6, 4]
];

function scenery(canvas: Canvas, t: number, ox: number, oy: number) {
	const flow = scroll(t, TONGUE_LEN, { period: PERIOD, ms: 520 });
	const sweep = scroll(t, RIVER.length, { period: PERIOD, ms: 420 });
	const fall = scroll(t, ASH_LEN, { period: PERIOD, ms: 520 });
	const rise = scroll(t, SMOKE.length, { period: PERIOD, ms: 600 });
	for (let y = 0; y < canvas.rows; y++) {
		const ry = y - oy;
		for (let x = 0; x < canvas.cols; x++) {
			const rx = x - ox;
			if (rx >= 0 && rx < core.cols && ry >= 0 && ry < core.rows) continue;
			if (ry >= core.rows) {
				const ch = RIVER[wrap(x - sweep + ry * 5, RIVER.length)];
				if (ch !== ' ') canvas.set(x, y, ch, ch === '=' ? 'hot' : 'warm');
				continue;
			}
			// The flanks rise toward the core's middle; the slope is two cells out from the core's top corners.
			const left = -2 - ry;
			const right = core.cols + 1 + ry;
			if (rx === left) canvas.set(x, y, '/', 'line');
			else if (rx === right) canvas.set(x, y, '\\', 'line');
			else if (rx > left && rx < right) {
				// On the mountain: lava tongues creeping down beside each flank, their hot heads leading.
				const onLeft = rx - left <= right - rx;
				const depth = onLeft ? rx - left : right - rx;
				// A tongue keeps a cell clear of the core's sides, so it never touches the stakes or the note.
				const besideCore = rx === -1 || rx === core.cols;
				const tongue = besideCore ? undefined : TONGUES.find(([d]) => d === depth);
				const p = tongue ? wrap(ry - flow + tongue[1] + (onLeft ? 0 : 2), TONGUE_LEN) : -1;
				if (p >= 0 && p < TONGUE_RUN) canvas.set(x, y, onLeft ? '/' : '\\', p >= TONGUE_HEAD ? 'hot' : 'warm');
				else if (!tongue && wrap(x * 7 + (y - fall) * 3, ASH_LEN) === 0) canvas.set(x, y, '.', 'dim');
			} else {
				// The sky: smoke drifting up near the slope, ash drifting down.
				const off = rx < left ? left - rx : rx - right;
				const ch = off <= 3 ? SMOKE[wrap(y + rise + x * 5, SMOKE.length)] : ' ';
				if (ch !== ' ') canvas.set(x, y, ch, 'dim');
				else if (wrap(x * 7 + (y - fall) * 3, ASH_LEN) === 0) canvas.set(x, y, ',', 'dim');
			}
		}
	}
}

export function frame(t: number, grid: { cols: number; rows: number }, hoverAt: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	scenery(canvas, t, ox, oy);
	const set: SetCell = (x, y, ch, tone, glow) => canvas.set(ox + x, oy + y, ch, tone, glow);
	const light: Light = (x, y, ch, level, tone) => canvas.light(ox + x, oy + y, ch, level, tone);
	if (hoverAt === null) drawIdle(set, light, t);
	else drawHover(set, light, hoverAt);
	return canvas.frame();
}
