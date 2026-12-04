/**
 * 2026, day 2, Fulminating Farmland: the comic panel. The field robot rolls along the farm's rainbow
 * line of waypoints (`r o y g b v`, over and over). Its program rides above it as a tape of colour
 * tiles; for each tile it rolls ahead to the nearest waypoint of that colour, so how far it gets
 * depends on the order. Every waypoint it rolls over lights in its colour and stays lit, and an
 * odometer at the right counts them.
 *
 * Idle (part 1): the tiles `o v r o` in the order typed: hops of 1, 4, 1 and 1 end at waypoint 7.
 * Hover (part 2): the same tiles, the best one picked at every stop (a highlight scans the tiles left
 * over and lands on it): `r` is a full lap (6), then `v` just behind (5), `o` (2), and `o` again from
 * an orange waypoint, a full lap (6), ending at waypoint 19, past a faint stake at 7 where idle ended.
 * Loops while hovered.
 *
 * The tiles are made up for the panel; nothing comes from a puzzle input.
 *
 * Core: 48 by 4 cells (a wide panel). Row 0 the tape above the robot and the odometer, row 1 the
 * robot `o[o]o`, row 2 the track (a waypoint every 2 columns, waypoint 0 at column 2, so 19 is at 40),
 * row 3 crops. Around it the track and crops go on, storm clouds drift over a thunder catcher on the
 * horizon, and gusts ripple through more crop rows below.
 *
 * | motion (one stop)                                                      | ms                  |
 * | hover only, scan: a highlight runs over the tiles left and lands on the best | 360           |
 * | read: the tile glows hot, the face types its letter, the target glows  | 400                 |
 * | anticipation: the robot rocks back a column                            | 120                 |
 * | roll: eased, wheels spin `o 0`, the trail lights, the odometer ticks   | 200 + 250 per hop   |
 * | brake: overshoots a column, settles                                    | 150                 |
 * | water: the waypoint flares and settles; the used tile fades dim        | 380                 |
 *
 * | loop  | start (tiles glow up) | stops                  | hold                          | rewind | ms    |
 * | idle  | 400                   | 1500, 2250, 1500, 1500 | 1000, a strike on the catcher | 900    | 9050  |
 * | hover | 400, the stake fades in | 3110, 2860, 2110, 3110 | 1200, the trail flares    | 1200   | 13990 |
 */
import { Canvas } from '#lib/scene.js';
import type { Tone } from '#lib/replay/surface/ascii.js';
import { COLORS, LETTER, TONE, type Color } from './colors.js';

export const core = { cols: 48, rows: 4 };

/** The program as typed, left to right on the tape, as ring indices (`r o y g b v`). */
const TAPE = [1, 5, 0, 1];

const START = 400;
const SCAN = 360;
const READ = 400;
const RECOIL = 120;
const ROLL = 200;
const PER_HOP = 250;
const BRAKE = 150;
const WATER = 380;

interface Stop {
	/** The tile read, as its index on the tape. */
	tile: number;
	/** The waypoint it starts from and how many it rolls. */
	from: number;
	hops: number;
	/** The tiles the scan highlight visits, ending on the one picked (hover only). */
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
		const scan = scanning ? [...left, tile] : [];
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
/** At rest: the idle hold, the robot at 7 with seven waypoints lit and every tile used. */
export const STILL = IDLE.hold + 500;
export const HOVER = BEST.length;
/** Under reduced motion, hovered: the hover hold, three rainbows lit and the stake at 7 behind. */
export const HOVER_STILL = BEST.hold + 1000;

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

type TileLook = 'fresh' | 'hot' | 'lit' | 'mid' | 'used';

/** Everything the loop's clock decides; the drawing reads only this. */
interface State {
	/** The robot's centre in columns from waypoint 0, in whole cells. */
	x: number;
	/** Waypoints reached so far: 1 to `reached` are lit, and the odometer shows it. */
	reached: number;
	face: { ch: string; tone: Tone } | null;
	tiles: TileLook[];
	/** The waypoint the robot heads for, and how far its glow has come up. */
	target: { k: number; tone: Tone } | null;
	/** Waypoints flaring now. */
	flares: Set<number>;
	odometer: Tone;
	/** The idle stake's glyph, or null when it is not shown. */
	stake: string | null;
	/** Time into the idle hold, for the strike on the catcher; null outside it. */
	strike: number | null;
}

const toneOf = (c: number): Tone => TONE[COLORS[c] as Color];
const letterOf = (c: number) => LETTER[COLORS[c] as Color];

function stateAt(loop: Loop, time: number, hover: boolean): State {
	const s: State = {
		x: 0,
		reached: 0,
		face: null,
		tiles: TAPE.map(() => 'used'),
		target: null,
		flares: new Set(),
		odometer: 'warm',
		stake: null,
		strike: null
	};

	// Start: the tiles glow back up one after another; hovered, the stake at 7 fades in.
	if (time < START) {
		s.tiles = TAPE.map((_, i) => (time < 40 + 80 * i ? 'used' : time < 120 + 80 * i ? 'mid' : 'fresh'));
		if (hover) s.stake = time < 130 ? null : time < 260 ? '.' : time < 330 ? ':' : '|';
		return s;
	}
	if (hover) s.stake = '|';

	const stop = loop.stops.find((st) => time < st.end);
	if (stop) {
		const used = loop.stops.slice(0, loop.stops.indexOf(stop)).map((st) => st.tile);
		s.tiles = TAPE.map((_, i) => (used.includes(i) ? 'used' : 'fresh'));
		const target = stop.from + stop.hops;
		const c = TAPE[stop.tile];
		const base = 2 * stop.from;
		let u = time - stop.start;
		s.reached = stop.from;
		if (used.length) {
			const last = loop.stops[used.length - 1];
			const lc = TAPE[last.tile];
			s.face = { ch: letterOf(lc), tone: toneOf(lc) };
		}

		// Scan: the highlight steps over the tiles left and lands on the one picked.
		if (stop.scan.length) {
			if (u < SCAN) {
				const i = stop.scan[Math.min(stop.scan.length - 1, Math.floor((u / SCAN) * stop.scan.length))];
				s.tiles[i] = 'hot';
				s.x = base;
				return s;
			}
			u -= SCAN;
		}

		s.tiles[stop.tile] = u < READ ? 'hot' : 'lit';
		// Read: the face clears to a cursor and types the letter; the target glows up the ramp.
		if (u < READ) {
			s.x = base;
			s.face = u < 130 ? { ch: '_', tone: 'dim' } : { ch: letterOf(c), tone: toneOf(c) };
			if (u >= 130) s.target = { k: target, tone: u < 260 ? 'mid' : toneOf(c) };
			return s;
		}
		u -= READ;
		s.face = { ch: letterOf(c), tone: toneOf(c) };
		s.target = { k: target, tone: toneOf(c) };

		const roll = ROLL + PER_HOP * stop.hops;
		if (u < RECOIL) {
			s.x = u < 40 ? base : base - 1;
		} else if (u < RECOIL + roll) {
			s.x = Math.round(base - 1 + (2 * stop.hops + 2) * ease((u - RECOIL) / roll));
		} else if (u < RECOIL + roll + BRAKE) {
			s.x = base + 2 * stop.hops + (u - RECOIL - roll < 75 ? 1 : 0);
		} else {
			// Water: the waypoint flares and settles; the tile fades down the ramp.
			const w = u - RECOIL - roll - BRAKE;
			s.x = base + 2 * stop.hops;
			if (w < 190) s.flares.add(target);
			s.tiles[stop.tile] = w < 130 ? 'fresh' : w < 260 ? 'mid' : 'used';
		}
		s.reached = Math.max(stop.from, Math.min(target, Math.floor(s.x / 2)));
		return s;
	}

	const last = loop.stops[loop.stops.length - 1];
	const end = 2 * loop.reach;
	if (time < loop.holdEnd) {
		// Hold: idle, a strike on the catcher; hovered, the trail flares end to end.
		const h = time - loop.hold;
		s.x = end;
		s.reached = loop.reach;
		s.face = { ch: letterOf(TAPE[last.tile]), tone: toneOf(TAPE[last.tile]) };
		if (hover) {
			s.odometer = 'hot';
			for (let k = 1; k <= loop.reach; k++) if (h >= 40 * (k - 1) && h < 40 * (k - 1) + 160) s.flares.add(k);
		} else s.strike = h;
		return s;
	}

	// Rewind: the robot rolls back to the start; the trail and odometer count down behind it.
	const r = (time - loop.holdEnd) / loop.rewind;
	s.x = Math.round(end * (1 - ease(clamp01(r))));
	s.reached = Math.max(0, Math.min(loop.reach, Math.floor(s.x / 2)));
	if (hover) {
		const ms = time - loop.holdEnd;
		s.stake = ms < 120 ? '|' : ms < 240 ? ':' : ms < 360 ? '.' : null;
	}
	return s;
}

const CLOUDS = [
	'   .--.          .-~~-.         _.        ',
	' .(    )-.     (      )-.    .(  )_      ',
	'(________)    (__________)  (______)     '
];
const HORIZON = ' _   __ _    _  ___   _ __    _   ';
/** The catcher's column in the core. */
const CATCHER = 8;

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const ox = Math.floor((grid.cols - core.cols) / 2);
	const oy = Math.floor((grid.rows - core.rows) / 2);
	const loop = hover === null ? IDLE : BEST;
	const s = stateAt(loop, hover ?? t, hover !== null);
	const wrap = (i: number, n: number) => ((i % n) + n) % n;

	// The sky: storm clouds drifting left a whole pattern per idle loop, over a horizon with the catcher.
	const drift = Math.floor((t / PERIOD) * CLOUDS[0].length);
	const strike = s.strike;
	const flash = strike !== null && strike >= 200 && strike < 520;
	const cx = ox + CATCHER;
	for (let y = 0; y < oy - 2; y++) {
		const band = CLOUDS[wrap(y - (oy - 3) + 2, 3)];
		const lane = Math.floor((oy - 3 - y) / 3);
		for (let x = 0; x < grid.cols; x++) {
			const ch = band[wrap(x + drift + lane * 13, band.length)];
			if (ch === ' ') continue;
			const lit = flash && y >= oy - 4 && Math.abs(x - cx) <= 4;
			canvas.set(x, y, ch, lit ? (strike! < 360 ? 'warm' : 'mid') : 'line');
		}
	}
	if (oy >= 1) {
		for (let x = 0; x < grid.cols; x++) {
			const ch = HORIZON[wrap(x - ox, HORIZON.length)];
			if (ch !== ' ' && Math.abs(x - cx) > 1) canvas.set(x, oy - 1, ch, 'line');
		}
	}
	if (oy >= 3) {
		// The thunder catcher: a mast on the horizon; a strike lights its tip and the cloud above.
		const tip = flash ? (strike! < 360 ? 'hot' : 'warm') : 'mid';
		canvas.set(cx, oy - 2, flash ? '*' : 'Y', tip);
		canvas.set(cx, oy - 1, '|', 'dim');
		if (flash && strike! < 360 && oy >= 4) canvas.set(cx, oy - 3, '/', 'hot');
	}

	// The track: a waypoint every 2 columns, dim until the robot has rolled over it.
	const ty = oy + 2;
	for (let x = 0; x < grid.cols; x++) {
		const col = x - ox - 2;
		if (wrap(col, 2)) {
			canvas.set(x, ty, '-', 'line');
			continue;
		}
		const k = col / 2;
		const c = colorAt(k);
		let tone: Tone = k >= 1 && k <= s.reached ? toneOf(c) : 'dim';
		if (s.target && s.target.k === k && k > s.reached) tone = s.target.tone;
		canvas.set(x, ty, s.flares.has(k) ? '*' : letterOf(c), s.flares.has(k) ? 'hot' : tone);
	}

	// Crops on the core's last row and every row below, with a gust bending them as it passes.
	const gust = (t / PERIOD) * (grid.cols + 24) - 12;
	for (let y = oy + 3; y < grid.rows; y++) {
		const row = y - oy - 3;
		for (let x = 0; x < grid.cols; x++) {
			const ch = wrap(x - ox + row, 2) ? 'w' : ',';
			const d = gust - row * 2 - x;
			const bent = d >= 0 && d < 4;
			canvas.set(x, y, bent ? (ch === 'w' ? '/' : '.') : ch, bent && d < 2 ? 'mid' : 'dim');
		}
	}

	// The stake where the idle run stopped (hover only), under the robot's row.
	const at = (k: number) => ox + 2 + 2 * k;
	if (s.stake) canvas.set(at(7), oy + 1, s.stake, 'dim');

	// The robot: wheels that spin as it rolls, a face showing the colour it heads for.
	const rx = ox + 2 + s.x;
	const wheel = wrap(s.x, 2) ? '0' : 'o';
	canvas.set(rx - 2, oy + 1, wheel, 'mid');
	canvas.set(rx - 1, oy + 1, '[', 'ice');
	canvas.set(rx, oy + 1, s.face?.ch ?? ' ', s.face?.tone);
	canvas.set(rx + 1, oy + 1, ']', 'ice');
	canvas.set(rx + 2, oy + 1, wheel, 'mid');

	// The program tape riding above it: a tile glows hot as it is read and fades dim once used.
	TAPE.forEach((c, i) => {
		const look = s.tiles[i];
		const ch = look === 'hot' || look === 'lit' ? letterOf(c).toUpperCase() : letterOf(c);
		const tone: Tone = look === 'hot' ? 'hot' : look === 'mid' ? 'mid' : look === 'used' ? 'dim' : toneOf(c);
		canvas.set(rx - 1 + i, oy, ch, tone);
	});

	// The odometer: waypoints rolled, at the core's right.
	[...String(s.reached).padStart(2, '0')].forEach((d, i) => canvas.set(ox + 46 + i, oy, d, s.odometer));

	return canvas.frame();
}
