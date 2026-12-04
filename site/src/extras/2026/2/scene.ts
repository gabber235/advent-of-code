/**
 * 2026, day 2, Fulminating Farmland: the comic panel. The field robot rolls along the farm's rainbow
 * line of waypoints (`r o y g b v`, over and over). Its program rides above it as a tape of colour
 * tiles; for each tile it rolls ahead to the nearest waypoint of that colour, so how far it gets
 * depends on the order. Every waypoint it rolls over lights in its colour and stays lit, and an
 * odometer post in the field at the right counts them.
 *
 * Idle (part 1): the tiles `o v r o` in the order typed: hops of 1, 4, 1 and 1 end at waypoint 7.
 * Hover (part 2): the same tiles, the best one picked at every stop (a highlight sweeps the tiles left
 * over, left to right, and lands on the pick, never stepping back): `r` is a full lap (6), then `v`
 * just behind (5), `o` (2), and `o` again from an orange waypoint, a full lap (6), ending at waypoint
 * 19, past a faint marker `^` in the field under waypoint 7, where idle ended. Loops while hovered.
 *
 * The tiles are made up for the panel; nothing comes from a puzzle input.
 *
 * Every glow brightens in the glowing thing's own colour and never takes another hue: a lit waypoint
 * or tile steps up to a halo in `mid`, then to its capital letter with a halo in its own tone, and
 * back. The tape's tiles stand a cell apart so each has room for its halo. Lighting up and going out
 * step through `mid` to and from `dim`. One function (`lights`) owns every waypoint's tone, so a
 * waypoint lit during the read stays lit when the robot reaches it.
 *
 * Core: 48 by 4 cells (a wide panel). Row 0 the tape above the robot, row 1 the robot `o[o]o`, row 2
 * the track (a waypoint every 2 columns, waypoint 0 at column 5, so 19 is at 43), row 3 crops with the
 * odometer post at the right, a cell clear of the crops around it. The robot's widest reach (rocking
 * back from 0, overshooting 19) stays two cells clear of the core's left edge and one of its right;
 * the tape reaches the core's last column only during the 75 ms overshoot at 19. Around it: the storm.
 * Above the core storm clouds drift over a horizon and a thunder catcher; beside it (a desktop panel,
 * one row high) catchers stand on the line under low one row clouds in the top row; a strike lights a
 * catcher once per idle loop, in the hold. The track and crops go on left and right, more crop rows
 * below, and a gust runs through them in the first part of each idle loop.
 *
 * | motion (one stop)                                                            | ms                |
 * | hover only, scan: a halo sweeps the tiles left, left to right, onto the pick | 360               |
 * | read: the tile glows up to its capital, the face types its letter, the target lights | 400       |
 * | anticipation: the robot rocks back a column                                  | 120               |
 * | roll: eased, wheels spin `o 0`, the trail lights up, the odometer ticks      | 200 + 250 per hop |
 * | brake: overshoots a column, settles                                          | 150               |
 * | water: the waypoint flares in its colour and settles; the used tile fades dim | 380              |
 *
 * | loop  | start (tiles light up)   | stops                  | hold                          | rewind | ms    |
 * | idle  | 400                      | 1500, 2250, 1500, 1500 | 1000, a strike on the catcher | 900    | 9050  |
 * | hover | 400, the marker fades in | 3110, 2860, 2110, 3110 | 1200, the trail flares        | 1200   | 13990 |
 *
 * The main action is the read and the roll together (the robot reads a colour, then rolls to it):
 * 4150 of the idle loop's 9050 ms.
 */
import { Canvas } from '#lib/scene.js';
import { HALO_GLYPHS, type Tone } from '#lib/replay/surface/ascii.js';
import { COLORS, LETTER, TONE, type Color } from './colors.js';

export const core = { cols: 48, rows: 4 };

/** The program as typed, left to right on the tape, as ring indices (`r o y g b v`). */
const TAPE = [1, 5, 0, 1];
/** Waypoint 0's column in the core. */
const W0 = 5;
/** The idle run's last waypoint, which the hover marks. */
const IDLE_END = 7;

const START = 400;
const SCAN = 360;
const READ = 400;
const RECOIL = 120;
const ROLL = 200;
const PER_HOP = 250;
const BRAKE = 150;
const WATER = 380;
/** How long a waypoint or tile rests on `mid` while it lights up or goes out. */
const FADE = 120;

interface Stop {
	/** The tile read, as its index on the tape. */
	tile: number;
	/** The waypoint it starts from and how many it rolls. */
	from: number;
	hops: number;
	/** The tiles the scan sweeps, left to right, ending on the pick (hover only). */
	scan: number[];
	start: number;
	end: number;
}

interface Loop {
	stops: Stop[];
	hold: number;
	holdEnd: number;
	rewind: number;
	length: number;
	reach: number;
}

const colorAt = (k: number) => ((k % 6) + 6) % 6;
/** Hops to the nearest waypoint of colour `c` ahead of waypoint `k`: a full lap when it stands on one. */
const hopsTo = (k: number, c: number) => ((c - colorAt(k) + 5) % 6) + 1;

/** Lays a program's stops end to end, from waypoint 0. */
function plan(order: number[], scanning: boolean, hold: number, rewind: number): Loop {
	let at = START;
	let k = 0;
	const left = TAPE.map((_, i) => i);
	const stops = order.map((tile) => {
		const hops = hopsTo(k, TAPE[tile]);
		// The sweep runs left to right over the tiles left and stops on the pick: it never steps back.
		const scan = scanning ? left.filter((i) => i <= tile) : [];
		left.splice(left.indexOf(tile), 1);
		const start = at;
		const end = start + (scanning ? SCAN : 0) + READ + RECOIL + ROLL + PER_HOP * hops + BRAKE + WATER;
		const stop = { tile, from: k, hops, scan, start, end };
		at = end;
		k += hops;
		return stop;
	});
	return { stops, hold: at, holdEnd: at + hold, rewind, length: at + hold + rewind, reach: k };
}

/** Idle: the tiles in the order typed. */
const IDLE = plan([0, 1, 2, 3], false, 1000, 900);
/** Hover: the order the greedy pick gives, `r v o o`. */
const BEST = plan([2, 1, 0, 3], true, 1200, 1200);

export const PERIOD = IDLE.length;
/** At rest: the idle hold after the strike has faded, the robot at 7, seven waypoints lit, every tile used. */
export const STILL = IDLE.hold + 850;
export const HOVER = BEST.length;
/** Under reduced motion, hovered: the hover hold after the flare, three rainbows lit and the marker at 7 behind. */
export const HOVER_STILL = BEST.hold + 1050;

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** A halo around a glowing cell: none, `mid`, or the glowing thing's own tone. */
type Halo = null | 'mid' | 'own';

/**
 * A tile on the tape. `tone` is `own` (its colour), or `mid` and `dim` as it goes out; `up` draws it in
 * capitals; `halo` lights the cells beside it. Brightest to darkest: capital with an own halo, capital
 * with a mid halo, capital, own with a mid halo, own, mid, dim.
 */
interface TileLook {
	tone: 'own' | 'mid' | 'dim';
	up: boolean;
	halo: Halo;
}
const FRESH: TileLook = { tone: 'own', up: false, halo: null };
/** The scan's highlight: the tile's own colour with a halo in `mid`. */
const SCANNED: TileLook = { tone: 'own', up: false, halo: 'mid' };
const BRIGHT: TileLook = { tone: 'own', up: true, halo: 'own' };
const SETTLING: TileLook = { tone: 'own', up: true, halo: 'mid' };
const RUNNING: TileLook = { tone: 'own', up: true, halo: null };
const FADING: TileLook = { tone: 'mid', up: false, halo: null };
const USED: TileLook = { tone: 'dim', up: false, halo: null };

/** Everything the loop's clock decides; the drawing reads only this and the waypoint lights. */
interface State {
	/** The robot's centre in columns from waypoint 0, in whole cells. */
	x: number;
	/** Waypoints reached so far: the odometer shows it. */
	reached: number;
	/** The waypoint the read has lit ahead of the robot, or null. */
	target: number | null;
	face: { ch: string; tone: Tone } | null;
	tiles: TileLook[];
	/** Waypoints flaring now, with how bright (0 to 1). */
	flares: Map<number, number>;
	/** The odometer's halo, in its own `warm`: up in the hover hold. */
	odometer: Halo;
	/** The idle marker's tone, or null when it is not shown (hover only). */
	marker: Tone | null;
	/** Time into the idle hold, for the strike on the catcher; null outside it. */
	strike: number | null;
}

/** The robot's face with nothing typed on it. */
const CURSOR = { ch: '_', tone: 'dim' as Tone };
const toneOf = (c: number): Tone => TONE[COLORS[c] as Color];
const letterOf = (c: number) => LETTER[COLORS[c] as Color];

/** A flare's brightness `ms` into it: up in 90 ms, held, back down by `span`. */
const flare = (ms: number, span: number) => (ms < 0 || ms >= span ? 0 : ms < 90 ? ms / 90 : ms < span - 140 ? 1 : (span - ms) / 140);

function stateAt(loop: Loop, time: number, hover: boolean): State {
	const s: State = {
		x: 0,
		reached: 0,
		target: null,
		face: null,
		tiles: TAPE.map(() => USED),
		flares: new Map(),
		odometer: null,
		marker: null,
		strike: null
	};

	// Start: the tiles light up one after another; hovered, the marker at 7 fades in.
	if (time < START) {
		s.face = CURSOR;
		s.tiles = TAPE.map((_, i) => (time < 40 + 80 * i ? USED : time < 40 + FADE + 80 * i ? FADING : FRESH));
		if (hover) s.marker = time < 130 ? null : time < 260 ? 'line' : 'dim';
		return s;
	}
	if (hover) s.marker = 'dim';

	const stop = loop.stops.find((st) => time < st.end);
	if (stop) {
		const used = loop.stops.slice(0, loop.stops.indexOf(stop)).map((st) => st.tile);
		s.tiles = TAPE.map((_, i) => (used.includes(i) ? USED : FRESH));
		const target = stop.from + stop.hops;
		const c = TAPE[stop.tile];
		const base = 2 * stop.from;
		let u = time - stop.start;
		s.reached = stop.from;
		s.x = base;
		if (used.length) {
			const lc = TAPE[loop.stops[used.length - 1].tile];
			s.face = { ch: letterOf(lc), tone: toneOf(lc) };
		} else s.face = CURSOR;

		// Scan: a halo sweeps the tiles left, left to right, each for its share of the beat, and stays on
		// the pick.
		if (stop.scan.length) {
			if (u < SCAN) {
				s.tiles[stop.scan[Math.floor((u / SCAN) * stop.scan.length)]] = SCANNED;
				return s;
			}
			u -= SCAN;
		}

		// Read: the tile glows up to its capital in its own colour, the face clears to a cursor and types
		// the letter, the target waypoint lights.
		if (u < READ) {
			s.tiles[stop.tile] = u < 70 ? SCANNED : BRIGHT;
			s.face = u < 130 ? CURSOR : { ch: letterOf(c), tone: toneOf(c) };
			if (u >= 130) s.target = target;
			return s;
		}
		u -= READ;
		// The tile's halo settles; it keeps its capital while its run lasts.
		s.tiles[stop.tile] = u < 80 ? SETTLING : RUNNING;
		s.face = { ch: letterOf(c), tone: toneOf(c) };
		s.target = target;

		const roll = ROLL + PER_HOP * stop.hops;
		if (u < RECOIL) {
			s.x = u < 40 ? base : base - 1;
		} else if (u < RECOIL + roll) {
			s.x = Math.round(base - 1 + (2 * stop.hops + 2) * ease((u - RECOIL) / roll));
		} else if (u < RECOIL + roll + BRAKE) {
			s.x = base + 2 * stop.hops + (u - RECOIL - roll < 75 ? 1 : 0);
		} else {
			// Water: the waypoint flares in its colour and settles; the tile goes out through mid.
			const w = u - RECOIL - roll - BRAKE;
			s.x = base + 2 * stop.hops;
			const f = flare(w, 330);
			if (f > 0) s.flares.set(target, f);
			s.tiles[stop.tile] = w < 130 ? FRESH : w < 130 + FADE ? FADING : USED;
		}
		s.reached = Math.max(stop.from, Math.min(target, Math.floor(s.x / 2)));
		return s;
	}

	const last = loop.stops[loop.stops.length - 1];
	const end = 2 * loop.reach;
	if (time < loop.holdEnd) {
		// Hold: idle, a strike on the catcher; hovered, the trail flares end to end and the odometer glows.
		const h = time - loop.hold;
		s.x = end;
		s.reached = loop.reach;
		s.face = { ch: letterOf(TAPE[last.tile]), tone: toneOf(TAPE[last.tile]) };
		if (hover) {
			s.odometer = h < 60 ? 'mid' : 'own';
			for (let k = 1; k <= loop.reach; k++) {
				const f = flare(h - 40 * (k - 1), 240);
				if (f > 0) s.flares.set(k, f);
			}
		} else s.strike = h;
		return s;
	}

	// Rewind: the robot rolls back to the start; the trail and odometer count down behind it.
	const ms = time - loop.holdEnd;
	s.x = Math.round(end * (1 - ease(clamp01(ms / loop.rewind))));
	s.reached = Math.max(0, Math.min(loop.reach, Math.floor(s.x / 2)));
	// The face clears to the cursor it starts the next loop with.
	s.face = ms < 150 ? { ch: letterOf(TAPE[last.tile]), tone: toneOf(TAPE[last.tile]) } : CURSOR;
	if (hover) {
		s.odometer = ms < 60 ? 'mid' : null;
		s.marker = ms < 120 ? 'dim' : ms < 240 ? 'line' : null;
	}
	return s;
}

/**
 * When each waypoint lights (the read lights the target ahead of the robot; the others light as the
 * robot rolls onto them) and when it goes out (the rewind rolls back past it), in ms into the loop.
 */
function lightTimes(loop: Loop, hover: boolean) {
	const on: number[] = [];
	const off: number[] = [];
	for (let time = 0; time <= loop.length; time++) {
		const s = stateAt(loop, time, hover);
		for (let k = 1; k <= loop.reach; k++) {
			const lit = k <= s.reached || s.target === k;
			if (lit && on[k] === undefined) on[k] = time;
			if (!lit && on[k] !== undefined && time >= loop.holdEnd && off[k] === undefined) off[k] = time;
		}
	}
	return { on, off };
}
const LIGHTS = { idle: lightTimes(IDLE, false), hover: lightTimes(BEST, true) };

/**
 * How lit waypoint `k` is at `time`: 0 dark, 1 `mid` while it lights up or goes out, 2 its colour. The
 * only owner of a waypoint's tone; the fade out at the rewind's end carries over the loop's seam.
 */
function lights(loop: Loop, times: { on: number[]; off: number[] }, k: number, time: number): 0 | 1 | 2 {
	const on = times.on[k];
	const off = times.off[k];
	if (on === undefined || off === undefined) return 0;
	if (time >= off) return time - off < FADE ? 1 : 0;
	if (time >= on) return time - on < FADE ? 1 : 2;
	return time + loop.length - off < FADE ? 1 : 0;
}

const CLOUDS = [
	'   .--.          .-~~-.         _.         ',
	' .(    )-.     (      )-.    .(  )_        ',
	'(________)    (__________)  (______)       '
];
/** The clouds when the sky has room for one row only. */
const LOW = '  .-(    )-.     .-(          )-.  .(  ).  ';
const HORIZON = ' _   __ _    _  ___   _ __    _   ';
/** A low cloud beside the core, for the catchers' side panels: one row, in the top row, clear of the track. */
const SIDE_CLOUD = '.-()-.';
/** The far catcher's column in the core, when the sky is tall enough for it. */
const CATCHER = 8;

/** The strike's brightness `ms` into the idle hold: a flash, held, dying away; dark at the still. */
const strikeLevel = (ms: number | null) => (ms === null || ms < 200 ? 0 : ms < 260 ? (ms - 200) / 60 : ms < 380 ? 1 : ms < 680 ? (680 - ms) / 300 : 0);

/**
 * The catcher's tip at a strike level (0 at rest, 1 at the flash's peak). The lightning has no colour
 * of its own, and every tone with a hue of its own is a waypoint colour here (the grid's `text` is the
 * green waypoint's pale green), so the strike never leaves `mid`, the one hue no waypoint uses: the tip
 * stays a `mid` capital and the flash grows its halo instead, ring by ring, each new ring coming in
 * `dim` and stepping up to `mid`. The steps sit evenly on the flash's 60 ms rise, so each lasts longer
 * than a frame.
 */
function strikeGlow(level: number): { tone: Tone; rings: { glyph: string; tone: Tone }[] } {
	if (level > 0.8)
		return {
			tone: 'mid',
			rings: [
				{ glyph: HALO_GLYPHS[0], tone: 'mid' },
				{ glyph: HALO_GLYPHS[1], tone: 'mid' }
			]
		};
	if (level > 0.5)
		return {
			tone: 'mid',
			rings: [
				{ glyph: HALO_GLYPHS[0], tone: 'mid' },
				{ glyph: HALO_GLYPHS[1], tone: 'dim' }
			]
		};
	if (level > 0.2) return { tone: 'mid', rings: [{ glyph: HALO_GLYPHS[0], tone: 'dim' }] };
	return { tone: 'mid', rings: [] };
}

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const ox = Math.floor((grid.cols - core.cols) / 2);
	// A spare row goes to the sky first, so a phone's one extra row shows the storm.
	const oy = Math.ceil((grid.rows - core.rows) / 2);
	const loop = hover === null ? IDLE : BEST;
	const time = wrap(hover ?? t, loop.length);
	const s = stateAt(loop, time, hover !== null);
	const at = (k: number) => ox + W0 + 2 * k;
	const blank = (x: number, y: number) => canvas.lines[y]?.[x] === ' ';

	// The storm. Above the core: drifting clouds (each band a whole pattern per idle loop), and with
	// three rows or more a horizon with the far catcher. Beside the core: catchers standing on the line,
	// and low one row clouds in the top row where no sky is above.
	const level = strikeLevel(s.strike);
	const catchers: number[] = [];
	const far = oy >= 3;
	const cloudRows = far ? oy - 2 : oy;
	/** Each cloud glyph: where it is, and its column when the strike began. */
	const cloudCells: [number, number, number][] = [];
	for (let y = 0; y < cloudRows; y++) {
		const band = cloudRows === 1 ? LOW : CLOUDS[wrap(y - (cloudRows - 1) + 2, 3)];
		const lane = Math.floor((cloudRows - 1 - y) / 3);
		const drift = Math.floor((t / PERIOD) * band.length);
		// How far the band has drifted since the strike began, so the flash lights each cloud by where
		// it stood then and a cloud drifting during the flash never dims and brightens again.
		const since = s.strike === null ? 0 : drift - Math.floor(((t - s.strike) / PERIOD) * band.length);
		for (let x = 0; x < grid.cols; x++) {
			const ch = band[wrap(x + drift + lane * 13, band.length)];
			if (ch !== ' ') {
				canvas.set(x, y, ch, 'dim');
				cloudCells.push([x, y, x + since]);
			}
		}
	}
	if (far) {
		const cx = ox + CATCHER;
		for (let x = 0; x < grid.cols; x++) {
			const ch = HORIZON[wrap(x - ox, HORIZON.length)];
			if (ch !== ' ' && Math.abs(x - cx) > 1) canvas.set(x, oy - 1, ch, 'line');
		}
		canvas.set(cx, oy - 1, '|', 'dim');
		catchers.push(cx);
	}
	// Side panels, outward from each core edge: a catcher 5 cells out, a low cloud 9 to 14 out, every
	// 16, each only where it fits whole with a cell to spare before the frame's edge.
	const sides = [
		{ room: ox, x: (d: number) => ox - d },
		{ room: grid.cols - ox - core.cols, x: (d: number) => ox + core.cols - 1 + d }
	];
	sides.forEach((side, i) => {
		for (let d0 = 0; d0 + 6 <= side.room - 1; d0 += 16) {
			const mast = side.x(d0 + 5);
			canvas.set(mast, oy + 1, '|', 'dim');
			if (i === 0) catchers.unshift(mast);
			else catchers.push(mast);
			if (oy === 0 && d0 + 15 <= side.room - 1) {
				const left = Math.min(side.x(d0 + 9), side.x(d0 + 14));
				[...SIDE_CLOUD].forEach((ch, dx) => {
					canvas.set(left + dx, 0, ch, 'dim');
					cloudCells.push([left + dx, 0, left + dx]);
				});
			}
		}
	});
	// The catchers' tips; the one struck is the far one, else the nearest left of the core, else the
	// strike lights the clouds over the far catcher's place alone.
	const struck = far ? ox + CATCHER : (catchers.find((x) => x < ox) ?? catchers[0] ?? ox + CATCHER);
	const tipY = far ? oy - 2 : oy;
	for (const cx of catchers) {
		const y = cx === ox + CATCHER && far ? oy - 2 : oy;
		const glow = strikeGlow(cx === struck ? level : 0);
		canvas.set(cx, y, 'Y', glow.tone);
		glow.rings.forEach((ring, r) =>
			[cx - r - 1, cx + r + 1].forEach((x) => {
				if (blank(x, y)) canvas.set(x, y, ring.glyph, ring.tone);
			})
		);
	}
	// The flash lights the clouds nearest the struck catcher from `dim` to `mid`, the strike's one
	// hue, reaching furthest over it, measured from where each cloud stood when the strike began.
	if (level > 0) {
		for (const [x, y, x0] of cloudCells) {
			const v = level - Math.abs(x0 - struck) / 7 - Math.max(0, tipY - 1 - y) / 4;
			if (v > 0.25) canvas.set(x, y, canvas.lines[y][x], 'mid');
		}
	}

	// The track: a waypoint every 2 columns, dim until it lights in its colour. A flare brightens a lit
	// waypoint in its own colour: first a halo in `mid` on the track beside it, then its capital letter
	// with the halo in its own tone. A track cell between two flares takes the brighter one's halo.
	const ty = oy + 2;
	const times = hover === null ? LIGHTS.idle : LIGHTS.hover;
	const halo = new Map<number, { f: number; tone: Tone }>();
	for (const [k, f] of s.flares) {
		const tone: Tone = f > 0.5 ? toneOf(colorAt(k)) : 'mid';
		for (const x of [at(k) - 1, at(k) + 1]) if ((halo.get(x)?.f ?? 0) < f) halo.set(x, { f, tone });
	}
	for (let x = 0; x < grid.cols; x++) {
		const col = x - ox - W0;
		if (wrap(col, 2)) {
			canvas.set(x, ty, '-', halo.get(x)?.tone ?? 'line');
			continue;
		}
		const k = col / 2;
		const c = colorAt(k);
		const lit = k >= 1 && k <= loop.reach ? lights(loop, times, k, time) : 0;
		const up = (s.flares.get(k) ?? 0) > 0.5;
		canvas.set(x, ty, up ? letterOf(c).toUpperCase() : letterOf(c), lit === 2 ? toneOf(c) : lit === 1 ? 'mid' : 'dim');
	}

	// Crops on the core's last row and every row below; a gust runs through them in the loop's first
	// 60%, bending them as it passes, and is gone before the hold. The odometer post keeps a cell clear
	// of them on every side.
	const odoX = ox + core.cols - 3;
	const clear = (x: number, y: number) => y - oy - 3 <= 1 && x >= odoX - 1 && x <= odoX + 2;
	const gust = (t / (PERIOD * 0.6)) * (grid.cols + 2 * grid.rows + 16) - 12;
	for (let y = oy + 3; y < grid.rows; y++) {
		const row = y - oy - 3;
		for (let x = 0; x < grid.cols; x++) {
			if (clear(x, y)) continue;
			const ch = wrap(x - ox + row, 2) ? 'w' : ',';
			const d = gust - row * 2 - x;
			const bent = d >= 0 && d < 4;
			canvas.set(x, y, bent ? (ch === 'w' ? '/' : '.') : ch, bent && d < 2 ? 'mid' : 'dim');
		}
	}

	// The marker where the idle run stopped (hover only): a caret in the field pointing up at
	// waypoint 7.
	if (s.marker) canvas.set(at(IDLE_END), oy + 3, '^', s.marker);

	// The robot: wheels that spin as it rolls, a face showing the colour it heads for.
	const rx = at(0) + s.x;
	const wheel = wrap(s.x, 2) ? '0' : 'o';
	canvas.set(rx - 2, oy + 1, wheel, 'mid');
	canvas.set(rx - 1, oy + 1, '[', 'ice');
	canvas.set(rx, oy + 1, s.face?.ch ?? ' ', s.face?.tone);
	canvas.set(rx + 1, oy + 1, ']', 'ice');
	canvas.set(rx + 2, oy + 1, wheel, 'mid');

	// The program tape riding above it, a tile every other cell so each has room for a halo: a tile
	// glows up in its own colour as it is read and goes out to dim once used.
	const tileX = (i: number) => rx - 3 + 2 * i;
	TAPE.forEach((c, i) => {
		const look = s.tiles[i];
		if (!look.halo) return;
		for (const x of [tileX(i) - 1, tileX(i) + 1]) canvas.set(x, oy, '·', look.halo === 'own' ? toneOf(c) : 'mid');
	});
	TAPE.forEach((c, i) => {
		const look = s.tiles[i];
		canvas.set(tileX(i), oy, look.up ? letterOf(c).toUpperCase() : letterOf(c), look.tone === 'own' ? toneOf(c) : look.tone);
	});

	// The odometer: a post in the field at the core's right, counting the waypoints rolled; in the
	// hover hold it glows in its own warm, with a halo beside it.
	[...String(s.reached).padStart(2, '0')].forEach((d, i) => canvas.set(odoX + i, oy + 3, d, 'warm'));
	if (s.odometer) for (const x of [odoX - 1, odoX + 2]) canvas.set(x, oy + 3, '·', s.odometer === 'own' ? 'warm' : 'mid');

	return canvas.frame();
}
