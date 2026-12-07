/**
 * 2026, day 7, Lava Flows: the comic panel. A patch of ash at the foot of the volcano, with a strip of
 * the hat Elf's note along the bottom. Invisible spots lie on the ash, each a dim `.`; two are nailed
 * to coordinates (`[P]`, `[K]`, ice) and a heap of rocks (`oOo`) sits on one of the others.
 *
 * Idle (part 1): the note is read from the shovel's line backwards. Each name on a line is asked in
 * turn: a known spot turns ice and its stake flares; an unknown one blinks red and the finger jumps up
 * to that spot's own line. When a line ends on a stake, the chain fills in forward: an arrow steps out
 * by its offset and the spot lands, the note returns down a line, until a cord stretches between two
 * spots and a plumb bead drops on its middle, onto the heap. The mitten presses the heap, the rocks
 * roll aside, the bead falls into the spot (`S`) and the mitten pulls the shovel out.
 * Hover (part 2): chasing X the same way runs in a circle (`X > Y > Z > X`). So every clue becomes a
 * cord at once, from a guess: X is a ring, and the cord's middle misses it by two rows (the red gap).
 * The cords pull tight and X slides up until all of them hold; the giant X stamps there, the mitten
 * brings the shovel from the heap, digs three times, and the barrel rises, humming.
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
 * Core: 21 by 14 cells. Rows 0 to 10 hold the map, row 11 is clear, row 12 is the note, row 13 its
 * torn edge. Around the core the volcano's flanks rise toward the middle, lava tongues creep down
 * them, a lava river runs along the bottom, ash drifts down and smoke drifts up.
 *
 * Tones, one job each: unit points `dim`; stakes and known names `ice`, a stake flaring in ice;
 * unknown names blink `red`; found spots `text`; arrows `mid`; the idle cord `cool`; the rocks `deep`;
 * the shovel `warm`, flaring; the mitten `text`; the hover cords `violet` (faint while slack, lit as
 * they pull, bright at the lock), the red gap `red`, the giant X `hot`, the barrel's glow `violet`;
 * lava `hot` (`)`, `=`) and `warm` (`(`, `-`), the flanks `line`, ash and smoke `dim`.
 *
 * | idle beat                                                            | ms           |
 * | rest                                                                 | 0 to 300     |
 * | two dim unrelated lines flick past                                   | 300 to 700   |
 * | `S is between P and C` types in                                      | 700 to 1300  |
 * | P known: turns ice, [P] flares                                       | 1300 to 1650 |
 * | C unknown: blinks red twice, the line scrolls up                     | 1650 to 2100 |
 * | `C is -1,-3 from D` types in; D blinks red, scrolls up               | 2100 to 3050 |
 * | `D is +0,+3 from K` types in; K known, [K] flares                    | 3050 to 3950 |
 * | arrow from [K] down 9 rows; D lands                                  | 3950 to 4710 |
 * | the note returns to C's line, D now ice                              | 4710 to 4970 |
 * | arrow from D up to C; C lands                                        | 4970 to 5730 |
 * | the note returns to S's line, C now ice                              | 5730 to 5990 |
 * | the cord P to C draws in                                             | 5990 to 6540 |
 * | the bead drops onto the heap                                         | 6540 to 6900 |
 * | the mitten's trip to the heap                                        | 6900 to 7300 |
 * | it presses: the rocks roll aside, the bead falls in, S lands         | 7300 to 7540 |
 * | the mitten pulls the shovel up                                       | 7540 to 7840 |
 * | the shovel flares, held (`STILL` 8140)                               | 7840 to 8440 |
 * | the shovel sinks back                                                | 8440 to 8740 |
 * | S steps down, the rocks roll back, the mitten heads home             | 8740 to 9040 |
 * | cord, arrows and letters step down and retract; the note wipes       | 9040 to 9940 |
 * | rest                                                                 | 9940 to 10240|
 *
 * | hover beat                                                           | ms            |
 * | rest                                                                 | 0 to 300      |
 * | `X is between P and Y`; P flares; Y blinks red                       | 300 to 1550   |
 * | `Y is +0,+1 from Z`; Z blinks red                                    | 1550 to 2410  |
 * | `Z is between X and K`; K flares; X blinks red                       | 2410 to 3660  |
 * | `X > Y > Z > X` types in, its last X blinking red: a circle          | 3660 to 4360  |
 * | the note wipes; the ring X is drawn at the guess                     | 4360 to 4560  |
 * | the cords draw in, slack: X to K (Z on it), Z to Y, P to Y           | 4560 to 5310  |
 * | near miss held: the cord's middle `+` two rows above X, a red gap    | 5310 to 5960  |
 * | the cords pull tight: X slides up, overshoots a row, settles         | 5960 to 7060  |
 * | lock: the cords flare, the giant X stamps (`HOVER_STILL` 7410)       | 7060 to 7760  |
 * | the mitten's trip to the heap, it presses, pulls the shovel up       | 7760 to 8700  |
 * | it carries the shovel down to X                                      | 8700 to 9100  |
 * | three digs, ash thrown off on arcs                                   | 9100 to 10060 |
 * | the shovel lifts; the barrel rises and hums                          | 10060 to 11210|
 * | the barrel sinks                                                     | 11210 to 11460|
 * | the X and the cords step down and retract                            | 11460 to 12160|
 * | the shovel sinks into the heap, the rocks roll back, the mitten home | 12160 to 12960|
 * | rest                                                                 | 12960 to 13260|
 */
import { Beats, Canvas, asciiLine, cellArc, cruise, cubicOut, lineShare, place, quadInOut, scroll, within, wrap, type GlowStep, type Tone } from '#lib/scene.js';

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
	start: number;
	/** Ms a character as it types. */
	ms: number;
	/**
	 * When it leaves: scrolled a row up and wiped there, wiped where it stands, or typed over by the
	 * next line, which starts then (the finger going back down the note).
	 */
	out: number;
	how: 'scroll' | 'wipe' | 'over';
	wipeMs?: number;
	quiet?: boolean;
	marks?: Mark[];
}

/** Ms per character while a scrolled line wipes, after a short hold on the row above. */
const SCROLL_WIPE = 6;
const SCROLL_HOLD = 60;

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

const typedOf = (line: NoteLine, at: number) => Math.max(0, Math.min(line.text.length, Math.floor((at - line.start) / line.ms)));

function drawNote(set: SetCell, lines: NoteLine[], at: number) {
	lines.forEach((line, k) => {
		if (at < line.start) return;
		const n = line.text.length;
		const typed = typedOf(line, at);
		let y = NOTE_ROW;
		let from = 0;
		let shown = typed;
		let quiet = false;
		if (at >= line.out) {
			if (line.how === 'over') from = typedOf(lines[k + 1], at);
			else if (line.how === 'scroll') {
				y = NOTE_ROW - 1;
				quiet = true;
				shown = Math.min(typed, n - Math.max(0, Math.floor((at - line.out - SCROLL_HOLD) / SCROLL_WIPE)));
			} else shown = Math.min(typed, n - Math.floor((at - line.out) / (line.wipeMs ?? 7)));
		}
		for (let i = from; i < shown; i++) if (line.text[i] !== ' ') set(i, y, line.text[i], quiet ? 'dim' : noteTone(line, i, at));
	});
}

// ---- Shared parts ----

type SetCell = (x: number, y: number, ch: string, tone: Tone, glow?: GlowStep) => void;
type Light = (x: number, y: number, ch: string, level: number, tone: Tone) => void;

/** The inner cells of a line between two spots: the spots themselves keep their letters. */
const inner = (a: V, b: V) => asciiLine(a, b).slice(1, -1);

/** An arrow stepping out from `from` toward `to`: its first `shown` shaft cells, the last a head. */
function drawArrow(set: SetCell, from: V, to: V, shown: number) {
	const cells = inner(from, to).slice(0, Math.max(0, shown));
	const head = to.y > from.y ? 'v' : '^';
	cells.forEach((c, k) => set(c.x, c.y, k === cells.length - 1 ? head : c.ch, 'mid'));
}

/** Ms an arrow takes per cell. */
const ARROW_CELL = 80;
/** Shaft cells shown `u` ms into an arrow of `n`: one per `ARROW_CELL`; the spot lands a cell later. */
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
const I_C = idle.push(450, { kind: 'C unknown' });
const I_TYPE_C = idle.push(520, { kind: 'type C' });
const I_D = idle.push(430, { kind: 'D unknown' });
const I_TYPE_D = idle.push(520, { kind: 'type D' });
const I_K = idle.push(380, { kind: 'K known' });
const I_KD = idle.push(760, { kind: 'arrow K to D' });
const I_FLIP_C = idle.push(260, { kind: 'back to C' });
const I_DC = idle.push(760, { kind: 'arrow D to C' });
const I_FLIP_S = idle.push(260, { kind: 'back to S' });
const I_CORD = idle.push(550, { kind: 'cord' });
const I_BEAD = idle.push(360, { kind: 'bead' });
const I_TRIP = idle.push(TRIP_MS, { kind: 'trip' });
const I_PRESS = idle.push(240, { kind: 'press' });
const I_RISE = idle.push(300, { kind: 'rise' });
const I_FLARE = idle.hold(600, { kind: 'flare' });
const I_SINK = idle.push(300, { kind: 'sink' });
const I_ROLL = idle.push(300, { kind: 'roll back' });
const I_RETRACT = idle.push(900, { kind: 'retract' });
idle.push(300, { kind: 'rest' });

export const PERIOD = idle.length;
/** At rest: the chain found, the shovel up out of the heap, flaring. */
export const STILL = idle.held;

const KD_CELLS = inner(K, D).length;
const DC_CELLS = inner(D, C).length;
const D_LAND = I_KD + (KD_CELLS + 1) * ARROW_CELL;
const C_LAND = I_DC + (DC_CELLS + 1) * ARROW_CELL;
const S_LAND = I_PRESS + 200;
const CORD_MS = 500;

const IDLE_NOTE: NoteLine[] = [
	{ text: 'Q is +2,+0 from R', start: I_FLICK, ms: 10, out: I_FLICK + 200, how: 'scroll', quiet: true },
	{ text: 'M is between N and F', start: I_FLICK + 200, ms: 9, out: I_TYPE_S, how: 'scroll', quiet: true },
	{
		text: 'S is between P and C',
		start: I_TYPE_S,
		ms: 30,
		out: I_C + 300,
		how: 'scroll',
		marks: [
			{ i: 13, at: I_P, kind: 'ice' },
			{ i: 19, at: I_C, kind: 'red' }
		]
	},
	{ text: 'C is -1,-3 from D', start: I_TYPE_C, ms: 30, out: I_D + 300, how: 'scroll', marks: [{ i: 16, at: I_D, kind: 'red' }] },
	{
		text: 'D is +0,+3 from K',
		start: I_TYPE_D,
		ms: 30,
		out: I_FLIP_C,
		how: 'over',
		marks: [
			{ i: 16, at: I_K, kind: 'ice' },
			{ i: 0, at: D_LAND, kind: 'ice' }
		]
	},
	{
		text: 'C is -1,-3 from D',
		start: I_FLIP_C,
		ms: 12,
		out: I_FLIP_S,
		how: 'over',
		marks: [
			{ i: 16, at: 0, kind: 'ice' },
			{ i: 0, at: C_LAND, kind: 'ice' }
		]
	},
	{
		text: 'S is between P and C',
		start: I_FLIP_S,
		ms: 12,
		out: I_RETRACT + 600,
		how: 'wipe',
		wipeMs: 10,
		marks: [
			{ i: 13, at: 0, kind: 'ice' },
			{ i: 19, at: 0, kind: 'ice' },
			{ i: 0, at: S_LAND, kind: 'ice' }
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
	if (t >= I_RETRACT) share = 1 - within(t, I_RETRACT, 300);
	for (const c of lineShare(inner(P, C), share)) set(c.x, c.y, c.ch, 'cool');

	// The arrows, each stepping out from its known spot and back at the reset.
	const kd = t >= I_RETRACT + 600 ? arrowBack(t - I_RETRACT - 600, KD_CELLS, 300) : t >= I_KD ? arrowShown(t - I_KD, KD_CELLS) : 0;
	const dc = t >= I_RETRACT + 300 ? arrowBack(t - I_RETRACT - 300, DC_CELLS, 300) : t >= I_DC ? arrowShown(t - I_DC, DC_CELLS) : 0;
	drawArrow(set, K, D, kd);
	drawArrow(set, D, C, dc);

	drawRocks(set, rocksAt(t, I_PRESS + 80, I_ROLL + 150));

	// The found spots land in text with a puff of ash beside them, and step down at the reset.
	if (t >= D_LAND && t < I_RETRACT + 600) set(D.x, D.y, 'D', t >= I_RETRACT + 500 ? 'dim' : 'text');
	if (t >= C_LAND && t < I_RETRACT + 300) set(C.x, C.y, 'C', t >= I_RETRACT + 200 ? 'dim' : 'text');
	if (t >= S_LAND && t < I_ROLL + 120) set(S.x, S.y, 'S', t >= I_ROLL ? 'dim' : 'text');
	if (t >= D_LAND && t < D_LAND + 150) set(D.x + 1, D.y, ',', 'dim');
	if (t >= C_LAND && t < C_LAND + 150) set(C.x + 1, C.y, ',', 'dim');

	// The plumb bead: drops onto the heap over the cord's middle, then into the spot as the rocks part.
	if (t >= I_BEAD && t < S_LAND) set(S.x, t < I_BEAD + 120 ? 2 : t < I_PRESS + 80 ? 3 : 4, 'v', 'mid');

	drawStake(set, light, P, 'P', t >= I_P ? stakeLevel(t - I_P) : 0);
	drawStake(set, light, K, 'K', t >= I_K ? stakeLevel(t - I_K) : 0);

	const { hand, shovel } = idleHand(t);
	drawShovel(set, light, shovel);
	drawHand(set, hand);
	drawNote(set, IDLE_NOTE, t);
}

// ---- Hover ----

const hover = new Beats<{ kind: string }>();
const H_TYPE = 25;
hover.push(300, { kind: 'rest' });
const H_TYPE_X = hover.push(20 * H_TYPE, { kind: 'type X' });
const H_P = hover.push(300, { kind: 'P known' });
const H_Y = hover.push(450, { kind: 'Y unknown' });
const H_TYPE_Y = hover.push(430, { kind: 'type Y' });
const H_Z = hover.push(430, { kind: 'Z unknown' });
const H_TYPE_Z = hover.push(20 * H_TYPE, { kind: 'type Z' });
const H_K = hover.push(300, { kind: 'K known' });
const H_X = hover.push(450, { kind: 'X unknown' });
const H_TRAIL = hover.push(700, { kind: 'circle' });
const H_WIPE = hover.push(200, { kind: 'wipe' });
const H_CORDS = hover.push(750, { kind: 'cords' });
const H_NEAR = hover.push(650, { kind: 'near miss' });
const H_SLIDE = hover.push(1100, { kind: 'slide' });
const H_LOCK = hover.hold(700, { kind: 'lock' });
const H_TRIP = hover.push(TRIP_MS, { kind: 'trip' });
const H_PRESS = hover.push(240, { kind: 'press' });
const H_RISE = hover.push(300, { kind: 'rise' });
const H_DOWN = hover.push(400, { kind: 'carry down' });
const DIG = 320;
const H_DIGS = hover.push(3 * DIG, { kind: 'digs' });
const H_LIFT = hover.push(250, { kind: 'lift' });
const H_BARREL = hover.push(900, { kind: 'barrel' });
const H_SINK = hover.push(250, { kind: 'barrel sinks' });
const H_UNLOCK = hover.push(700, { kind: 'unlock' });
const H_RETURN = hover.push(800, { kind: 'shovel back' });
hover.push(300, { kind: 'rest' });

export const HOVER = hover.length;
/** Under reduced motion, hovered: the three cords pulled tight, crossing at the giant X. */
export const HOVER_STILL = hover.held;

const RING_AT = H_WIPE + 120;
/** The cords draw in one after another: X to K, the arrow Z to Y, P to Y. */
const XK_AT = H_CORDS;
const XK_MS = 250;
const ZY_AT = H_CORDS + 250;
const PY_AT = ZY_AT + 3 * ARROW_CELL;
const PY_MS = 250;
const STAMP = H_LOCK + 100;
const ARMS = [
	{ x: 6, y: 6, ch: '\\' },
	{ x: 8, y: 6, ch: '/' },
	{ x: 6, y: 8, ch: '/' },
	{ x: 8, y: 8, ch: '\\' }
];

const HOVER_NOTE: NoteLine[] = [
	{
		text: 'X is between P and Y',
		start: H_TYPE_X,
		ms: H_TYPE,
		out: H_Y + 300,
		how: 'scroll',
		marks: [
			{ i: 13, at: H_P, kind: 'ice' },
			{ i: 19, at: H_Y, kind: 'red' }
		]
	},
	{ text: 'Y is +0,+1 from Z', start: H_TYPE_Y, ms: H_TYPE, out: H_Z + 300, how: 'scroll', marks: [{ i: 16, at: H_Z, kind: 'red' }] },
	{
		text: 'Z is between X and K',
		start: H_TYPE_Z,
		ms: H_TYPE,
		out: H_X + 300,
		how: 'scroll',
		marks: [
			{ i: 19, at: H_K, kind: 'ice' },
			{ i: 13, at: H_X, kind: 'red' }
		]
	},
	{ text: 'X > Y > Z > X', start: H_TRAIL, ms: 30, out: H_WIPE, how: 'wipe', wipeMs: 8, marks: [{ i: 12, at: H_TRAIL + 420, kind: 'stay' }] }
];

/** X's height in map units: the guess, then pulled up past the fit by a row and settling on it. */
function heightAt(h: number): number {
	if (h < H_SLIDE) return 3;
	const s = (h - H_SLIDE) / 1100;
	if (s >= 1) return 2;
	if (s < 0.7) return 3 - (4 / 3) * cubicOut(s / 0.7);
	return 5 / 3 + (1 / 3) * quadInOut((s - 0.7) / 0.3);
}

/** The cords' glow step: faint while slack, lit as they pull, flaring at the lock, then stepping down. */
function cordStep(h: number): GlowStep {
	if (h < H_SLIDE) return 1;
	if (h < H_LOCK) return 2;
	if (h < H_UNLOCK) return keyed(h - H_LOCK, [[0, 3], [60, 4], [200, 3]]) as GlowStep;
	return keyed(h - H_UNLOCK, [[0, 2], [150, 1]]) as GlowStep;
}

/** A cord's share drawn in from its first end, and reeled in from its far end at the unlock. */
function cordShare(h: number, at: number, ms: number): number {
	if (h >= H_UNLOCK + 250) return 1 - within(h, H_UNLOCK + 250, 350);
	return within(h, at, ms);
}

/** The shovel and the mitten through the dig. */
function hoverHand(h: number): { hand: Hand; shovel: Shovel | null } {
	const home = { hand: { at: HOME, grip: false }, shovel: null };
	if (h < H_TRIP) return home;
	if (h < H_PRESS) return { hand: { at: along(TO_HEAP, h - H_TRIP, TRIP_MS), grip: false }, shovel: null };
	if (h < H_DOWN) return pressAndRise(h, H_PRESS, H_RISE, LIT)!;
	/** The mitten's row, the handle a row below it. */
	const at = (y: number, shaft = true, level = LIT) => ({ hand: { at: { x: 7, y }, grip: true }, shovel: { top: { x: 7, y: y + 1 }, shaft, level } });
	if (h < H_DIGS) return at(1 + Math.min(3, Math.floor((h - H_DOWN) / 100)));
	if (h < H_LIFT) return at((h - H_DIGS) % DIG < 130 ? 5 : 4);
	if (h < H_RETURN) return at(h < H_LIFT + 100 ? 4 : 3);
	const u = h - H_RETURN;
	if (u < 100) return at(3, false, FAINT);
	if (u < 250) return { hand: { at: { x: 7, y: 3 }, grip: u < 120 }, shovel: null };
	return { hand: { at: along(FROM_HEAP, u - 250, TRIP_MS), grip: false }, shovel: null };
}

/** The ash a dig throws off: a fleck on an arc out over the left of the map, clear of the rocks, the spots and the stake. */
const ASH = (() => {
	const taken = new Set<string>([...UNITS, ...ROCKS_ROLLED, { x: P.x - 1, y: P.y }, { x: P.x + 1, y: P.y }, ...ARMS].map((c) => `${c.x},${c.y}`));
	return cellArc({ x: 6, y: 5 }, { x: -2, y: 5 }, { mask: (x, y) => taken.has(`${x},${y}`), top: 0 });
})();
const ASH_MS = 350;

/** The barrel's glow, `u` ms after it starts rising: up to bright, then breathing between bright and lit. */
const barrelLevel = (u: number) => (u < 60 ? FAINT : u < 120 ? LIT : Math.floor((u - 120) / 400) % 2 === 0 ? BRIGHT : LIT);

function drawHover(set: SetCell, light: Light, h: number) {
	drawBase(set);

	const v = heightAt(h);
	const X = { x: 7, y: Math.round(1 + 3 * v) };
	const Z = { x: 13, y: Math.round(1 + 1.5 * v) };
	const Y = { x: 13, y: Math.round(4 + 1.5 * v) };
	const mid = { x: 7, y: Math.round(5.5 + 0.75 * v) };
	const step = cordStep(h);

	// The cords: X to K (Z rides at its middle), P to Y (its middle the tick), and the arrow Z to Y.
	const xk = cordShare(h, XK_AT, XK_MS);
	const py = cordShare(h, PY_AT, PY_MS);
	for (const c of lineShare(inner(X, K), xk)) set(c.x, c.y, c.ch, 'violet', step);
	for (const c of lineShare(inner(P, Y), py)) set(c.x, c.y, c.ch, 'violet', step);
	const zyCells = inner(Z, Y).length;
	const zy = h >= H_UNLOCK + 250 ? arrowBack(h - H_UNLOCK - 250, zyCells, 150) : h >= ZY_AT ? arrowShown(h - ZY_AT, zyCells) : 0;
	drawArrow(set, Z, Y, zy);

	drawRocks(set, rocksAt(h, H_PRESS + 80, H_RETURN + 200));

	const stepDown = h >= H_UNLOCK + 250;
	if (xk >= 0.5) set(Z.x, Z.y, 'Z', stepDown ? 'dim' : 'text');
	if (h >= ZY_AT + (zyCells + 1) * ARROW_CELL && h < H_UNLOCK + 300) set(Y.x, Y.y, 'Y', stepDown ? 'dim' : 'text');

	// The near miss: the cord's middle, and the red gap down to X while they do not meet.
	if (py >= 0.5 && h < STAMP) {
		set(mid.x, mid.y, '+', 'violet', step);
		if (h < H_LOCK) for (let y = mid.y + 1; y < X.y; y++) set(X.x, y, ':', 'red');
	}

	// X: a ring until it fits, then the giant X, stamped and stepping down arm by arm.
	if (h >= RING_AT && h < STAMP) set(X.x, X.y, 'o', 'text');
	if (h >= STAMP && h < H_UNLOCK + 260) set(X.x, X.y, 'X', h >= H_UNLOCK + 200 ? 'dim' : 'hot');
	ARMS.forEach((a, i) => {
		if (h >= STAMP + 60 && h < H_UNLOCK + 50 * i) set(a.x, a.y, a.ch, 'hot');
	});

	// The ash thrown off each dig.
	for (let i = 0; i < 3; i++) {
		const u = h - (H_DIGS + i * DIG + 130);
		if (u >= 0 && u < ASH_MS) {
			const c = ASH.at(u / ASH_MS);
			set(c.x, c.y, "'", 'dim');
		}
	}

	// The barrel rises out of the X a row at a time, its glow breathing, and sinks back.
	const bu = h - H_BARREL;
	const su = h - H_SINK;
	if (bu >= 0 && su < 160) {
		const y = su >= 80 ? 8 : su >= 0 ? 7 : bu < 120 ? 8 : 7;
		set(6, y, '(', 'violet');
		set(8, y, ')', 'violet');
		light(7, y, '=', su >= 80 ? FAINT : su >= 0 ? LIT : barrelLevel(bu), 'violet');
	}

	drawStake(set, light, P, 'P', h >= H_P ? stakeLevel(h - H_P) : 0);
	drawStake(set, light, K, 'K', h >= H_K ? stakeLevel(h - H_K) : 0);

	const { hand, shovel } = hoverHand(h);
	drawShovel(set, light, shovel);
	drawHand(set, hand);
	drawNote(set, HOVER_NOTE, h);
}

// ---- Scenery ----

/** Lava down a flank, `~` hot and `-` warm; the river along the bottom; ash and smoke. */
const LAVA = ')()) ()))( ';
const RIVER = '=-===-==--===-= ';
const ASH_LEN = 23;
const SMOKE = "'  . '   .'  ";
/** The glyphs drawn in `hot`; the rest of the lava is `warm`. */
const HOT = new Set([')', '=']);

function scenery(canvas: Canvas, t: number, ox: number, oy: number) {
	const flow = scroll(t, LAVA.length, { period: PERIOD, ms: 380 });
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
				if (ch !== ' ') canvas.set(x, y, ch, HOT.has(ch) ? 'hot' : 'warm');
				continue;
			}
			// The flanks rise toward the core's middle; the slope is two cells out from the core's top corners.
			const left = -2 - ry;
			const right = core.cols + 1 + ry;
			if (rx === left) canvas.set(x, y, '/', 'line');
			else if (rx === right) canvas.set(x, y, '\\', 'line');
			else if (rx > left && rx < right) {
				// On the mountain: lava tongues creeping down every sixth column out from the core.
				const out = rx < 0 ? -rx - 1 : rx - core.cols;
				if (out >= 0 && wrap(out, 6) === 2) {
					const ch = LAVA[wrap(ry - flow + out * 3, LAVA.length)];
					if (ch !== ' ') canvas.set(x, y, ch, HOT.has(ch) ? 'hot' : 'warm');
				} else if (wrap(x * 7 + (y - fall) * 3, ASH_LEN) === 0) canvas.set(x, y, '.', 'dim');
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
