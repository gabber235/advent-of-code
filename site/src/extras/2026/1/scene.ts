/**
 * 2026, day 1, Dusty Shed: the comic panel. The forgotten shed in cross section: the old train, a
 * gantry hook on a rail under the roof, the shed floor and the rusty door in the end wall. Crates roll
 * in through the door on a roller bed; the hook takes each one and stacks it on its code's pile, so the
 * plentiful codes grow tall. Then a level beam picks the three piles it touches first, and the hook
 * lifts each one whole onto a flat car.
 *
 * Idle (part 1): the beam comes down from above, so the tallest three piles go aboard.
 * Hover (part 2): the beam rises from the floor, so the three lonely single crates at the far end go
 * aboard, and the hook walks the long way past the tall piles for each. Loops while hovered.
 *
 * The crates are made up for the panel; nothing comes from a puzzle input. 12 crates arrive in the
 * order 6 3 6 1 6 3 2 3 9 1 8 3, piling up as 6:3, 3:4, 1:2, 2:1, 9:1, 8:1 (left to right in order
 * of first arrival). Tallest three: 3, 6, 1 (the fourth is 1 tall). Shortest three: 2, 9, 8 (the
 * fourth is 2 tall). The first eight are already piled when the door opens (6:3, 3:3, 1:1, 2:1): 3
 * has just drawn level, but 6 got there first and keeps the glow. The idle loop counts the last four
 * (the stacked shed the last three, its 9 already piled), and 3 takes the lead (the warm pile) only on
 * crate 12, the last.
 *
 * Two arrangements of the same shed (`core` and `cores`; the panel picks the one that lands biggest):
 *
 * - Side by side, 48 by 14, for a wide panel: the train on the left, the piles in the middle, the
 *   door on the right. Row 0 is the rail, rows 1 to 6 the hook's room, rows 7 to 10 the piles, row 11
 *   the floor and the car decks, row 12 the wheels, row 13 the track. Column 47 is the end wall.
 * - Stacked, 34 by 20, for a narrow one: the shed floor on top (rows 0 to 11, as above), with a hatch
 *   in it (columns 16 to 18) over a lower track (rows 12 to 19) where the train stands. The hook
 *   lowers each pile through the hatch onto the car under it, and the train pulls left a car (5
 *   cells) between loads. The tall piles stand by the hatch (3 on its left, 6 and 1 toward the door)
 *   and the singles 2, 9, 8 at the far left end, so the long walk passes the pile of 4 for each.
 *   Column 33 is the end wall.
 *
 * The doorway is on rows 7 to 10 of the end wall, behind a roller shutter; the hook takes crates just
 * inside it. Around the core the shed goes on: roof trusses, more track and rail, dim stacks of other
 * containers; outside the door, snow.
 *
 * Motion. The hook is a gantry: its trolley runs along the rail and its hoist winds a chain up and
 * down, one at a time, each move easing in and out at a top speed for what it carries: empty 1.6 cells
 * a frame across and 0.8 rows down, a crate 1.3 and 0.6, a whole pile 1 and 0.4 with a long, heavy
 * start. Each carry lifts just clear of the tallest pile on its way. A pile swings a cell past on the
 * hook when the trolley stops, and the car dips as the pile is set on it. The beam draws rows like a
 * CRT (`_` sits on the tops of the piles it touches; it passes behind the rest), and is wiped off the
 * same way, left to right, in the 120 ms before it goes.
 *
 * Light. The shed is lit only through the door. The shutter's tug and bounce move its slats, never the
 * light: the light follows the shutter's main rise and fall, a little behind it, and only ever rises
 * while it opens and falls while it shuts. Everything inside steps along the tone ramp with it; the
 * crates, the train and its cargo step from `line` to nothing at the darkest, so at each loop seam the
 * shed is dark and the reset (piles, cargo, the train's place) happens unseen.
 *
 * Colour. At full light each code has its own colour (`CODE_TONE`), so a crate rolling in already
 * matches its pile; while the light ramps, every crate steps through `line`, `dim` and `mid` with the
 * light. `warm` is the glow: the leading pile's brackets while counting, and the brackets
 * of each picked crate, on its pile, on the hook and on its car, while its code keeps its colour, so
 * you see which code got picked. A glow climbs a step at a time: a crate lighting or landing goes
 * from its code colour to `warm` to `hot` and back the same way (`ladder`). The beam is light, so it is
 * `warm` too, the tone it lights its piles with, and no code shares it; it flashes `hot` as it stops.
 * Once the last pile it lit has settled warm, one cell of `spark`, the one true white, glints where
 * the beam stopped, its last dot left on the phosphor as the beam is wiped off: it fades up through
 * `warm` and `hot` and back down over 240 ms. Everything else (the shed, the train, the hook, the
 * light on the floor, the snow) is grey, `dim` and `line`, or a glow (`warm`, `hot`, `spark`), so
 * only the crates carry a code's colour. A code colour going out steps `dim`, `line`, skipping
 * `mid` (code 2's colour) wherever the light allows (`fadeOut`).
 *
 * Idle, 10 000 ms (the trip times come from the hook's moves; `PLANS` holds them; both arrangements
 * share the beam's time, and the stacked one pulls the train up a car between loads):
 *
 * | motion                                                              | ms             |
 * | the shutter tugs in the dark, then rattles up; the light comes up   | 0 to 760       |
 * | 4 trips (3, spaced, stacked): a crate rolls in, onto its pile        | 300 to ~4300   |
 * | the beam draws in, then steps down a row per 200 ms; 3, 6, 1 light  | 4500 to 5300   |
 * | 3 trips: the hook lifts each lit pile onto a car                    | 5200 to ~9100  |
 * | the engine puffs, the train jolts a cell and back                   | after the last |
 * | the shutter drops, the light follows it out; the hook parks         | 9400 to 9880   |
 * | dark                                                                | 9880 to 10 000 |
 *
 * Hover, `HOVER` ms (about 7.5 s); it starts and ends on the lit shed, so coming onto the panel never
 * blacks it out:
 *
 * | motion                                                              | ms             |
 * | the six full piles stand in the light                               | 0 to 300       |
 * | the beam draws in on the floor and steps up a row; 2, 9, 8 light    | 300 to 1300    |
 * | 3 trips of the long walk: each single crate to a car                | 1100 to ~5600  |
 * | hold: the singles warm on the cars; the tall piles dim as the last  | 700            |
 * | one lands (stacked: as early as its own last single)                |                |
 * | the engine puffs, the train jolts                                   | 220            |
 * | the shutter drops, the light follows it out; dark, the reset        | 440            |
 * | the shutter rattles up on the full piles, the light behind it       | 40, 440        |
 */
import { Canvas, type Core, type Grid } from '#lib/scene.js';
import type { Tone } from '#lib/replay/surface/ascii.js';

export const PERIOD = 10_000;

/** The pile codes, left to right in order of first arrival, and which pile each crate goes to. */
const CODES = [6, 3, 1, 2, 9, 8];
/**
 * Each code's colour, so a crate shows its pile from the moment it rolls in. Six tones from the cool
 * and violet families, picked so no two piles that stand or ride side by side (in either arrangement,
 * or on the cars) get neighbouring tones: 6 ice, 3 cool, 1 violet, 2 mid, 9 orchid, 8 deep. Never
 * `text` (it reads as `cool`) and never `rose` (it reads as `orchid`); `warm` and `hot` are kept for
 * the glow and the beam, `spark` for the beam's glint.
 */
const CODE_TONE: readonly Tone[] = ['ice', 'cool', 'violet', 'mid', 'orchid', 'deep'];
const ARRIVALS = [0, 1, 0, 2, 0, 1, 3, 1, 4, 2, 5, 1];
/** Crates of pile `i` among the first `k` to arrive. */
const before = (k: number, i: number) => ARRIVALS.slice(0, k).filter((p) => p === i).length;
const FULL = CODES.map((_, i) => before(ARRIVALS.length, i));
/** Part 1 loads the tallest piles, heaviest first; part 2 the singles, left to right. */
const TALLEST = [1, 0, 2];
const SINGLES = [3, 4, 5];

type Pt = readonly [number, number];

/** Rows both arrangements share, from the top of the core. */
const RAIL = 0;
/** The shed floor the piles stand on (crates on the rows above it). */
const FLOOR = 11;

/** One arrangement of the shed. Columns and rows are in its core. */
interface Layout {
	core: Core;
	/** Left column of each pile. */
	piles: readonly number[];
	/** Floor columns left open as a hatch onto the lower track, first to last; or none. */
	hatch: readonly [number, number] | null;
	/** Row of the cars' bodies (the cargo stands on the rows above it), and of the track under them. */
	deck: number;
	track: number;
	/** The end wall's column, and the hook's column over a crate waiting inside the door. */
	wall: number;
	pick: number;
	/** Where a crate rolls in from: outside, at or past a narrow grid's edge, a whole number of roller marks (3 cells) from where it stops, so the rollers end each loop where they began. */
	rollFrom: number;
	/** The beam's first and last column. */
	beam: readonly [number, number];
	/** Left column of car `k` and of the engine, with the train pulled up `shift` cells. */
	car(k: number, shift: number): number;
	engine(shift: number): number;
	engineArt: readonly string[];
	/** The engine's chimney column in its art, and the way its steam drifts. */
	chimney: number;
	drift: number;
	/** The car each load goes to, in turn. */
	order: readonly number[];
	/** Cells the train pulls up between loads (less than 0 to the left); 0 when the hook reaches every car where it stands. */
	shunt: number;
	/** Crates already piled when the idle loop opens; it counts the rest. */
	first: number;
	/** The first floor column the door's light can reach, and the last column of track drawn. */
	lit: number;
	trackTo: number;
}

const ENGINE_LEFT = [' n _ ', '/=|o|', '(___)', ' O O '];
const ENGINE_RIGHT = [' _ n ', '|o|=\\', '(___)', ' O O '];

/** Side by side: the train on the left, the piles in the middle, the door on the right. */
const WIDE: Layout = {
	core: { cols: 48, rows: 14 },
	piles: CODES.map((_, i) => 20 + 4 * i),
	hatch: null,
	deck: 11,
	track: 13,
	wall: 47,
	pick: 45,
	rollFrom: 50,
	beam: [19, 43],
	car: (k) => 5 + 5 * k,
	engine: () => 0,
	engineArt: ENGINE_LEFT,
	chimney: 1,
	drift: 1,
	// Farthest car first, so nothing passes over a loaded car.
	order: [0, 1, 2],
	shunt: 0,
	first: 8,
	lit: 20,
	trackTo: 19
};

/**
 * Stacked: the shed floor on top with a hatch in it, the train on a lower track under it. The hatch is
 * near the door and the tall piles stand around it; the lonely singles stand at the far end, so the
 * hover's long walk passes the tallest pile for each one, as it passes the tall piles side by side.
 */
const STACKED: Layout = {
	core: { cols: 34, rows: 20 },
	// Left to right: 2, 9, 8, then 3 by the hatch, then 6 and 1 between the hatch and the door.
	piles: [20, 12, 24, 0, 4, 8],
	hatch: [16, 18],
	deck: 17,
	track: 19,
	wall: 33,
	pick: 30,
	rollFrom: 35,
	beam: [0, 28],
	// The car by the engine starts under the hatch; the train pulls left a car at a time, and ends with
	// the engine at the left end of the track, the last car well clear of the end wall.
	car: (k, shift) => 15 + 5 * k + shift,
	engine: (shift) => 10 + shift,
	engineArt: ENGINE_LEFT,
	chimney: 1,
	drift: 1,
	order: [0, 1, 2],
	shunt: -5,
	// The singles stand at the far end, so a crate's trip there is long: the 9 is already piled when
	// the door opens, and the idle counts the last three (1, 8, 3) in the time the wide shed counts four.
	first: 9,
	lit: 0,
	trackTo: 32
};

export const core = WIDE.core;
export const cores = [STACKED.core];

const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeIn = (x: number) => x * x * x;
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/**
 * The share of a move done `u` ms into it, when it lasts `ms` and speeds up and slows down over `ramp`
 * ms at each end, at an even top speed between: slow in, slow out, and no faster than its top speed.
 */
function travel(u: number, ms: number, ramp: number) {
	if (u <= 0) return 0;
	if (u >= ms) return 1;
	const a = Math.min(ramp, ms / 2);
	const top = 1 / (ms - a);
	if (u < a) return (top / a) * u * u * 0.5;
	if (u > ms - a) return 1 - (top / a) * (ms - u) ** 2 * 0.5;
	return top * (a / 2 + (u - a));
}

/** How fast the hook goes: cells per ms across and rows per ms up or down, and its ramp. */
interface Speed {
	vx: number;
	vy: number;
	ramp: number;
}
const EMPTY: Speed = { vx: 0.1, vy: 0.05, ramp: 60 };
const CRATE: Speed = { vx: 0.08, vy: 0.04, ramp: 90 };
/** A whole pile: heavier the more crates, so it starts slower. */
const pileSpeed = (n: number): Speed => (n === 1 ? CRATE : { vx: 0.07, vy: 0.04, ramp: 60 + 20 * n });
/** The hook waits this long to catch or let go of a crate; longer as it takes a pile's weight. */
const GRAB = 60;
const heavyGrab = (n: number) => (n === 1 ? GRAB : 50 + 20 * n);
/** A pile swings a cell past the trolley for this long when it stops. */
const SWAY = 80;

interface Load {
	pile: number;
	n: number;
	/** Picked by the beam: it glows warm on its brackets. */
	picked: boolean;
}

/** How a crate is lit: its brackets and its stencilled code, each a tone. */
interface Paint {
	box: Tone;
	code: Tone;
}
/** A crate in its code's colour; picked, the warm glow sits on its brackets and the code keeps its colour. */
const paintOf = (pile: number, picked: boolean): Paint => ({
	box: picked ? 'warm' : CODE_TONE[pile],
	code: CODE_TONE[pile]
});
/** One stretch of the hook's path: a move along one axis, or a wait in place. */
interface Seg {
	t0: number;
	t1: number;
	from: Pt;
	to: Pt;
	ramp: number;
	load: Load | null;
	/** The load hangs this many cells to the side (a swing after the trolley stops). */
	sway: number;
}

/** The hook's path, built a move at a time, with the time each move ends. */
class Hook {
	readonly segs: Seg[] = [];
	load: Load | null = null;
	constructor(
		public t: number,
		public at: Pt
	) {}
	move(to: Pt, speed: Speed) {
		const dx = Math.abs(to[0] - this.at[0]);
		const dy = Math.abs(to[1] - this.at[1]);
		if (dx === 0 && dy === 0) return;
		const ms = Math.max(dx / speed.vx, dy / speed.vy) + speed.ramp;
		this.push(ms, to, speed.ramp, 0);
	}
	wait(ms: number, sway = 0) {
		if (ms > 0) this.push(ms, this.at, 0, sway);
	}
	until(t: number) {
		this.wait(t - this.t);
	}
	private push(ms: number, to: Pt, ramp: number, sway: number) {
		this.segs.push({
			t0: this.t,
			t1: this.t + ms,
			from: this.at,
			to,
			ramp,
			load: this.load,
			sway
		});
		this.t += ms;
		this.at = to;
	}
	/** Where the hook is at `t`, what it carries and how far the load swings. */
	static at(segs: readonly Seg[], t: number, rest: Pt) {
		for (const s of segs) {
			if (t < s.t1) {
				const k = travel(t - s.t0, s.t1 - s.t0, s.ramp);
				const at: Pt = [s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k];
				return t < s.t0 ? { at: s.from, load: null, sway: 0 } : { at, load: s.load, sway: s.sway };
			}
		}
		return { at: rest, load: null, sway: 0 };
	}
}

/** The tallest pile with a crate under columns `a` to `b` (either order), widened by a cell each side. */
function tallest(L: Layout, piles: readonly number[], a: number, b: number) {
	const lo = Math.min(a, b) - 1;
	const hi = Math.max(a, b) + 1;
	let h = 0;
	piles.forEach((n, i) => {
		if (L.piles[i] <= hi && L.piles[i] + 2 >= lo) h = Math.max(h, n);
	});
	return h;
}

/**
 * Takes the top `n` crates of a stand `top` crates tall at column `x` to column `to`, setting them on a
 * stand `under` crates tall on row `floor` there, clear of `piles` (which no longer hold the load) on
 * the way, and not lowering it there before `notBefore`. The hook first rises clear of the piles it
 * passes to get there. Returns when it caught the load and when it set it down.
 */
function carry(
	L: Layout,
	hook: Hook,
	piles: readonly number[],
	x: number,
	top: number,
	n: number,
	to: number,
	load: Load,
	{ under = 0, floor = FLOOR, notBefore = 0 } = {}
) {
	// Empty, to the stand: clear of every pile on the way (the hook one row above a pile's top).
	const pass = Math.min(hook.at[1], FLOOR - 2 - tallest(L, piles, hook.at[0], x));
	hook.move([hook.at[0], pass], EMPTY);
	hook.move([x, pass], EMPTY);
	hook.move([x, FLOOR - 1 - top], EMPTY);
	hook.wait(heavyGrab(n));
	hook.load = load;
	const grabbed = hook.t;
	// Loaded, to the target: the load's bottom a row clear of every pile between.
	const speed = pileSpeed(n);
	const high = Math.min(FLOOR - 1 - top, FLOOR - 2 - tallest(L, piles, x, to) - n);
	hook.move([x, high], speed);
	hook.move([to, high], speed);
	if (n > 1 && to !== x) hook.wait(SWAY, Math.sign(to - x));
	hook.until(notBefore);
	hook.move([to, floor - 1 - n - under], speed);
	hook.load = null;
	const set = hook.t;
	hook.wait(GRAB);
	return { grabbed, set };
}

interface Trip {
	pile: number;
	/** When the crate starts rolling in, is caught, and lands. */
	roll: number;
	grabbed: number;
	set: number;
}
interface Loading {
	pile: number;
	car: number;
	grabbed: number;
	set: number;
}
/** The train pulling up a car, from `t0` to `t0 + SHUNT`. */
interface Shunt {
	t0: number;
}

/** The first crate starts rolling as the shutter clears the doorway. */
const COUNT = 300;
const SHUT = 600;
const ROLL_MS = 420;
const BEAM_STEP = 200;
const PUFF = 900;
const SHUNT = 600;
/** The hook at rest: right under the rail over the door, its chain wound in. */
const parkOf = (L: Layout): Pt => [L.pick, 1];
/** The hook's row clear of the floor and of every pile, where it waits for the train to pull up. */
const ABOVE = FLOOR - 5;

/**
 * Loads `which` piles (standing as `piles`) onto the cars in the layout's order, from `hook`'s place
 * and time: each one whole, the train pulling up a car between loads where it must. The hook ends
 * clear of the floor.
 */
function loadCars(L: Layout, hook: Hook, piles: number[], which: readonly number[]) {
	const loads: Loading[] = [];
	const shunts: Shunt[] = [];
	which.forEach((pile, k) => {
		const n = piles[pile];
		piles[pile] = 0;
		const car = L.order[k];
		const r = carry(L, hook, piles, L.piles[pile] + 1, n, n, L.car(car, k * L.shunt) + 2, { pile, n, picked: true }, {
			floor: L.deck,
			notBefore: shunts.length ? shunts[shunts.length - 1].t0 + SHUNT : 0
		});
		loads.push({ pile, car, ...r });
		if (L.shunt && k < which.length - 1) {
			// Out of the hatch before the train moves on, straight up to the height that clears the piles
			// on the way to the next one (at least clear of the floor).
			const next = L.piles[which[k + 1]] + 1;
			const rest = piles.map((h, i) => (i === which[k + 1] ? 0 : h));
			hook.move([hook.at[0], Math.min(ABOVE, FLOOR - 2 - tallest(L, rest, hook.at[0], next))], EMPTY);
			shunts.push({ t0: hook.t });
		}
	});
	return { loads, shunts };
}

/** Beat times both arrangements keep, so one `STILL`, `HOVER_STILL` and `HOVER` serve both. */
interface Sync {
	beam: number;
	hold: number;
}

/**
 * The idle loop's schedule: every move of the hook, when each crate lands, and the train's moves. The
 * next crate rolls in `gap` ms later than it could, so an arrangement with fewer, longer trips spaces
 * them over the same stretch as the other.
 */
function idleSchedule(L: Layout, sync: Sync, gap = 0) {
	const park = parkOf(L);
	const piles = CODES.map((_, i) => before(L.first, i));
	const hook = new Hook(COUNT, park);
	const trips: Trip[] = [];
	for (let k = L.first; k < ARRIVALS.length; k++) {
		const pile = ARRIVALS[k];
		// To the door: clear of the piles, then down onto the crate. The crate rolls in to stop just
		// before the hook reaches it, once the last one has left the rollers.
		const pass = Math.min(hook.at[1], FLOOR - 2 - tallest(L, piles, hook.at[0], L.pick));
		hook.move([hook.at[0], pass], EMPTY);
		hook.move([L.pick, pass], EMPTY);
		const drop = (FLOOR - 2 - hook.at[1]) / EMPTY.vy + EMPTY.ramp;
		const free = trips.length ? trips[trips.length - 1].grabbed + 100 + gap : COUNT;
		const rolled = Math.max(free + ROLL_MS, hook.t + drop - 40);
		hook.until(rolled - drop + 40);
		const { grabbed, set } = carry(L, hook, piles, L.pick, 1, 1, L.piles[pile] + 1, { pile, n: 1, picked: false }, { under: piles[pile] });
		trips.push({ pile, roll: rolled - ROLL_MS, grabbed, set });
		piles[pile]++;
	}
	// Out of the beam's way; back down once it has stopped on its last row, under the hook's way.
	hook.move([hook.at[0], 4], EMPTY);
	const beam = Math.max(hook.t + 80, sync.beam);
	hook.until(beam + BEAM_STEP * 3.5);
	const { loads, shunts } = loadCars(L, hook, piles, TALLEST);
	const ready = hook.t;
	// Home to the door, quietly, as the engine puffs and the shutter drops.
	hook.wait(100);
	hook.move([hook.at[0], park[1]], EMPTY);
	hook.move(park, EMPTY);
	return { trips, beam, loads, shunts, ready, segs: hook.segs, end: hook.t };
}

/** The hover loop's schedule: the long walk. */
const HOVER_BEAM = 300;
const WALK = HOVER_BEAM + 800;
function walkSchedule(L: Layout, sync: Sync) {
	const park = parkOf(L);
	const hook = new Hook(WALK, park);
	const { loads, shunts } = loadCars(L, hook, [...FULL], SINGLES);
	// The tall piles dim as the hook lets go of the last single, in each arrangement.
	const dim = hook.t;
	const hold = Math.max(dim, sync.hold);
	hook.move([hook.at[0], park[1]], EMPTY);
	hook.move(park, EMPTY);
	return { loads, shunts, dim, hold, parked: hook.t, segs: hook.segs };
}

const LAYOUTS = [WIDE, STACKED];
const NATURAL: Sync = { beam: 0, hold: 0 };
/**
 * Each arrangement's crate spacing: the side by side shed counts at the hook's own pace, and the
 * other spaces its trips so its last crate lands as soon before the beam as the side by side one's.
 */
const lastCount = idleSchedule(WIDE, NATURAL).beam;
function gapOf(L: Layout) {
	let gap = 0;
	while (L !== WIDE && idleSchedule(L, NATURAL, gap + 10).beam <= lastCount) gap += 10;
	return gap;
}
const GAPS = new Map(LAYOUTS.map((L) => [L, gapOf(L)]));
/** The beam draws in at 4500 ms in both arrangements, or later if one is still counting. */
const BEAM_AT = 4500;
const SYNC: Sync = {
	beam: Math.max(BEAM_AT, ...LAYOUTS.map((L) => idleSchedule(L, NATURAL, GAPS.get(L)).beam)),
	hold: Math.max(...LAYOUTS.map((L) => walkSchedule(L, NATURAL).hold))
};
const PLANS = new Map(LAYOUTS.map((L) => [L, { idle: idleSchedule(L, SYNC, GAPS.get(L)), walk: walkSchedule(L, SYNC) }]));

/** At rest: the beam stopped on row 8, the tallest three piles lit and settled, just before the glint, the singles dim below it. */
export const STILL = SYNC.beam + BEAM_STEP * 4.7;

const HOLD = 700;
/** The engine puffs; once the train has jolted, the shutter drops. */
const H_READY = SYNC.hold + HOLD;
const H_SHUT = H_READY + 220;
/** The shutter falls for 240 ms, rests 80, bounces a slat for 80 and lands; the light is out by 400, the reset comes at 440, and it rattles up again at 480. */
const H_RESET = H_SHUT + 440;
const H_OPEN = H_RESET + 40;
const H_RISE = 360;
export const HOVER = H_OPEN + H_RISE + 80;
/** Under reduced motion, hovered: the three singles on the cars, the tall piles dimmed. */
export const HOVER_STILL = SYNC.hold + 500;

/** The tone ramp light climbs and falls along, darkest first. */
const RAMP: readonly Tone[] = ['line', 'dim', 'mid', 'warm', 'hot'];
/** A tone's step on the ramp: the code colours and other full tones stand where `warm` does, `text` where `mid` does. */
const rank = (tone: Tone) => (RAMP.includes(tone) ? RAMP.indexOf(tone) : tone === 'text' ? 2 : 3);
/**
 * The steps a tone climbs to glow and falls back along: a code colour stands its own step under
 * `warm`, so a crate lighting goes code colour, `warm`, `hot`, and back the same way.
 */
const ladder = (tone: Tone): readonly Tone[] => (RAMP.includes(tone) ? RAMP : ['line', 'dim', 'mid', tone, 'warm', 'hot']);

/**
 * A tone as the shed's light lets it show: in the dark everything steps down the ramp to `line`, and
 * the things that come and go (`content`: crates, the train, its cargo) go on from `line` to nothing.
 * Light 0 is dark, 1 the door wide open.
 */
function shade(tone: Tone, light: number, content = false): Tone | null {
	if (content && light < 0.1) return null;
	const cap = Math.min(4, Math.floor(light * 5));
	return rank(tone) <= cap ? tone : RAMP[cap];
}

/** A tone stepping along the ramp from one to another over `ms`, a step at a time, never a jump. */
function stepTone(from: Tone, to: Tone, u: number, ms: number): Tone {
	if (u >= ms) return to;
	if (u <= 0) return from;
	const steps = RAMP.includes(from) ? ladder(to) : ladder(from);
	const a = steps.indexOf(from);
	const b = steps.indexOf(to);
	const i = Math.round(a + (b - a) * (u / ms));
	return steps[i];
}

/**
 * A code colour going out to `line`, a step at a time through `dim`: it never passes through `mid`,
 * which is code 2's colour, so a dimming pile never reads as a pile of 2s.
 */
function fadeOut(own: Tone, u: number, ms: number): Tone {
	const steps: readonly Tone[] = [own, 'dim', 'line'];
	return steps[Math.round(clamp01(u / ms) * (steps.length - 1))];
}

/** A glow flaring from `base` up the ramp to hot and settling back to `rest`, a step at a time. */
function flare(u: number, base: Tone, rest: Tone): Tone {
	if (u < 0) return base;
	if (u < 120) return stepTone(base, 'hot', u, 120);
	return stepTone('hot', rest, u - 160, 200);
}

/** The idle shutter: how far up it is (0 shut, 1 open). It tugs a slat, rattles up, drops and bounces. */
function idleShutter(t: number) {
	const shuts = PERIOD - SHUT;
	if (t >= shuts) {
		// It lands, rests a beat, bounces a slat up and lands again, each held long enough to see.
		const u = t - shuts;
		if (u < SHUT - 200) return 1 - easeIn(u / (SHUT - 200));
		return u >= SHUT - 120 && u < SHUT - 40 ? 0.25 : 0;
	}
	if (t < 40 || (t >= 130 && t < 190)) return 0;
	if (t < 130) return 0.25;
	return easeOut(span(t, 190, 600));
}
/** The idle light: up behind the shutter's rise (not its tug), out behind its drop (not its bounce). */
const idleLight = (t: number) => Math.min(smooth(span(t, 240, 760)), 1 - smooth(span(t, PERIOD - SHUT + 60, PERIOD - 120)));

/** The hover shutter: open, then it drops and bounces, and rattles up again after the reset. */
function hoverShutter(h: number) {
	if (h < H_SHUT) return 1;
	const u = h - H_SHUT;
	if (u < 240) return 1 - easeIn(u / 240);
	if (u < 320) return 0;
	if (u < 400) return 0.25;
	return easeOut(span(h, H_OPEN, H_OPEN + H_RISE));
}
const hoverLight = (h: number) =>
	h < H_RESET ? 1 - smooth(span(h, H_SHUT + 40, H_SHUT + 400)) : smooth(span(h, H_OPEN + 60, HOVER));

interface State {
	/** How far up the shutter is, and how much light is in the shed. */
	open: number;
	light: number;
	/** The light `dt` ms ago on this loop's clock (it wraps with the loop). */
	lightAgo: (dt: number) => number;
	/** Crates standing on each pile, and the tone of each crate (bottom first). */
	piles: number[];
	pileTone: (i: number, k: number) => Paint;
	cars: (Load | null)[];
	/** When the load on each car was set down, for the dip. */
	carSet: number[];
	/** Cells the train has pulled up. */
	shift: number;
	hook: Pt;
	load: Load | null;
	sway: number;
	/** A crate rolling in or waiting inside the door, and how far the rollers have turned. */
	arrival: { x: number; pile: number; since: number } | null;
	rolled: number;
	/** The beam: its row, the columns drawn (`from` to before `to`) and its tone. */
	beam: { row: number; from: number; to: number; tone: Tone } | null;
	/** The beam's glint: where it stopped, and ms into the glint. */
	glint: { at: Pt; u: number } | null;
	/** Time into the engine's latest puff, or null, where the train stood as it puffed, and how many puffs it lets out. */
	puff: number | null;
	puffShift: number;
	puffs: number;
	jolt: number;
	/** The shared clock this state is at, for the dips and flashes. */
	t: number;
}

/** The leading pile after the first `k` crates: the tallest; a tie keeps the one that led. */
function leader(k: number) {
	let lead = -1;
	for (let n = 1; n <= k; n++) {
		const p = ARRIVALS[n - 1];
		if (lead < 0 || before(n, p) > before(n, lead)) lead = p;
	}
	return lead;
}

/** Where the train stands at `t`, after the pulls so far. */
const shiftAt = (L: Layout, shunts: readonly Shunt[], t: number) =>
	shunts.reduce((s, sh) => s + L.shunt * travel(t - sh.t0, SHUNT, 200), 0);
/**
 * The engine's latest puff at `t`: a single one as the train stops under the hatch, its brakes letting
 * off steam, and two when it is ready. The train stands still while it puffs (the single one is gone
 * before the train pulls up again), so the steam never drifts into the cargo behind.
 */
function puffAt(L: Layout, shunts: readonly Shunt[], ready: number, t: number) {
	const none = { puff: null, puffShift: 0, puffs: 0 };
	const starts = [...shunts.map((s) => ({ at: s.t0 + SHUNT, puffs: 1 })), { at: ready, puffs: 2 }].filter((s) => s.at <= t);
	if (!starts.length) return none;
	const last = starts.reduce((a, b) => (b.at > a.at ? b : a));
	const u = t - last.at;
	return u < PUFF
		? {
				puff: u,
				puffShift: Math.round(shiftAt(L, shunts, last.at)),
				puffs: last.puffs
			}
		: none;
}

/** The beam flashes `hot` this long as it lights its third pile and stops. */
const FLASH = 160;
/** The beam is wiped off, left to right, over the last `WIPE` ms before it goes at `end`. */
const WIPE = 120;
const wiped = (L: Layout, t: number, end: number) => L.beam[0] + Math.ceil((L.beam[1] - L.beam[0] + 1) * span(t, end - WIPE, end));
/**
 * The glint comes once its pile has flared and settled back to `warm` (`flare` takes 360 ms), and
 * lasts this long: the beam's last dot, left on the phosphor as the beam is wiped off.
 */
const GLINT_AFTER = 360;
const GLINT = 240;
/** The glint's steps as it fades up to the one true white and back: glyph and tone, from its start in ms. */
const GLINT_STEPS: readonly { from: number; ch: string; tone: Tone }[] = [
	{ from: 0, ch: '.', tone: 'warm' },
	{ from: 40, ch: '+', tone: 'hot' },
	{ from: 80, ch: '*', tone: 'spark' },
	{ from: 160, ch: '+', tone: 'hot' },
	{ from: 200, ch: '.', tone: 'warm' }
];
/**
 * The beam's glint: one cell where the beam stops, on its last row (`row`) right over the code of the
 * last pile it lit (`which`'s third), from `GLINT_AFTER` ms after that pile starts to light at `lit`.
 */
function glintAt(L: Layout, which: readonly number[], lit: number, row: number, t: number): State['glint'] {
	const u = t - lit - GLINT_AFTER;
	if (u < 0 || u >= GLINT) return null;
	return { at: [L.piles[which[2]] + 1, row], u };
}

function idle(L: Layout, t: number): State {
	const { trips, loads, shunts, beam: beamAt, ready, segs } = PLANS.get(L)!.idle;
	// Counting: the crates that have landed, and the one rolling in.
	const landed = trips.filter((tr) => tr.set <= t).length;
	const piles = CODES.map((_, i) => before(L.first + landed, i));
	const roll = L.rollFrom - (L.pick - 1);
	let arrival: State['arrival'] = null;
	let rolled = 0;
	for (const tr of trips) {
		const done = roll * travel(t - tr.roll, ROLL_MS, 150);
		rolled += done;
		if (t >= tr.roll && t < tr.grabbed) arrival = { x: L.rollFrom - done, pile: tr.pile, since: t - tr.roll };
	}
	const { at: hook, load, sway } = Hook.at(segs, t, parkOf(L));

	// The beam: draws in along row 5, then steps down a row at a time; each pile it reaches lights.
	let beam: State['beam'] = null;
	const lit = [1, 2, 3].map((r) => beamAt + BEAM_STEP * r);
	const beamEnd = beamAt + BEAM_STEP * 5.5;
	if (t >= beamAt && t < beamEnd) {
		const row = 5 + Math.min(3, Math.floor((t - beamAt) / BEAM_STEP));
		// It draws in well before its first step down, so no cell of it shows for only a few frames.
		const to = L.beam[0] + Math.ceil((L.beam[1] - L.beam[0] + 1) * span(t, beamAt, beamAt + BEAM_STEP - 80));
		const flash = lit[2];
		const tone: Tone = t >= flash && t < flash + FLASH ? 'hot' : 'warm';
		beam = { row, from: wiped(L, t, beamEnd), to, tone };
	}
	const glint = glintAt(L, TALLEST, lit[2], 8, t);

	// Loading: each lit pile leaves its place as it is lifted and stands on its car once set down.
	const cars: (Load | null)[] = [null, null, null];
	const carSet = [-Infinity, -Infinity, -Infinity];
	for (const l of loads) {
		if (t >= l.grabbed) piles[l.pile] = 0;
		if (t >= l.set) {
			cars[l.car] = { pile: l.pile, n: FULL[l.pile], picked: true };
			carSet[l.car] = l.set;
		}
	}

	// Tones: each crate in its code's colour. The leader's brackets glow warm through the counting; a
	// crate flashes as it lands; then the beam lights the three it reaches, each flaring from the tone
	// it had and settling warm on its brackets, its code keeping its own colour.
	const lastTrip = landed > 0 ? trips[landed - 1] : null;
	const lead = leader(L.first + landed);
	const prevLead = leader(L.first + Math.max(0, landed - 1));
	const sinceLanding = lastTrip ? t - lastTrip.set : Infinity;
	const pileTone = (i: number, k: number): Paint => {
		const own = CODE_TONE[i];
		let box = own;
		if (i === lead) box = lead === prevLead ? 'warm' : stepTone(own, 'warm', sinceLanding, 300);
		else if (i === prevLead) box = stepTone('warm', own, sinceLanding, 300);
		const at = TALLEST.indexOf(i);
		if (t >= beamAt && at >= 0)
			return {
				box: flare(t - lit[at], box, 'warm'),
				code: flare(t - lit[at], own, own)
			};
		// The crate just set down flashes as it lands, a tally ticking; the brackets under it glow a step.
		if (lastTrip && i === lastTrip.pile) {
			if (k === piles[i] - 1)
				return {
					box: flare(sinceLanding, box, box),
					code: flare(sinceLanding, own, own)
				};
			if (k === piles[i] - 2 && sinceLanding < 280) return { box: box === 'hot' ? box : 'warm', code: own };
		}
		return { box, code: own };
	};

	return {
		open: idleShutter(t),
		light: idleLight(t),
		lightAgo: (dt) => idleLight((((t - dt) % PERIOD) + PERIOD) % PERIOD),
		piles,
		pileTone,
		cars,
		carSet,
		shift: shiftAt(L, shunts, t),
		hook,
		load,
		sway,
		arrival,
		rolled,
		beam,
		glint,
		...puffAt(L, shunts, ready, t),
		jolt: t >= ready + 100 && t < ready + 220 ? 1 : 0,
		t
	};
}

function hovered(L: Layout, h: number): State {
	const { loads, shunts, segs, dim } = PLANS.get(L)!.walk;
	// The loop starts lit; the shutter drops near its end, and in the dark the shed is set back.
	const reset = h >= H_RESET;
	const piles = [...FULL];
	let beam: State['beam'] = null;
	const lit = [650, 760, 870];
	const beamEnd = HOVER_BEAM + 1100;
	if (h >= HOVER_BEAM && h < beamEnd) {
		const row = h < HOVER_BEAM + 300 ? 10 : 9;
		const to = L.beam[0] + Math.ceil((L.beam[1] - L.beam[0] + 1) * span(h, HOVER_BEAM, HOVER_BEAM + 200));
		const tone: Tone = h >= lit[2] && h < lit[2] + FLASH ? 'hot' : 'warm';
		beam = { row, from: wiped(L, h, beamEnd), to, tone };
	}
	const glint = glintAt(L, SINGLES, lit[2], 9, h);
	const cars: (Load | null)[] = [null, null, null];
	const carSet = [-Infinity, -Infinity, -Infinity];
	let hook: Pt = parkOf(L);
	let load: Load | null = null;
	let sway = 0;
	if (!reset) {
		({ at: hook, load, sway } = Hook.at(segs, h, hook));
		for (const l of loads) {
			if (h >= l.grabbed) piles[l.pile] = 0;
			if (h >= l.set) {
				cars[l.car] = { pile: l.pile, n: 1, picked: true };
				carSet[l.car] = l.set;
			}
		}
	}
	const pileTone = (i: number): Paint => {
		const own = CODE_TONE[i];
		if (reset) return paintOf(i, false);
		const at = SINGLES.indexOf(i);
		if (at >= 0)
			return {
				box: flare(h - lit[at], own, 'warm'),
				code: flare(h - lit[at], own, own)
			};
		const tone = h >= dim ? fadeOut(own, h - dim, 300) : own;
		return { box: tone, code: tone };
	};
	return {
		open: hoverShutter(h),
		light: hoverLight(h),
		lightAgo: (dt) => hoverLight((((h - dt) % HOVER) + HOVER) % HOVER),
		piles,
		pileTone,
		cars,
		carSet,
		shift: reset ? 0 : shiftAt(L, shunts, h),
		hook,
		load,
		sway,
		arrival: null,
		rolled: 0,
		beam,
		glint,
		...(reset ? { puff: null, puffShift: 0, puffs: 0 } : puffAt(L, shunts, H_READY, h)),
		jolt: h >= H_READY + 100 && h < H_READY + 220 ? 1 : 0,
		t: h
	};
}

const CAR_ART = ['[===]', ' o o '];
const CAR_DIP = ['[___]', ' o o '];

/** The arrangement for a grid: the core the panel picked, or by width when a caller names none. */
const layoutFor = (grid: { cols: number; core?: Core }) =>
	grid.core ? (grid.core.cols === STACKED.core.cols && grid.core.rows === STACKED.core.rows ? STACKED : WIDE) : grid.cols >= WIDE.core.cols ? WIDE : STACKED;

export function frame(t: number, grid: Grid | { cols: number; rows: number }, hover: number | null) {
	const L = layoutFor(grid);
	const canvas = new Canvas(grid.cols, grid.rows);
	const ox = Math.floor((grid.cols - L.core.cols) / 2);
	const oy = Math.floor((grid.rows - L.core.rows) / 2);
	const s = hover === null ? idle(L, t) : hovered(L, hover);
	const set = (x: number, y: number, ch: string, tone: Tone | null) => {
		if (tone) canvas.set(ox + x, oy + y, ch, tone);
	};
	const fixture = (tone: Tone) => shade(tone, s.light);
	const content = (tone: Tone) => shade(tone, s.light, true);
	const inHatch = (x: number) => !!L.hatch && x >= L.hatch[0] && x <= L.hatch[1];

	// Snow on the wind outside: a pattern sliding a cell left every 125 ms and a row down every 250.
	// It repeats every 80 cells across and 40 down, so it wraps with the loop and never jumps.
	const gust = Math.floor(t / 125) % 80;
	const snow = (x: number, y: number, every = 61) => {
		const flake =
			(Math.imul((((x + gust) % 80) + 80) % 80, 73856093) ^ Math.imul((((y - Math.floor(gust / 2)) % 40) + 40) % 40, 19349663)) >>> 0;
		// Sparse out in the open, so the storm stays behind the shed's action; thicker in the doorway,
		// where the light shows it. Grey only (`dim` and `line`), never a code's colour: only crates
		// carry colour.
		if (flake % every === 0) set(x, y, '*', 'dim');
		else if (flake % every < 3) set(x, y, '.', every < 20 ? 'dim' : 'line');
	};

	// The roller bed: from outside, over the threshold, to where the hook takes a crate. Its rollers
	// turn as a crate rolls (a mark on them moves with the crate) and stand still otherwise.
	const rollersTo = L.wall + 7;
	const roller = (x: number) =>
		set(x, FLOOR, (((x + Math.round(s.rolled)) % 3) + 3) % 3 === 0 ? 'o' : '-', x > L.wall ? 'dim' : fixture('dim'));

	// The shed goes on to the left: roof trusses, the rail and the track, and dim stacks of other
	// containers. To the right, past the wall, the storm: snow over drifted ground.
	for (let y = 0; y < grid.rows; y++) {
		const cy = y - oy;
		for (let x = 0; x < grid.cols; x++) {
			const cx = x - ox;
			if (cx >= 0 && cx < L.core.cols && cy >= 0 && cy < L.core.rows) continue;
			if (cx >= L.core.cols) {
				if (cy < FLOOR) snow(cx, cy);
				else if (cy === FLOOR) {
					if (cx <= rollersTo) roller(cx);
					else set(cx, cy, '_', 'dim');
				} else if ((cx * 7 + cy * 13) % 11 === 0) set(cx, cy, '.', 'line');
				continue;
			}
			if (cy < RAIL) {
				const d = (((cx + cy) % 8) + 8) % 8;
				const e = (((cx - cy) % 8) + 8) % 8;
				if (cy === -1) canvas.set(x, y, '_', 'line');
				else if (d === 0) canvas.set(x, y, '/', 'line');
				else if (e === 0) canvas.set(x, y, '\\', 'line');
			} else if (cy === RAIL || cy === L.track) canvas.set(x, y, '=', 'line');
			else if (cy > L.track) {
				if ((cx * 7 + cy * 13) % 11 === 0) canvas.set(x, y, '.', 'line');
			} else if (cy >= 6 && cy <= FLOOR) {
				// Stacks: a column of crates every 4 cells, of a height that repeats.
				const k = -cx - 2;
				if (k < 0) continue;
				const off = k % 4;
				const height = [2, 4, 1, 3, 5, 1, 4, 2][Math.floor(k / 4) % 8];
				if (off === 3 || FLOOR - cy > height) continue;
				canvas.set(x, y, cy === FLOOR ? '_' : ']#['[off], 'line');
			}
		}
	}

	// The end wall, from the roof to the top of the doorway, and the shutter in the doorway: its slats
	// roll up into the box at the top as it opens. Through the open part, the snow. Under the floor of
	// a stacked shed, the wall goes on down beside the lower track.
	const slats = Math.round(4 * (1 - clamp01(s.open)));
	for (let y = RAIL + 1; y < 6; y++) set(L.wall, y, '|', fixture('dim'));
	set(L.wall, 6, '#', fixture('dim'));
	for (let y = 7; y < FLOOR; y++) {
		if (y - 7 < slats) set(L.wall, y, '=', fixture('dim'));
		else snow(L.wall, y, 5);
	}
	if (L.hatch) for (let y = FLOOR + 1; y < L.track; y++) set(L.wall, y, '|', fixture('dim'));
	for (let x = L.pick - 1; x <= rollersTo; x++) roller(x);

	// The light from the door: a wedge across the floor (`dim` on the dark `line` floor) that widens as
	// the light comes up, and dust drifting in it. The hatch stays open.
	const reach = Math.round(s.light * (L.pick - 1 - L.lit));
	for (let x = L.lit; x < L.pick - 1; x++) {
		if (inHatch(x)) continue;
		const d = L.pick - 1 - x;
		set(x, FLOOR, '=', d <= reach ? fixture('dim') : 'line');
	}
	// Each mote drifts in from the door a cell per 260 ms along its row, faint as it comes into the
	// light and as it leaves it, so it never pops; the next drift is on another row. A mote shows in
	// the light there was as it stepped into its cell, so it only comes or goes with a step.
	const stepped = s.lightAgo(t % 260);
	if (stepped > 0.6)
		for (let m = 0; m < 6; m++) {
			const room = Math.min(8 + 3 * m, L.pick - 3 - L.lit);
			const step = Math.floor(t / 260) + m * 5;
			const drift = Math.floor(step / room);
			const at = step % room;
			const y = 7 + ((m + drift) % 4);
			const faint = stepped < 0.9 || at < 2 || at >= room - 2;
			set(L.pick - 2 - at, y, m % 2 ? '.' : "'", faint ? 'line' : 'dim');
		}

	// The rail, along the roof, and the track under the train, running on to the left.
	for (let x = 0; x <= L.wall; x++) set(x, RAIL, '=', fixture('dim'));
	for (let x = 0; x <= L.trackTo; x++) set(x, L.track, '=', fixture('dim'));

	// The beam: a level line drawn behind the piles; `_` lies on the tops of the piles it touches.
	if (s.beam) for (let x = s.beam.from; x < Math.min(s.beam.to, L.beam[1] + 1); x++) set(x, s.beam.row, '_', s.beam.tone);

	// The piles, each a column of stencilled crates.
	// Brackets and code each take the shed's light, so in the dark they step down the ramp together.
	const crate = (x: number, y: number, pile: number, paint: Paint) => {
		const box = content(paint.box);
		const code = content(paint.code);
		if (!box || !code) return;
		set(x, y, '[', box);
		set(x + 1, y, String(CODES[pile]), code);
		set(x + 2, y, ']', box);
	};
	s.piles.forEach((n, i) => {
		for (let k = 0; k < n; k++) crate(L.piles[i], FLOOR - 1 - k, i, s.pileTone(i, k));
	});
	// The glint: one cell where the beam stopped, a twinkle that fades up to the one true white and back.
	if (s.glint) {
		const u = s.glint.u;
		const step = [...GLINT_STEPS].reverse().find((g) => u >= g.from)!;
		set(s.glint.at[0], s.glint.at[1], step.ch, step.tone);
	}

	const shift = Math.round(s.shift) + s.jolt;
	const engine = L.engine(shift);
	// Steam, behind the train and its cargo: one or two puffs climb from the chimney on an arc, swelling as
	// they rise and thinning as they cool: a step every 200 ms, the second puff leaving once the first is clear, so no cell flickers.
	// Each step shows in the light there will be as it ends, so a puff only fades as it moves and
	// never lingers in the dark.
	if (s.puff !== null)
		for (let p = 0; p < s.puffs; p++) {
			const u = s.puff - p * 300;
			const k = Math.floor(u / 200);
			if (k < 0 || k > 2) continue;
			const tone = shade(k < 2 ? 'dim' : 'line', s.lightAgo(u - (k + 1) * 200), true);
			// Out of the chimney the steam hangs where the engine puffed it.
			set(L.engine(s.puffShift) + L.chimney + L.drift * [0, 0, 1][k], L.deck - 3 - k, 'oO.'[k], tone);
		}

	// The train: engine and three flat cars, with whatever stands on them. A car dips as a pile lands.
	// In the dark the train is not drawn at all (`content` gives no tone below the darkest step). It is
	// grey like the rest of the shed, so only its cargo carries a code's colour; its window glows.
	const body = content('dim');
	const window = content('warm');
	if (body && window) canvas.sprite(ox + engine, oy + L.deck - 2, L.engineArt, (ch) => (ch === 'o' ? window : body));
	const deck = content('dim');
	for (let c = 0; c < 3; c++) {
		const cargo = s.cars[c];
		const dip = cargo && cargo.n > 1 && s.t - s.carSet[c] < 120;
		const x = L.car(c, shift);
		if (deck) canvas.sprite(ox + x, oy + L.deck, dip ? CAR_DIP : CAR_ART, deck);
		if (cargo) for (let k = 0; k < cargo.n; k++) crate(x + 1, L.deck - 1 - k, cargo.pile, paintOf(cargo.pile, cargo.picked));
	}
	// A crate rolling in through the doorway. Outside it is a dim shape in the snow light, looming up
	// out of the dark as it starts to roll; each cell takes the shed's light as it passes the wall.
	if (s.arrival) {
		const { x, pile, since } = s.arrival;
		const outside: Tone = since < 80 ? 'line' : 'dim';
		[...`[${CODES[pile]}]`].forEach((ch, dx) => {
			const cx = Math.round(x) + dx;
			set(cx, FLOOR - 1, ch, cx > L.wall ? outside : content(CODE_TONE[pile]));
		});
	}

	// The hook: a trolley on the rail, its chain, the hook, and what hangs from it.
	const hx = Math.round(s.hook[0]);
	const hy = Math.round(s.hook[1]);
	set(hx, RAIL, 'T', fixture('dim'));
	for (let y = RAIL + 1; y < hy; y++) set(hx, y, ':', fixture('dim'));
	set(hx, hy, 'J', fixture('warm'));
	if (s.load)
		for (let k = 0; k < s.load.n; k++) crate(hx - 1 + s.sway, hy + s.load.n - k, s.load.pile, paintOf(s.load.pile, s.load.picked));

	return canvas.frame();
}

/** For tests: the schedules each arrangement plays, and the beat times they share. */
export const _plans = {
	WIDE,
	STACKED,
	PLANS,
	SYNC,
	H_RESET,
	CODES,
	CODE_TONE,
	TALLEST,
	SINGLES
};
