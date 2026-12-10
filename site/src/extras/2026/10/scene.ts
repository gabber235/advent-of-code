/**
 * 2026, day 10, Icy Expanse: the comic panel. You stand on the shore of the frozen lake at a radio
 * (`[ ]`, its antenna tip `+` above), and under the clear ice one region of the crystal maze shows through:
 * crystals `/\`, ice floor with a faint `.`, three shelters `{}` and three robots `[]`, each robot
 * walled into its own pocket. A command types onto the tape beside the radio, a crack of light runs
 * along the ice, and a robot rolls one tile.
 *
 * Idle (part 1): one robot at a time. A ripple of light (`::`) spreads from it through its corridor a
 * ring at a time; a ring that leads nowhere dies in a red `x`; when the ripple reaches the shelter it
 * glints, the shortest path traces back in arrows, and the robot rolls there command by command and
 * sinks in, lighting the shelter. A goes straight in; C's ripple forks and both arms reach its
 * shelter in two rings; B's dies once in a dead end and takes three commands. The shelters flare, the crystals light left to right, and
 * time stutters back: the crystals shimmer, the tape erases and the robots run their paths backwards.
 * Hover (part 2): the radio's switch flips to broadcast and every command moves every robot at once.
 * Some roll, some jolt against a crystal (it flares); A, safe after the first `D`, rolls straight back
 * out on the second and turns red until the last `U` brings it home with the other two. `DDLU` lands
 * all three at once, two commands shorter than idle's `D LU DDL`.
 *
 * The map is made up for the panel; nothing comes from a puzzle input. One region of 10 by 5 tiles:
 *
 *   ##########    A (1,1) to shelter (1,2): D. Ripple: the shelter, at once.
 *   #A##.B####    C (8,3) to (7,2): L U. Ring 1 (7,3) and (8,2), both touch the shelter.
 *   #S###.#S.#    B (5,1) to (4,3): D D L. Ring 1 (5,2) and (4,1), a dead end; ring 2 (5,3).
 *   #.##S.#.C#    Broadcast: DDLU is the only string of 4 that lands all three, and none shorter
 *   ##########    does (B needs D D L; after D D L, A stands outside its shelter).
 *
 * Core: 21 by 9 cells. Rows 0 to 2 the shore (you, the radio, the tape), row 3 the ice, rows 4 to 8
 * the region, a tile 2 columns by 1 row (square on screen); column 20 is the gap to the next region.
 * Around the core the lake goes on: more regions in faint crystal to the sides and below, the ice and
 * the snowy shore run on, and snow drifts across the sky.
 *
 * Tones, one job each: crystals `violet` (scenery crystals faint); the ice `ice` faint, its cracks of
 * light `ice`; robots `text`, a robot that left its shelter `red`; shelters `dim` when empty, a `warm`
 * light when one is found or holds its robot; the ripple `cool`, the path's arrows `mid`, a dead end's
 * `x` `red`; the tape and the radio's display `cool`; you and the radio `text`; the antenna tip an
 * unlit `dim` lamp that lights `violet` in broadcast, with its rings. Lights inside the region glow by their step alone (no halo ring), so no
 * ring glyph lands on a crystal.
 *
 * A robot sinks into its shelter in two steps that stay inside the tile: it rests on it (80), its
 * top drops to `==` (70) and to `__` (70), then the shelter shows lit, overshoots to bright and
 * settles (200). Climbing out is the same played backwards: the light steps down (50), `__`, `==`,
 * `[]` (50 each), a rest (50), then it rolls.
 *
 * | idle beat (a command is 550: types 0, crack 100, rolls 250 to 550)   | ms           |
 * | rest: robots on their starts, tape empty                             | 0 to 300     |
 * | A: ripple 1 ring 200, glint 250, `D`, sinks in 450                   | 300 to 1750  |
 * | C: ripple 2 rings 400 (it forks), glint and path, `L U`, sinks       | 1750 to 3950 |
 * | B: ripple 3 rings 600 (dead end `x`), glint and path, `D D L`, sinks | 3950 to 6900 |
 * | harvest: the shelters flare, the crystals light left to right        | 6900 to 8100 |
 * | held (`STILL` 8400)                                                  | 8100 to 8700 |
 * | time stutters: crystals shimmer right to left, the tape erases; one  | 8700 to 9900 |
 * |   at a time (B, C, A) a robot climbs out and runs its moves back     |              |
 *
 * | hover beat (a broadcast is 1200: types 0, rings and crack 150,       | ms           |
 * |   every robot lurches 450 to 750, sinks or reads to 1200)            |              |
 * | the switch flips to broadcast, the antenna tip lights violet         | 0 to 500     |
 * | `D`: A into its shelter, B rolls, C bumps                            | 500 to 1700  |
 * | `D`: A climbs back out (its light dies, A turns red), B rolls, C bumps| 1700 to 2900 |
 * | `L`: A bumps, B into its shelter, C rolls                            | 2900 to 4100 |
 * | `U`: A back in, B bumps the ceiling (its light flares), C in         | 4100 to 5300 |
 * | harvest, as idle                                                     | 5300 to 6800 |
 * | held (`HOVER_STILL` 7000)                                            | 6800 to 7200 |
 * | time stutters back, the tape clears, the switch flips back; A, then  | 7200 to 8400 |
 * |   C, then B climb out, and the broadcasts run backwards              |              |
 */
import { Beats, Canvas, clamp01, place, quadInOut, scroll, wrap, type GlowStep, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 9 };

type Vec = readonly [number, number];
type Cmd = 'U' | 'D' | 'L' | 'R';
/** The order the ripple tries its ways in, so a tie between two shortest paths goes to the one listed first. */
const CMDS: readonly Cmd[] = ['L', 'D', 'U', 'R'];
const DIR: Record<Cmd, Vec> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const ARROW: Record<Cmd, string> = { U: '^', D: 'v', L: '<', R: '>' };

/** The made up region: `#` crystal, anything else ice floor. Robots and shelters are listed below. */
const MAP = ['##########', '#A##.B####', '#S###.#S.#', '#.##S.#.C#', '##########'];
const isWall = (i: number, j: number) => (MAP[j]?.[i] ?? '#') === '#';
/** A, B, C, and each one's shelter. */
const ROBOTS: readonly Vec[] = [
	[1, 1],
	[5, 1],
	[8, 3]
];
const SHELTERS: readonly Vec[] = [
	[1, 2],
	[4, 3],
	[7, 2]
];
const same = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1];
const ahead = (p: Vec, c: Cmd): Vec => [p[0] + DIR[c][0], p[1] + DIR[c][1]];
/** Where a robot ends up after a command: a tile on, or where it stands when a crystal stops it. */
const roll = (p: Vec, c: Cmd): Vec => (isWall(...ahead(p, c)) ? p : ahead(p, c));

/** Core rows and columns. */
const TIP = 0;
const ANTENNA = 1;
const SHORE = 2;
const ICE = 3;
const FLOOR = 4;
/** The radio's antenna and display column; the tape starts two columns right of the radio. */
const RADIO = 3;
const TAPE = 6;

/** Idle timings. */
const RING = 200;
const GLINT = 250;
const COMMAND = 550;
const CRACK_AT = 100;
const ROLL_AT = 250;
const ROLL = 300;
/** The idle beat's tail after the last roll: the robot sinks in and its shelter's light settles. */
const SINK = 450;
/** A robot on its shelter starts to sink this long after it arrives, and each of its two sink steps takes `SINK_STEP`. */
const SUNK = 80;
const SINK_STEP = 70;
/** Climbing out: the light steps down, `__`, `==`, `[]`, a rest, `CLIMB_STEP` each; it rolls `CLIMB` after it starts. */
const CLIMB_STEP = 50;
const CLIMB = 4 * CLIMB_STEP;
/** Hover timings. */
const CAST = 1200;
const CAST_CRACK = 150;
const LURCH = 450;
const JOLT = 150;
const FLARE = 400;

/** A light that climbs and falls a glow step at a time: keys laid in time order, never two steps at once. */
class Track {
	private keys: [number, GlowStep][] = [[-Infinity, 0]];
	at(t: number): GlowStep {
		let step = this.keys[0][1];
		for (const [k, s] of this.keys) {
			if (k > t) break;
			step = s;
		}
		return step;
	}
	/** Steps from where it stands to `step`, one step every `dt` ms from `t`. */
	to(t: number, step: GlowStep, dt = 70) {
		let s = this.keys[this.keys.length - 1][1];
		let at = t;
		while (s !== step) {
			s = (s + Math.sign(step - s)) as GlowStep;
			this.keys.push([at, s]);
			at += dt;
		}
	}
}

interface Move {
	r: number;
	from: Vec;
	to: Vec;
	t0: number;
	dur: number;
}
interface Bump {
	r: number;
	wall: Vec;
	t0: number;
}
interface Typed {
	ch: string;
	col: number;
	at: number;
	gone: number;
}
/** A crack of light along the ice from core column `from` to `to`, `ms` per column. */
interface Crack {
	at: number;
	from: number;
	to: number;
	ms: number;
}
/** One robot's ripple in the idle loop: its rings, dead ends and the path it traces back. */
interface Search {
	r: number;
	start: number;
	glint: number;
	end: number;
	rings: Vec[][];
	dead: { tile: Vec; at: number }[];
	path: { tile: Vec; arrow: string; at: number; until: number }[];
}
interface Loop {
	length: number;
	held: number;
	broadcast: boolean;
	casts: number[];
	moves: Move[];
	bumps: Bump[];
	typed: Typed[];
	cracks: Crack[];
	searches: Search[];
	/** Per robot: the spans it sits sunk in its shelter (drawn as the shelter), when it starts to sink, when it starts to climb out, and when it shows outside after leaving it. */
	sunk: [number, number][][];
	sinks: number[][];
	climbs: number[][];
	exits: number[][];
	shelters: Track[];
	tip: Track;
	harvest: number;
	rewind: number;
}

/** The ripple from a robot: rings of tiles by distance until one holds its shelter, and the shortest way back. */
function ripple(from: Vec, goal: Vec) {
	const key = (p: Vec) => `${p[0]},${p[1]}`;
	const prev = new Map<string, { p: Vec; c: Cmd } | null>([[key(from), null]]);
	const rings: Vec[][] = [];
	let ring: Vec[] = [from];
	while (!ring.some((p) => same(p, goal))) {
		const next: Vec[] = [];
		for (const p of ring)
			for (const c of CMDS) {
				const n = roll(p, c);
				if (same(n, p) || prev.has(key(n))) continue;
				prev.set(key(n), { p, c });
				next.push(n);
			}
		rings.push(next);
		ring = next;
	}
	const cmds: Cmd[] = [];
	const tiles: Vec[] = [];
	for (let p = goal; !same(p, from); ) {
		const s = prev.get(key(p))!;
		cmds.unshift(s.c);
		tiles.unshift(s.p);
		p = s.p;
	}
	/** A tile of ring `k` leads on when a tile of the next ring is a roll away: else the ripple dies there. */
	const leads = (p: Vec, k: number) => CMDS.some((c) => rings[k + 1]?.some((n) => same(n, roll(p, c))));
	return { rings, cmds, tiles, leads };
}

/** The sunk spans and exits that follow from a loop's moves, and the shelters' lights for them. */
function settle(
	loop: Omit<Loop, 'sunk' | 'sinks' | 'climbs' | 'exits'>,
	extra: [number, number, (tr: Track) => void][]
): Pick<Loop, 'sunk' | 'sinks' | 'climbs' | 'exits'> {
	const sunk: [number, number][][] = ROBOTS.map(() => []);
	const sinks: number[][] = ROBOTS.map(() => []);
	const climbs: number[][] = ROBOTS.map(() => []);
	const exits: number[][] = ROBOTS.map(() => []);
	const events: [number, number, (tr: Track) => void][] = [...extra];
	for (const m of loop.moves) {
		const open = sunk[m.r][sunk[m.r].length - 1];
		// A robot sunk in its shelter climbs out before it rolls, in the loop and in the rewind alike.
		if (open && open[1] === Infinity && same(m.from, SHELTERS[m.r])) {
			const climb = m.t0 - CLIMB;
			open[1] = climb + CLIMB_STEP;
			climbs[m.r].push(climb);
			if (m.t0 < loop.rewind) exits[m.r].push(m.t0);
			events.push([climb, m.r, (tr) => tr.to(climb, 0, CLIMB_STEP)]);
		}
		// Rolling through its shelter while time runs backwards, a robot does not sink.
		if (m.t0 < loop.rewind && same(m.to, SHELTERS[m.r]) && !same(m.from, SHELTERS[m.r])) {
			const sink = m.t0 + m.dur + SUNK;
			const lit = sink + 2 * SINK_STEP;
			sinks[m.r].push(sink);
			sunk[m.r].push([lit, Infinity]);
			events.push([lit, m.r, (tr) => tr.to(lit, 3, 60)]);
			// The overshoot settles back to lit, unless the harvest lifts it again soon after: then it holds.
			if (lit + 200 + 250 < loop.harvest) events.push([lit + 200, m.r, (tr) => tr.to(lit + 200, 2)]);
		}
	}
	for (const b of loop.bumps)
		if (sunk[b.r].some(([a, z]) => a <= b.t0 && b.t0 < z)) {
			events.push([b.t0, b.r, (tr) => tr.to(b.t0, 3)]);
			events.push([b.t0 + FLARE, b.r, (tr) => tr.to(b.t0 + FLARE, 2)]);
		}
	ROBOTS.forEach((_, r) => {
		events.push([loop.harvest, r, (tr) => tr.to(loop.harvest, 4, 80)]);
		events.push([loop.harvest + 400, r, (tr) => tr.to(loop.harvest + 400, 3)]);
	});
	events.sort((a, b) => a[0] - b[0]).forEach(([, r, fn]) => fn(loop.shelters[r]));
	return { sunk, sinks, climbs, exits };
}

/** The rewind's lead in, and each backwards roll. */
const REWIND_AT = 100;
const BACK = 100;

/**
 * Plays a loop's moves backwards one robot at a time in `order`, from `at`: each robot climbs out of
 * its shelter (`CLIMB`), then runs its moves last first, `BACK` ms each. Returns the moves and when the
 * last one ends.
 */
function rewindMoves(moves: Move[], order: number[], at: number): { moves: Move[]; end: number } {
	const out: Move[] = [];
	let t = at;
	for (const r of order) {
		const back = moves.filter((m) => m.r === r).reverse();
		if (!back.length) continue;
		t += CLIMB;
		for (const m of back) {
			out.push({ r, from: m.to, to: m.from, t0: t, dur: BACK });
			t += BACK;
		}
	}
	return { moves: out, end: t };
}
/** How long a rewind of `moves` takes: the lead in, a climb per robot that moved, a roll per move. */
const rewindLength = (moves: Move[]) => REWIND_AT + new Set(moves.map((m) => m.r)).size * CLIMB + moves.length * BACK;

function buildIdle(): Loop {
	const beats = new Beats<{ kind: string }>();
	beats.push(300, { kind: 'rest' });
	const moves: Move[] = [];
	const typed: Typed[] = [];
	const cracks: Crack[] = [];
	const searches: Search[] = [];
	const shelters = ROBOTS.map(() => new Track());
	const extra: [number, number, (tr: Track) => void][] = [];
	let col = TAPE;
	for (const r of [0, 2, 1]) {
		const { rings, cmds, tiles, leads } = ripple(ROBOTS[r], SHELTERS[r]);
		const start = beats.push(rings.length * RING + GLINT + cmds.length * COMMAND + SINK, { kind: 'run' });
		const glint = start + rings.length * RING;
		const first = glint + GLINT;
		let pos = ROBOTS[r];
		cmds.forEach((cmd, k) => {
			const at = first + k * COMMAND;
			typed.push({ ch: cmd, col: col++, at, gone: 0 });
			cracks.push({ at: at + CRACK_AT, from: RADIO, to: 2 * pos[0] + (2 * pos[0] >= RADIO ? 0 : 1), ms: 12 });
			const to = roll(pos, cmd);
			moves.push({ r, from: pos, to, t0: at + ROLL_AT, dur: ROLL });
			pos = to;
		});
		col++;
		const end = first + cmds.length * COMMAND + SINK;
		searches.push({
			r,
			start,
			glint,
			end,
			rings,
			dead: rings.flatMap((ring, k) => (k < rings.length - 1 ? ring.filter((p) => !leads(p, k)).map((tile) => ({ tile, at: start + (k + 1) * RING })) : [])),
			path: tiles.slice(1).map((tile, m) => ({
				tile,
				arrow: ARROW[cmds[m + 1]],
				at: glint + (tiles.length - 2 - m) * 60,
				until: first + (m + 1) * COMMAND + ROLL_AT
			}))
		});
		const found = start + (rings.length - 1) * RING;
		extra.push([found, r, (tr) => tr.to(found, 1)]);
		extra.push([glint, r, (tr) => tr.to(glint, 3)]);
		extra.push([glint + 170, r, (tr) => tr.to(glint + 170, 1)]);
	}
	const harvest = beats.push(1200, { kind: 'harvest' });
	beats.hold(600, { kind: 'hold' });
	const rewind = beats.push(rewindLength(moves), { kind: 'rewind' });
	typed.forEach((ty, i) => (ty.gone = rewind + 60 * (typed.length - 1 - i)));
	moves.push(...rewindMoves(moves, [1, 2, 0], rewind + REWIND_AT).moves);
	const loop = { length: beats.length, held: beats.held, broadcast: false, casts: [], moves, bumps: [], typed, cracks, searches, shelters, tip: new Track(), harvest, rewind };
	return { ...loop, ...settle(loop, extra) };
}

function buildHover(): Loop {
	const beats = new Beats<{ kind: string }>();
	beats.push(500, { kind: 'switch' });
	const groups: Move[][] = [];
	const bumps: Bump[] = [];
	const typed: Typed[] = [];
	const cracks: Crack[] = [];
	const casts: number[] = [];
	const tip = new Track();
	tip.to(250, 2, 100);
	let pos = [...ROBOTS];
	(['D', 'D', 'L', 'U'] as Cmd[]).forEach((cmd, k) => {
		const b = beats.push(CAST, { kind: 'cast' });
		casts.push(b);
		typed.push({ ch: cmd, col: TAPE + k, at: b, gone: 0 });
		cracks.push({ at: b + CAST_CRACK, from: RADIO, to: 0, ms: 16 }, { at: b + CAST_CRACK, from: RADIO, to: 19, ms: 16 });
		tip.to(b + CAST_CRACK, 3);
		tip.to(b + LURCH, 2);
		const group: Move[] = [];
		pos = pos.map((p, r) => {
			const to = roll(p, cmd);
			if (same(to, p)) bumps.push({ r, wall: ahead(p, cmd), t0: b + LURCH });
			else group.push({ r, from: p, to, t0: b + LURCH, dur: ROLL });
			return to;
		});
		groups.push(group);
	});
	const harvest = beats.push(1500, { kind: 'harvest' });
	beats.hold(400, { kind: 'hold' });
	const forward = groups.flat();
	const rewind = beats.push(rewindLength(forward), { kind: 'rewind' });
	tip.to(rewind + 200, 0, 100);
	typed.forEach((ty, i) => (ty.gone = rewind + 60 * (typed.length - 1 - i)));
	const moves = [...forward, ...rewindMoves(forward, [0, 2, 1], rewind + REWIND_AT).moves];
	const loop = { length: beats.length, held: beats.held, broadcast: true, casts, moves, bumps, typed, cracks, searches: [], shelters: ROBOTS.map(() => new Track()), tip, harvest, rewind };
	return { ...loop, ...settle(loop, []) };
}

const IDLE = buildIdle();
const HOVERED = buildHover();

export const PERIOD = IDLE.length;
/** At rest: all three robots sunk in their lit shelters, the crystals glowing, the tape full. */
export const STILL = IDLE.held;
export const HOVER = HOVERED.length;
/** Under reduced motion, hovered: the same harvest after one broadcast string, `DDLU`. */
export const HOVER_STILL = HOVERED.held;

/** Faint crystal mazes of the other regions, side by side and below, kept a column and a row apart. */
const OTHERS = [
	['##########', '#..#....##', '#.##.##..#', '#....#.#.#', '##########'],
	['##########', '#.#...#..#', '#...#.#.##', '##.#...#.#', '##########']
];
const SNOW = "*        .           '        .     ";
const GROUND = "_._ ,__._'_ ._,_";

/** A robot's top left cell at `T`: a sideways roll passes through the column between two tiles. */
function robotAt(loop: Loop, r: number, T: number) {
	let x = 2 * ROBOTS[r][0];
	let y = FLOOR + ROBOTS[r][1];
	for (const m of loop.moves) {
		if (m.r !== r || T < m.t0) continue;
		const u = clamp01((T - m.t0) / m.dur);
		x = 2 * m.from[0] + Math.round(quadInOut(u) * 2 * (m.to[0] - m.from[0]));
		y = FLOOR + m.from[1] + (u >= 0.5 ? m.to[1] - m.from[1] : 0);
	}
	return { x, y };
}

/** A region crystal's glow step and whether it shimmers (drawn flipped) at `T`. */
function crystal(loop: Loop, i: number, j: number, T: number): { step: GlowStep; flip: boolean } {
	if (T >= loop.rewind) {
		const band = 9.5 - ((T - loop.rewind) / 600) * 12;
		if (Math.abs(i - band) <= 1) return { step: 3, flip: true };
		return { step: i > band ? 2 : 3, flip: false };
	}
	if (T >= loop.harvest + 150 + i * 60) return { step: 3, flip: false };
	if (loop.bumps.some((b) => same(b.wall, [i, j]) && b.t0 <= T && T < b.t0 + FLARE)) return { step: 3, flip: false };
	return { step: 2, flip: false };
}

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const c = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const loop = hover === null ? IDLE : HOVERED;
	const T = hover ?? t;
	const tile = (p: Vec) => ({ x: ox + 2 * p[0], y: oy + FLOOR + p[1] });
	const pair = (p: Vec, a: string, b: string, tone: Tone, step?: GlowStep) => {
		const { x, y } = tile(p);
		c.set(x, y, a, tone, step);
		c.set(x + 1, y, b, tone, step);
	};

	// The sky: snow drifting on the wind above the ice, outside the core; the snowy shore runs on.
	const drift = scroll(t, SNOW.length, { period: PERIOD, ms: 350 });
	for (let y = 0; y < oy + ICE; y++)
		for (let x = 0; x < grid.cols; x++) {
			// The shore row stays clear for you, the radio and the longest tape; the sky over the core is clear.
			if (y === oy + SHORE ? x >= ox && x < ox + TAPE + 9 : y >= oy && x >= ox && x < ox + core.cols) continue;
			if (y === oy + SHORE) {
				const ch = GROUND[wrap(x, GROUND.length)];
				if (ch !== ' ') c.set(x, y, ch, 'dim');
				continue;
			}
			const ch = SNOW[wrap(x + drift + y * 13, SNOW.length)];
			if (ch !== ' ') c.set(x, y, ch, ch === '*' ? 'dim' : 'line');
		}

	// The ice, faint, across the whole lake.
	// A flat `-`: VT323 draws `~` at panel size like a row of `N`s.
	for (let x = 0; x < grid.cols; x++) c.set(x, oy + ICE, '-', 'ice', 1);

	// The other regions under the ice, in faint crystal.
	for (let y = oy + FLOOR; y < grid.rows; y++)
		for (let x = 0; x < grid.cols; x++) {
			const rx = x - ox;
			const ry = y - oy - FLOOR;
			const bx = Math.floor(rx / 21);
			const by = Math.floor(ry / 6);
			if (bx === 0 && by === 0) continue;
			const lx = wrap(rx, 21);
			const ly = wrap(ry, 6);
			if (lx === 20 || ly === 5) continue;
			if (OTHERS[wrap(bx + by, 2)][ly][Math.floor(lx / 2)] === '#') c.set(x, y, lx % 2 ? '\\' : '/', 'violet', 1);
		}

	// The region: crystals and floor.
	MAP.forEach((row, j) =>
		[...row].forEach((_, i) => {
			if (isWall(i, j)) {
				const { step, flip } = crystal(loop, i, j, T);
				pair([i, j], flip ? '\\' : '/', flip ? '/' : '\\', 'violet', step);
			} else if (!SHELTERS.some((s) => same(s, [i, j]))) {
				const { x, y } = tile([i, j]);
				c.set(x, y, '.', 'line');
			}
		})
	);

	// The ripple of the robot searching (idle): rings, dead ends, the path traced back.
	for (const s of loop.searches) {
		if (T < s.start || T >= s.end) continue;
		s.rings.forEach((ring, k) => {
			const fire = s.start + k * RING;
			for (const p of ring) {
				if (same(p, SHELTERS[s.r]) || T < fire) continue;
				const dead = s.dead.find((d) => same(d.tile, p));
				if (dead && T >= dead.at) {
					const { x, y } = tile(p);
					c.set(x, y, 'x', 'red');
					c.set(x + 1, y, ' ');
					continue;
				}
				const way = s.path.find((w) => same(w.tile, p));
				if (way && T >= way.at) {
					if (T < way.until) pair(p, way.arrow, way.arrow, 'mid');
					continue;
				}
				const step: GlowStep = T < s.glint ? (T - fire < 70 ? 1 : 2) : way || T < s.glint + 100 ? 1 : 0;
				if (step) pair(p, ':', ':', 'cool', step);
			}
		});
	}

	// The shelters: dim when empty, a warm light when found or holding their robot.
	SHELTERS.forEach((p, r) => {
		const step = loop.shelters[r].at(T);
		pair(p, '{', '}', step ? 'warm' : 'dim', step);
	});

	// The robots: one sinks into its shelter in two steps (`==`, `__`) and is then drawn as its lit
	// shelter; it climbs out the same way backwards.
	ROBOTS.forEach((_, r) => {
		if (loop.sunk[r].some(([a, z]) => a <= T && T < z)) return;
		const { x, y } = robotAt(loop, r, T);
		const jolt = loop.bumps.some((b) => b.r === r && b.t0 <= T && T < b.t0 + JOLT);
		const strayed = loop.broadcast && T < loop.rewind && loop.exits[r].some((e) => e <= T);
		const tone: Tone = strayed ? 'red' : 'text';
		const sinking = loop.sinks[r].find((s) => s <= T && T < s + 2 * SINK_STEP);
		const climbing = loop.climbs[r].find((k) => k + CLIMB_STEP <= T && T < k + 3 * CLIMB_STEP);
		const [a, b] =
			sinking !== undefined
				? T < sinking + SINK_STEP ? ['=', '='] : ['_', '_']
				: climbing !== undefined
					? T < climbing + 2 * CLIMB_STEP ? ['_', '_'] : ['=', '=']
					: jolt ? [']', '['] : ['[', ']'];
		c.set(ox + x, oy + y, a, tone);
		c.set(ox + x + 1, oy + y, b, tone);
	});

	// Cracks of light along the ice, from the radio out.
	for (const k of loop.cracks) {
		const dir = Math.sign(k.to - k.from);
		for (let d = 0; d <= Math.abs(k.to - k.from); d++) {
			const age = T - (k.at + d * k.ms);
			if (age < 0 || age >= 240) continue;
			c.set(ox + k.from + d * dir, oy + ICE, '=', 'ice', age < 60 ? 3 : age < 150 ? 2 : 1);
			if (dir === 0) break;
		}
	}

	// You and the radio on the shore.
	c.set(ox + 1, oy + ANTENNA, 'o', 'text');
	c.set(ox, oy + SHORE, '/', 'text');
	c.set(ox + 1, oy + SHORE, '|', 'text');
	c.set(ox + RADIO - 1, oy + SHORE, '[', 'text');
	c.set(ox + RADIO + 1, oy + SHORE, ']', 'text');
	c.set(ox + RADIO, oy + ANTENNA, '|', 'text');
	const R = loop.rewind;
	const lever = !loop.broadcast ? ',' : T < 100 ? ',' : T < 200 ? '-' : T < R + 100 ? "'" : T < R + 200 ? '-' : ',';
	c.set(ox + RADIO + 1, oy + ANTENNA, lever, 'text');
	const tip = loop.tip.at(T);
	// A `+`, not the snow's `*`, so the unlit tip reads as part of the radio.
	if (tip > 0) c.set(ox + RADIO, oy + TIP, '+', 'violet', tip);
	else c.set(ox + RADIO, oy + TIP, '+', 'dim', 0);

	// Broadcast rings leave the antenna.
	for (const b of loop.casts)
		[0, 80].forEach((lag, n) => {
			const age = T - (b + CAST_CRACK + lag);
			if (age < 0 || age >= 180) return;
			const step: GlowStep = age < 100 ? 2 : 1;
			c.set(ox + RADIO - 1 - n, oy + TIP, '(', 'violet', step);
			c.set(ox + RADIO + 1 + n, oy + TIP, ')', 'violet', step);
		});

	// The tape, and the radio's display showing the last command on it.
	let last: Typed | undefined;
	for (const ty of loop.typed) {
		if (T < ty.at || T >= ty.gone) continue;
		c.set(ox + ty.col, oy + SHORE, ty.ch, 'cool');
		if (!last || ty.at > last.at) last = ty;
	}
	if (last) c.set(ox + RADIO, oy + SHORE, last.ch, 'cool');

	return c.frame();
}
