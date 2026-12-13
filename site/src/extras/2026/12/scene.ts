/**
 * 2026, day 12, Unfathomable Workshop: the comic panel. The procession of Elves stands outside the
 * workshop's front door with crates held over their heads; one room of the folded workshop lies
 * between them and receiving at the back, a roofed hall with a lantern skylight where a lamp and the
 * Christmas magic glow. Under it all, Elves hammer at their benches.
 *
 * Mechanism (idle, part 1): you carry a crate across one plain room from its left doorway to its
 * right one, bumping a wall and backing out of a dead end before taking the short way round, and the
 * room's plate learns its crossing count.
 *
 * Twist (hover): the camera pulls back and that room is one letter in a square of letters; the walker
 * crosses the letters reusing each one's learned count (plus one step per doorway), and the sum
 * becomes the bigger room's count, eight times over, until the walker steps out into receiving.
 *
 * The rooms are made up for the panel; nothing comes from a puzzle input. Two kinds, `A` and `B`:
 *
 *   plain A   plain B   letters A   letters B
 *   ##.##     ##.##     BAB         ABA
 *   #...#     ##.##     ABA         BAB
 *   ..#..     .....     BAB         ABA
 *   #.#.#     ##.##
 *   ##.##     ##.##
 *
 * Checked by hand: plain A left to right is blocked straight ahead, a dead end down, and 6 up and
 * over; plain B is 4. A level's count crosses its middle row (A: `A B A`, B: `B A B`) with one step
 * per doorway between: A 6, 18, 54, 162, 486, 1458, 4374, 13122, 39366; B 4, 16, 52, 160, 484, 1456,
 * 4372, 13120.
 *
 * Core: 48 by 14 cells. Cols 0 to 8 the procession on a platform (rows 5 and 6, the crate above the
 * Elf); cols 10 to 37 the room (the plain room's 5 by 5 tiles of 4 by 2 cells at cols 14 to 33; the
 * letter room's 3 by 3 boxes of 9 by 3 cells with shared borders, a doorway gap mid side); cols 39 to
 * 47 receiving, its shutter in its left wall on rows 5 and 6. The walker always moves on row 6 (rows
 * 5 and 6 for the big sprite), the lane through every doorway. Row 0 holds the room's plate (`A` and
 * its count) and eight depth pips; rows 12 and 13 the benches, which run on past the core with the
 * procession as scenery.
 *
 * Tones, one job each: walls and box borders `line`, floor `dim`; the carrier `text` and its crate
 * `warm`; footprints `cool`; a bump or dead end `x` `red`; counts `ice` (the plate flares when one
 * lands, a box's lights while the walker crosses it); pips only once lit, `mid` then `cool`; the procession and the
 * bench Elves `mid`; receiving's lamp `warm`, the magic `violet`.
 *
 * | idle beat (9000 ms)                                                         | ms           |
 * | rest: the Elf on the left doorway tile steps from the line's tone to the   | 0 to 500     |
 * |   carrier's (0 to 300), plate `A 0`                                        |              |
 * | step in, count 1                                                           | 500 to 800   |
 * | try straight: leans into the wall, bumps back, a red `x` on the wall       | 800 to 1600  |
 * | try down: steps in (2), leans right into the wall, a red `x` where it      | 1600 to 2800 |
 * |   leans (as the straight try), back (1)                                    |              |
 * | up and over: five steps of 300, count 2 to 6                               | 2800 to 4300 |
 * | the plate's 6 flares and settles; held (`STILL` 4800)                      | 4300 to 5200 |
 * | out the right doorway: the shutter rolls up, the lamp steps up, the        | 5200 to 6800 |
 * |   carrier goes in under the roof, the magic glints, the shutter rolls down |              |
 * | footprints and `x` marks step off oldest first, the count rolls to 0       | 6800 to 8200 |
 * | the next Elf walks in onto the doorway tile, the line moves up 4 columns   | 8200 to 9000 |
 *
 * | hover beat (12800 ms)                                                      | ms             |
 * | rest, as idle's start                                                      | 0 to 300       |
 * | the short way at once, 6 steps of 250, plate `A 6`                         | 300 to 1800    |
 * | pull back 1: the room shrinks into box `A6`, the walker with it (two cells | 1800 to 2600   |
 * |   on the first scale, then a warm `o`)                                     |                |
 * |   `A6` (scales 27, 18, 12, 9 columns a box), pip 1 lights                  |                |
 * | across: doorway (7), `B4` lit, 11, doorway (12), `A6` lit, 18              | 2600 to 4400   |
 * | pull back 2, pip 2                                                         | 4400 to 5000   |
 * | across `B16` and `A18`: 19, 35, 36, 54                                     | 5000 to 6400   |
 * | levels 3 to 8, 500 each (pull back 260, across 240), up to 39366           | 6400 to 9400   |
 * | out the root's right doorway into receiving: shutter up, lamp, the crate   | 9400 to 10680  |
 * |   waits (`HOVER_STILL` 10200), steps through the shutter at 10350 as the   |                |
 * |   lamp flares and the magic glints, onto the floor inside (10420), and    |                |
 * |   steps off (10560 to 10630); once the flare settles the trail steps off  |                |
 * |   (10500)                                                                  |                |
 * | dive back in: eight zooms of 190, pips stepping off, the count stepping    | 10680 to 12200 |
 * |   down through each level's own count to the plain room's 6, the last box |                |
 * |   unfolding into the empty plain room                                     |                |
 * | the next Elf steps onto the doorway tile, as idle's seam; the 6 rolls to 0 | 12200 to 12800 |
 * |   (12300 to 12700)                                                        |                |
 *
 * A pull back's first scale is the old room as one whole box, its labels stepping down (faint ice, then
 * off in `dim`); at
 * the next its inner borders are all that is left of it; at the next it is a box with its own label.
 * The dive plays the same scales backwards with every label off in `dim`, a rewind (a faint step
 * leads into it).
 */
import { Canvas, cellGlow, clamp01, haloCells, lerp, place, quadInOut, wrap, type GlowStep, type Tone } from '#lib/scene.js';

export const core = { cols: 48, rows: 14 };
export const PERIOD = 9000;
/** At rest: through the plain room, the plate's 6 just landed. */
export const STILL = 4800;
export const HOVER = 12800;
/** Under reduced motion, hovered: level 8, the count 39366, every pip lit, the crate at the open shutter. */
export const HOVER_STILL = 10200;

type Letter = 'A' | 'B';
/** The plain faces: `#` wall, `.` floor. */
const PLAIN: Record<Letter, string[]> = {
	A: ['##.##', '#...#', '..#..', '#.#.#', '##.##'],
	B: ['##.##', '##.##', '.....', '##.##', '##.##']
};
/** The letter faces: each letter a room of the level below. */
const FACE: Record<Letter, string[]> = {
	A: ['BAB', 'ABA', 'BAB'],
	B: ['ABA', 'BAB', 'ABA']
};
const DEPTH = 8;
/** Each room's left to right count by level: level 0 is the plain face, then its middle row plus a step per doorway. */
const COUNT: Record<Letter, number[]> = { A: [6], B: [4] };
for (let level = 1; level <= DEPTH; level++)
	for (const k of ['A', 'B'] as const) COUNT[k].push([...FACE[k][1]].reduce((sum, c) => sum + COUNT[c as Letter][level - 1], 2));

/** Core columns and rows. */
const ROOM = { x0: 10, x1: 37, y0: 1, y1: 10 };
const LANE = 6;
const PLAIN_X = 14;
const PLAIN_Y = 1;
const TW = 4;
const TH = 2;
const RECV = 39;
const PLATE_X = 14;
const PIPS_X = 30;
const BENCH = 12;
/** Where the idle carrier's walk in ends, past the doorway; it is cut at the shutter's column (`RECV`). */
const INSIDE = RECV + 1;

const CRATE = '[=]';
const BODY = '/o\\';
/** Receiving, rows 2 to 9 from col 39: a hip roof with a lantern skylight; the shutter and the lights are drawn apart. */
const RECEIVING = ['.-------.', '|\\     /|', '| \\___/ |', '   | |  |', '   | |  |', '| /---\\ |', '|/     \\|', "'-------'"];
const LAMP = { x: 43, y: 5 };
const MAGIC = { x: 43, y: 6 };
/** A glow step as the level `Canvas.light` takes. */
const LEVEL: Record<GlowStep, number> = { 0: 0, 1: 0.2, 2: 0.5, 3: 1, 4: 1.3 };

/** A light that climbs and falls a glow step at a time: keys in time order, never two steps at once. */
class Track {
	private keys: [number, GlowStep][];
	constructor(start: GlowStep) {
		this.keys = [[-Infinity, start]];
	}
	at(t: number): GlowStep {
		let step = this.keys[0][1];
		for (const [k, s] of this.keys) {
			if (k > t) break;
			step = s;
		}
		return step;
	}
	/** Steps from where it stands to `step`, one step every `dt` ms from `t`. */
	to(t: number, step: GlowStep, dt = 70): this {
		let s = this.keys[this.keys.length - 1][1];
		let at = t;
		while (s !== step) {
			s = (s + Math.sign(step - s)) as GlowStep;
			this.keys.push([at, s]);
			at += dt;
		}
		return this;
	}
}

/** A path as keys of (ms, col, row); between keys it moves a whole cell at a time, easing in and out. */
type Key = readonly [number, number, number];
function along(keys: readonly Key[], t: number): [number, number] {
	for (let k = 1; k < keys.length; k++) {
		const [t1, x1, y1] = keys[k];
		const [t0, x0, y0] = keys[k - 1];
		if (t < t1) {
			const e = t <= t0 ? 0 : quadInOut((t - t0) / (t1 - t0));
			return [Math.round(lerp(x0, x1, e)), Math.round(lerp(y0, y1, e))];
		}
	}
	const last = keys[keys.length - 1];
	return [last[1], last[2]];
}

/** The sprite's top left on plain tile (i, j). */
const tile = (i: number, j: number): [number, number] => [PLAIN_X + i * TW, PLAIN_Y + j * TH];

/** A mark left on the plain room: a footprint on a floor tile or an `x` on a wall face, and when it steps off. */
interface Mark {
	x: number;
	y: number;
	kind: 'foot' | 'x';
	at: number;
	off: number;
}
const foot = (i: number, j: number, at: number): Omit<Mark, 'off'> => ({ x: tile(i, j)[0] + 1, y: tile(i, j)[1] + 1, kind: 'foot', at });

// ---- idle ----

const IDLE_WALK: Key[] = [
	[0, ...tile(0, 2)],
	[500, ...tile(0, 2)],
	[800, ...tile(1, 2)],
	[1000, 19, 5],
	[1100, ...tile(1, 2)],
	[1600, ...tile(1, 2)],
	[1900, ...tile(1, 3)],
	[2000, ...tile(1, 3)],
	[2120, 19, 7],
	[2200, 19, 7],
	[2300, ...tile(1, 3)],
	[2500, ...tile(1, 3)],
	[2800, ...tile(1, 2)],
	[3100, ...tile(1, 1)],
	[3400, ...tile(2, 1)],
	[3700, ...tile(3, 1)],
	[4000, ...tile(3, 2)],
	[4300, ...tile(4, 2)],
	[5300, ...tile(4, 2)],
	[6300, INSIDE, 5]
];
/** The count as it changes: a step in, one more down the dead end, back, then the five steps over. */
const IDLE_COUNT: [number, number][] = [
	[0, 0],
	[800, 1],
	[1900, 2],
	[2800, 1],
	[3100, 2],
	[3400, 3],
	[3700, 4],
	[4000, 5],
	[4300, 6]
];
const CLEAR = 6800;
const NEXT = 8200;
const IDLE_MARKS: Mark[] = [
	foot(0, 2, 500),
	{ x: 22, y: 6, kind: 'x' as const, at: 1000 },
	foot(1, 2, 1600),
	// The dead end: the lean right meets the wall beside its feet, as the straight try's does.
	{ x: 22, y: 8, kind: 'x' as const, at: 2120 },
	foot(1, 3, 2500),
	foot(1, 1, 3100),
	foot(2, 1, 3400),
	foot(3, 1, 3700),
	foot(3, 2, 4000),
	foot(4, 2, 5300)
].map((m, i) => ({ ...m, off: CLEAR + i * 130 }));
const IDLE_PLATE = new Track(2).to(4300, 4).to(4500, 2);
const IDLE_LAMP = new Track(0).to(5200, 3).to(6300, 4).to(6370, 3).to(6600, 0);
const IDLE_MAGIC = new Track(1).to(6300, 3).to(6510, 1);

// ---- hover ----

const HOVER_WALK: Key[] = [
	[0, ...tile(0, 2)],
	[300, ...tile(0, 2)],
	[550, ...tile(1, 2)],
	[800, ...tile(1, 1)],
	[1050, ...tile(2, 1)],
	[1300, ...tile(3, 1)],
	[1550, ...tile(3, 2)],
	[1800, ...tile(4, 2)]
];
const HOVER_MARKS: Mark[] = [foot(0, 2, 300), foot(1, 2, 550), foot(1, 1, 800), foot(2, 1, 1050), foot(3, 1, 1300), foot(3, 2, 1550)].map((m) => ({ ...m, off: Infinity }));

/**
 * A level of the hover: when its pull back starts, when each of its scales starts (ms into it), then
 * the crossing. A fast level's first scale is short: it only steps the old room's labels down.
 */
interface Level {
	level: number;
	pull: number;
	stages: number[];
	across: number;
	acrossDur: number;
}
const LEVELS: Level[] = [
	{ level: 1, pull: 1800, stages: [0, 200, 400, 600], across: 2600, acrossDur: 1800 },
	{ level: 2, pull: 4400, stages: [0, 150, 300, 450], across: 5000, acrossDur: 1400 },
	...Array.from({ length: DEPTH - 2 }, (_, k) => ({ level: k + 3, pull: 6400 + 500 * k, stages: [0, 50, 120, 190], across: 6660 + 500 * k, acrossDur: 240 }))
];
/** The box widths a pull back steps through: the old room as a whole box, then smaller, then a third. */
const SCALES = [27, 18, 12, 9];
const RECEIVE = 9400;
/** The crate goes in and the lamp flares; the trail steps off once the flare has settled. */
const IN_AT = 10350;
const TRAIL_OFF = 10500;
/** Between two footprints of the trail stepping off, per column. */
const TRAIL_STEP = 5;
const DIVE = 10680;
const ZOOM = 190;
const HOVER_NEXT = 12200;
/** The plate's 6 rolls back to 0 from here to just before the seam. */
const ROLL_DOWN = 12300;
/** The crate dot steps through the open shutter, onto the floor inside, then steps off a glow step at a time. */
const IN_STEP = 70;

const HOVER_PLATE = (() => {
	const track = new Track(2);
	for (const at of [1800, ...LEVELS.slice(1).map((l) => l.pull), RECEIVE]) track.to(at, 4, 50).to(at + 150, 2, 50);
	return track;
})();
const PIPS = Array.from({ length: DEPTH }, (_, k) =>
	new Track(0).to(LEVELS[k].pull, 2, 50).to(DIVE + ZOOM * (DEPTH - 1 - k), 0, 60)
);
const HOVER_LAMP = new Track(0).to(RECEIVE, 3).to(IN_AT, 4).to(IN_AT + 70, 3).to(IN_AT + 150, 0);
const HOVER_MAGIC = new Track(1).to(IN_AT, 3).to(IN_AT + 210, 1);

// ---- the state of a moment ----

type Quiet = 0 | 1;
/** What the room shows: the plain room, or root `A` at `level` with boxes `W` columns wide. */
interface View {
	level: number;
	W: number;
	/** The left middle box still draws the room it was (the first scales of a pull back). */
	content: boolean;
	/** The middle row box lit while the walker crosses it. */
	lit: number | null;
	/** Labels stepped down, a glow step at a time: 1 faint ice, 0 off (drawn in `dim`), as the old room merges and as the dive rewinds. */
	quiet?: Quiet;
}
interface Walker {
	x: number;
	y: number;
	/** `sprite` the carrier with its crate, `half` shrinking, `dot` the crate alone. */
	kind: 'sprite' | 'half' | 'dot';
	/** The dot's glow step as it steps off inside receiving; unset at full. */
	glow?: GlowStep;
}
interface State {
	view: View;
	walker: Walker | null;
	marks: Mark[];
	/** The box room's trail of footprints on the lane, up to this column; null on the plain room. */
	trail: number | null;
	/** The trail steps off from its left end from this ms on. */
	trailOff: number;
	count: number;
	plate: GlowStep;
	pips: GlowStep[];
	/** How many rows of the shutter are rolled up: 0 shut, 1 the lower row, 2 both. */
	shutter: number;
	lamp: GlowStep;
	magic: GlowStep;
	/** How far the procession has moved up, 0 to 1 (the front Elf walks onto the doorway tile). */
	queue: number;
	/** Ms since the loop began, while the Elf who just walked up stands on the doorway tile and takes the carrier's tones. */
	arrived: number;
	/** The time the marks and trail are read at. */
	now: number;
}

const PLAIN_VIEW: View = { level: 0, W: 27, content: false, lit: null };
const DARK = Array<GlowStep>(DEPTH).fill(0);

function shutter(t: number, open: number, close: number) {
	if (t < open || t >= close + 100) return 0;
	return t < open + 100 || t >= close ? 1 : 2;
}

function idleState(t: number): State {
	const [x, y] = along(IDLE_WALK, t);
	const count = t < CLEAR ? IDLE_COUNT.filter(([at]) => at <= t).at(-1)![1] : Math.round(6 * (1 - clamp01((t - CLEAR) / (NEXT - CLEAR - 200))));
	return {
		view: PLAIN_VIEW,
		walker: t < 6300 ? { x, y, kind: 'sprite' } : null,
		marks: IDLE_MARKS,
		trail: null,
		trailOff: Infinity,
		count,
		plate: IDLE_PLATE.at(t),
		pips: DARK,
		shutter: shutter(t, 5200, 6400),
		lamp: IDLE_LAMP.at(t),
		magic: IDLE_MAGIC.at(t),
		queue: t < NEXT ? 0 : (t - NEXT) / (PERIOD - NEXT),
		arrived: t,
		now: t
	};
}

function hoverState(h: number): State {
	const base: State = {
		view: PLAIN_VIEW,
		walker: null,
		marks: [],
		trail: null,
		trailOff: Infinity,
		count: 0,
		plate: HOVER_PLATE.at(h),
		pips: PIPS.map((p) => p.at(h)),
		shutter: shutter(h, RECEIVE, 10400),
		lamp: HOVER_LAMP.at(h),
		magic: HOVER_MAGIC.at(h),
		queue: 0,
		arrived: h,
		now: h
	};
	if (h < LEVELS[0].pull) {
		const [x, y] = along(HOVER_WALK, h);
		const count = HOVER_WALK.slice(2).filter(([at]) => at <= h).length;
		return { ...base, walker: { x, y, kind: 'sprite' }, marks: HOVER_MARKS, count };
	}
	const lv = LEVELS.find((l) => h < l.across + l.acrossDur);
	if (lv) {
		const before = COUNT.A[lv.level - 1];
		if (h < lv.across) {
			const stage = lv.stages.filter((at) => at <= h - lv.pull).length - 1;
			const W = SCALES[stage];
			// On the first scale the old room's labels step down: faint for its first half, off for its second.
			const quiet: Quiet | undefined = stage === 0 ? (h - lv.pull < lv.stages[1] / 2 ? 1 : 0) : undefined;
			const view: View = { level: lv.level, W, content: stage < 2, lit: null, quiet };
			// The walker keeps the full sprite while the room is still the plain room. When the room
			// first scales the sprite moves with it to the shrunk room's doorway, then shrinks there to
			// two cells, then to the crate alone at the next scale: it never shrinks ahead of the room.
			if (lv.level === 1 && stage === 0) {
				const [x, y] = tile(4, 2);
				return { ...base, view: PLAIN_VIEW, walker: { x, y, kind: 'sprite' }, marks: HOVER_MARKS, count: before };
			}
			if (lv.level === 1 && stage === 1) {
				const kind = h - lv.pull - lv.stages[1] < 100 ? 'sprite' : 'half';
				return { ...base, view, walker: { x: ROOM.x0 + W - 1, y: LANE - 1, kind }, trail: null, count: before };
			}
			return { ...base, view, walker: { x: ROOM.x0 + W, y: LANE, kind: 'dot' }, trail: ROOM.x0 + W, count: before };
		}
		// Across: two crossings, each a doorway step (+1) then the box's own count.
		const half = lv.acrossDur / 2;
		const u = h - lv.across;
		const seg = u < half ? 0 : 1;
		const su = (u - seg * half) / half;
		const x0 = ROOM.x0 + 9 * (seg + 1);
		const letter = FACE.A[1][seg + 1] as Letter;
		const start = seg === 0 ? before : before + 1 + COUNT.B[lv.level - 1];
		const value = COUNT[letter][lv.level - 1];
		let x: number;
		let count: number;
		let lit: number | null = null;
		if (su < 0.2) {
			const e = quadInOut(su / 0.2);
			x = Math.round(lerp(x0, x0 + 1, e));
			count = start + (e >= 0.5 ? 1 : 0);
		} else {
			// The count rolls with the walker's own easing, so it lands as the walker reaches the doorway.
			const k = quadInOut((su - 0.2) / 0.8);
			x = Math.round(lerp(x0 + 1, x0 + 9, k));
			count = Math.round(lerp(start + 1, start + 1 + value, k));
			lit = seg + 1;
		}
		return { ...base, view: { level: lv.level, W: 9, content: false, lit }, walker: { x, y: LANE, kind: 'dot' }, trail: x, count };
	}
	if (h < DIVE) {
		// The crate waits in the corridor while the shutter rolls up, and goes in as the lamp flares: a
		// cell into the open shutter, a cell onto the floor inside, then it steps off a glow step at a time.
		const x = h < 9700 ? ROOM.x1 : h < IN_AT ? ROOM.x1 + 1 : h < IN_AT + IN_STEP ? RECV : RECV + 1;
		const glow: GlowStep | undefined = h < IN_AT + 3 * IN_STEP ? undefined : h < IN_AT + 4 * IN_STEP ? 1 : 0;
		return {
			...base,
			// The labels step down to faint just before the dive draws them off.
			view: { level: DEPTH, W: 9, content: false, lit: null, quiet: h >= DIVE - IN_STEP ? 1 : undefined },
			walker: glow === 0 ? null : { x, y: LANE, kind: 'dot', glow },
			trail: Math.min(x, ROOM.x1),
			trailOff: TRAIL_OFF,
			count: COUNT.A[DEPTH]
		};
	}
	if (h < HOVER_NEXT) {
		// Dive back in: each zoom grows the left middle box until it is the whole room again.
		const z = Math.floor((h - DIVE) / ZOOM);
		const level = DEPTH - z;
		const zu = (h - DIVE - z * ZOOM) / ZOOM;
		const stage = Math.min(2, Math.floor(zu * 3));
		// A rewind through the levels' own counts: each held while its room grows, then the one below,
		// down to the plain room's own 6.
		const count = stage < 2 ? COUNT.A[level] : COUNT.A[level - 1];
		const view: View =
			stage === 0
				? { level, W: 12, content: false, lit: null, quiet: 0 }
				: stage === 1
					? { level, W: 18, content: true, lit: null, quiet: 0 }
					: level > 1
						? { level: level - 1, W: 9, content: false, lit: null, quiet: 0 }
						: PLAIN_VIEW;
		return { ...base, view, count };
	}
	// The plain room's 6 holds a moment, then rolls back to 0 a digit at a time, as idle's does.
	const count = Math.round(COUNT.A[0] * (1 - clamp01((h - ROLL_DOWN) / (HOVER - 100 - ROLL_DOWN))));
	return { ...base, count, queue: (h - HOVER_NEXT) / (HOVER - HOVER_NEXT) };
}

// ---- drawing ----

type Put = (x: number, y: number, ch: string, tone?: Tone, glow?: GlowStep) => void;

function drawPlain(put: Put) {
	PLAIN.A.forEach((row, j) =>
		[...row].forEach((ch, i) => {
			const [x, y] = tile(i, j);
			if (ch === '#') {
				for (let dy = 0; dy < TH; dy++) for (let dx = 0; dx < TW; dx++) put(x + dx, y + dy, '#', 'line');
			} else put(x + 1, y + 1, '.', 'dim');
		})
	);
}

/** The plain room shrunk into a box 18 columns wide: tiles of 3 by 1, its middle row on the lane. */
function drawMini(put: Put) {
	PLAIN.A.forEach((row, j) =>
		[...row].forEach((ch, i) => {
			if (ch === '#') for (let dx = 0; dx < 3; dx++) put(12 + 3 * i + dx, LANE - 2 + j, '#', 'line');
		})
	);
}

/**
 * Root `A` at `level`: a square of nine boxes `W` columns wide and a third as tall, with shared
 * borders and a doorway gap mid side, the left middle box's lane on row 6, clipped to the room. Each
 * box shows its letter and the count it learned a level below.
 */
function drawRoom(put: Put, level: number, W: number, view: { content: boolean; lit: number | null; labels: boolean; quiet?: Quiet }) {
	const H = W / 3;
	const top1 = LANE - Math.round((H * 5) / 9);
	const laneOff = LANE - top1;
	const inRoom = (x: number, y: number) => x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1;
	const clipped: Put = (x, y, ch, tone, glow) => {
		if (inRoom(x, y)) put(x, y, ch, tone, glow);
	};
	if (view.content) {
		if (level === 1) {
			if (W === 27) return drawPlain(clipped);
			drawMini(clipped);
		} else if (W === 27) drawRoom(clipped, level - 1, 9, { content: false, lit: null, labels: true, quiet: view.quiet ?? 1 });
		else drawRoom(clipped, level - 1, W / 3, { content: false, lit: null, labels: false });
	}
	for (let j = 0; j < 3; j++)
		for (let i = 0; i < 3; i++) {
			const left = ROOM.x0 + W * i;
			const top = top1 + H * (j - 1);
			// A doorway mid side, except on the room's own outer walls, which keep only their middle ones.
			const gap = Math.floor(W / 2);
			for (let g = 0; g <= W; g++) {
				const door = (g === gap || g === gap + 1) && i === 1;
				const inner = g === gap || g === gap + 1;
				const ch = g === 0 || g === W ? '+' : '-';
				if (!(inner && (j > 0 || door))) clipped(left + g, top, ch, 'line');
				if (!(inner && (j < 2 || door))) clipped(left + g, top + H, ch, 'line');
			}
			for (let dy = 1; dy < H; dy++) {
				const lane = dy === laneOff;
				if (!(lane && (i > 0 || j === 1))) clipped(left, top + dy, '|', 'line');
				if (!(lane && (i < 2 || j === 1))) clipped(left + W, top + dy, '|', 'line');
			}
			if (!view.labels || (view.content && i === 0 && j === 1)) continue;
			const letter = FACE.A[j][i] as Letter;
			const text = `${letter}${COUNT[letter][level - 1]}`;
			if (text.length + 2 > W - 1) continue;
			const lx = left + 1 + Math.floor((W - 1 - text.length) / 2);
			const ly = top + laneOff - 1;
			// A label clear of the room's clip edge by a cell, so none sits half in, half out.
			if (!inRoom(lx - 1, ly) || !inRoom(lx + text.length, ly)) continue;
			// The old room's labels step down as it becomes one box, before they merge: faint ice, then
			// off in `dim`, a step at a time and readable at each, so they leave from the quiet base tone.
			const glow = view.quiet !== undefined ? view.quiet : view.lit === i && j === 1 ? 3 : undefined;
			[...text].forEach((ch, d) => put(lx + d, ly, ch, glow === 0 ? 'dim' : 'ice', glow === 0 ? undefined : glow));
		}
}

/** The bench rows: an Elf hammering beside a bench with a toy on it, every 10 columns. */
function bench(put: Put, x: number, y: number, t: number) {
	const u = wrap(x, 10);
	const unit = Math.floor(x / 10);
	const row = wrap(y - BENCH, 3);
	if (row === 0) {
		if (u === 1) put(x, y, 'o', 'mid');
		else if (u === 2) put(x, y, wrap(t + unit * 230, 600) < 450 ? '/' : '-', 'mid');
		else if (u === 4 || u === 6) put(x, y, '_', 'line');
		else if (u === 5) put(x, y, 'n', 'dim');
	} else if (row === 1) {
		if (u === 1) put(x, y, '^', 'mid');
		else if (u === 4 || u === 6) put(x, y, '|', 'line');
	}
}

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const put: Put = (x, y, ch, tone, glow) => canvas.set(ox + x, oy + y, ch, tone, glow);
	const s = hover === null ? idleState(t) : hoverState(hover);

	// The workshop around the room: benches above, below and to the right, and on the platform's left
	// the procession running on, its rows kept clear of benches.
	for (let y = -oy; y < grid.rows - oy; y++)
		for (let x = -ox; x < grid.cols - ox; x++) {
			const outside = y < 0 || y >= core.rows || x >= core.cols;
			const open = y >= BENCH || outside || (x <= 8 && !(y >= 3 && y <= 7));
			if (open && !(x < 10 && y >= 3 && y <= 7)) bench(put, x, y, t);
		}
	for (let x = -ox; x <= 9; x++) put(x, LANE + 1, '_', 'line');
	const q = quadInOut(s.queue);
	for (let k = 1; 5 - 4 * k >= -ox - 7; k++) {
		const x = 5 - 4 * k + Math.round(4 * q);
		canvas.sprite(ox + x, oy + LANE - 1, [CRATE, BODY], 'mid');
	}

	// The room.
	if (s.view.level === 0) drawPlain(put);
	else drawRoom(put, s.view.level, s.view.W, { content: s.view.content, lit: s.view.lit, labels: true, quiet: s.view.quiet });

	// The front of the line waits its turn, then walks in onto the doorway tile, still in the line's
	// tone; once it stands there (the loop's first moments) it steps into the carrier's tones.
	const front = Math.round(lerp(5, PLAIN_X, q));
	canvas.sprite(ox + front, oy + LANE - 1, [CRATE, BODY], 'mid');

	// Marks on the plain room: footprints cool, bumps red; each steps off a glow step at a time.
	if (s.view.level === 0)
		for (const m of s.marks) {
			if (s.now < m.at) continue;
			const fading = s.now >= m.off;
			if (s.now >= m.off + 70) continue;
			if (m.kind === 'foot') put(m.x, m.y, ':', 'cool', fading ? 1 : 2);
			else put(m.x, m.y, 'x', 'red', fading ? 1 : 2);
		}

	// The box room's trail: a footprint every other cell along the lane, stepping off from the left.
	if (s.trail !== null)
		for (let x = ROOM.x0 + 1; x < s.trail; x += 2) {
			const off = s.trailOff + (x - ROOM.x0 - 1) * TRAIL_STEP;
			if (s.now >= off + 50) continue;
			put(x, LANE, '.', 'cool', s.now >= off ? 1 : 2);
		}

	// The corridor to receiving, and receiving itself. While the room is mid scale its right wall lies
	// past the clip, so no corridor joins it then.
	const plainRoom = s.view.level === 0 || (s.view.level === 1 && s.view.content && s.view.W === 27);
	const corridor = plainRoom ? PLAIN_X + 5 * TW : ROOM.x0 + 3 * s.view.W === ROOM.x1 ? ROOM.x1 + 1 : RECV;
	for (let x = corridor; x < RECV; x++) {
		put(x, LANE - 2, '-', 'line');
		put(x, LANE + 1, '-', 'line');
	}
	RECEIVING.forEach((row, dy) => canvas.sprite(ox + RECV, oy + 2 + dy, [row], 'line'));
	if (s.shutter < 2) put(RECV, LANE - 1, '=', 'line');
	if (s.shutter < 1) put(RECV, LANE, '=', 'line');
	// The lamp, its halo kept inside receiving's walls: it lights the hall, not the shutter or the lane.
	const lamp = cellGlow(LEVEL[s.lamp], 'warm');
	lamp.rings.forEach((ring, r) => {
		for (const [dx, dy] of haloCells(r + 1)) {
			const [x, y] = [LAMP.x + dx, LAMP.y + dy];
			if (x > RECV && x < RECV + 8 && canvas.lines[oy + y]?.[ox + x] === ' ') put(x, y, ring.glyph, ring.tone, ring.step);
		}
	});
	put(LAMP.x, LAMP.y, 'o', lamp.tone, lamp.step);
	const magic = cellGlow(LEVEL[s.magic], 'violet');
	put(MAGIC.x, MAGIC.y, '*', magic.tone, magic.step);

	// The walker: at the shutter's column it passes through the doorway, between the jambs, and is in.
	const w = s.walker;
	const walk: Put = (x, y, ch, tone, glow) => {
		if (x < RECV) put(x, y, ch, tone, glow);
	};
	if (w?.kind === 'sprite') {
		// The Elf who just walked up from the line steps from its tone to the carrier's: faint, then lit.
		const [glow, line] = s.arrived < 60 ? [undefined, true] : s.arrived < 180 ? [1 as const, true] : s.arrived < 300 ? [1 as const, false] : [undefined, false];
		[...CRATE].forEach((ch, d) => walk(w.x + d, w.y, ch, line ? 'mid' : 'warm', glow));
		[...BODY].forEach((ch, d) => walk(w.x + d, w.y + 1, ch, line ? 'mid' : 'text', glow));
	} else if (w?.kind === 'half') {
		walk(w.x + 1, w.y, '=', 'warm');
		walk(w.x + 1, w.y + 1, 'o', 'text');
	} else if (w?.kind === 'dot') put(w.x, w.y, 'o', 'warm', w.glow);

	// The plate and the depth pips.
	put(PLATE_X, 0, 'A', 'text');
	[...String(s.count)].forEach((ch, d) => put(PLATE_X + 2 + d, 0, ch, 'ice', s.plate));
	// A pip shows only once its level is reached, so no idle mark sits there with no job.
	s.pips.forEach((step, k) => {
		if (step > 0) put(PIPS_X + k, 0, '=', step === 1 ? 'mid' : 'cool');
	});

	return canvas.frame();
}
