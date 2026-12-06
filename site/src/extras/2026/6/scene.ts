/**
 * 2026, day 6, Obscured Airfield: the comic panel. The new runway lighting lies on the tarmac in the
 * fog as one knot of lamps and cable: nine lamps, each a number tag, wired to their neighbours. The
 * ground crew's mitten pulls the knot apart the way the day's code reads it.
 *
 * Idle (part 1): the lamps with fewer than four wires light first, because they are the grid's rim:
 * the corners (two wires) and then the edges (three). The mitten drags the four corners out to their
 * slots, the edge lamps follow on their two wires, and the one dark lamp tied in on every side is drawn
 * in from the far side of the knot to the middle as its wires go taut. The light runs in along those
 * wires and the centre lamp flares. A gust blows in from the right and skids the lamps back into a
 * knot, each as the gust reaches it.
 * Hover (part 2): the square is right, but it may be turned or mirrored. Three marks are painted on
 * the tarmac beside the square, each pointing at its slot; the mitten turns the sheet a quarter (the
 * rim lamps march two places round, so nothing sweeps out over the marks) and flicks it over top to
 * bottom, until lamps 1, 2 and 3 sit where their marks point (the quarter turn gets two marks right and
 * misses only on the third). Then lamp 6 lights where it really belongs, the runway's edge lights come
 * on, and the mitten flicks the sheet back.
 *
 * The grid is made up for the panel; nothing comes from a puzzle input. Positions are `(x, y)` from
 * lamp 5, y down; a lamp sits 6 columns and 3 rows from its neighbours. Marks point at `(1,0)` (lamp
 * 1), `(-1,0)` (lamp 2) and `(1,-1)` (lamp 3). A quarter turn clockwise is `(x,y) -> (-y,x)`, the flip
 * `(x,y) -> (x,-y)`, the way back `(x,y) -> (-y,-x)`. Checked by hand, marks in order, stopping at a
 * miss:
 *
 * | try              | `<1`    | `2>`  | `<3`                      | ends                         |
 * | S0 `613/754/928` | holds 4 |       |                           | miss on the first mark       |
 * | S1 `976/251/843` | 1       | 2     | holds 6, 3 right under it | miss on the third, near miss |
 * | T  `843/251/976` | 1       | 2     | 3                         | holds; 6 lights bottom right |
 *
 * Core: 21 by 14 cells. Rows 2 to 10 hold the lamps and the mitten (rows 3, 6, 9 at rest, columns 4,
 * 10, 16; a flick lifts the gripped edge to row 2), row 11 the runway's edge, row 12 its edge lights,
 * rows 0, 1 and 13 fog. The marks stand two cells outside the square (columns 1 and 2, 18 and 19),
 * where no turn or flip reaches. Around the core the airfield goes on: the control tower looming on
 * the left, fog drifting, the runway and its lights, wet tarmac below.
 *
 * Tones, one job each: dark lamps `dim`, lit lamps `warm` (lamp 3's miss blinks `red`); wires `dim`
 * slack and `mid` taut, and lit by a lamp's halo next to it; the mitten `text`; the marks `violet`, a
 * wrong one `red`; the edge lights `ice`; the gust `mid`; the tower, runway and fog `line` and `dim`.
 *
 * The mitten's trips go round the knot through the empty cells, a cell clear of the wires and the tags
 * where the tarmac allows (a route found on the picture as it stands when the trip starts), at an even
 * 55 ms a cell between short ramps, never under 400 ms or over 900 ms. A loaded move (a corner dragged
 * by the mitten, an edge lamp or lamp 5 drawn in by its wires) is timed the same way by the cells it
 * crosses, never capped, so it is never quicker than an empty trip.
 *
 * | idle beat                                                          | ms            |
 * | the knot rests; the wind bows two wires a row and back             | 0 to 400      |
 * | the corners light (two wires), then the edges (three); 5 stays dark| 400 to 1200   |
 * | four corner pulls: the mitten's trip to the lamp (400 to 900), a   | 1200 to 5620  |
 * |   tug a cell back (100), a drag to its slot on an arc (400 to 440);|               |
 * |   an edge lamp glides in 100 after its second corner lands (400 to |               |
 * |   495)                                                             |               |
 * | the mitten's trip home (2 and 7 glide in as it goes)               | 5620 to 6520  |
 * | lamp 5, alone and dark, is drawn from the knot's far side (440)    | 6520 to 6960  |
 * | a spark runs in along each of 5's four wires                       | 6960 to 7560  |
 * | lamp 5 flares, holds (`STILL` 8010), settles to lit                | 7560 to 8460  |
 * | the lamps step down, 5 last                                        | 8460 to 8960  |
 * | a gust crosses right to left; each lamp skids left into the knot   | 8960 to 10060 |
 * |   as its row's streak reaches it                                   |               |
 * | rest                                                               | 10060 to 10360|
 * (the pull, trip and glide times come from the routes and the cells; the code lays the beats end to
 * end, `idle` below)
 *
 * | hover beat                                                         | ms            |
 * | the three marks are typed on, 120 apart                            | 0 to 400      |
 * | try S0: `<1` points at 4 and turns red                             | 400 to 1100   |
 * | the mitten's trip to lamp 6 (400), it tugs 6 back a cell (150) and | 1100 to 2550  |
 * |   marches the rim two places clockwise (900)                       |               |
 * | try S1: `<1`, `2>` bright; `<3` points at 6, red, lamp 3 blinks red| 2550 to 3850  |
 * | the mitten's trip to the top left corner (715), it lifts the top   | 3850 to 5615  |
 * |   edge (150) and flicks it: the rows close in a row at a time, sit |               |
 * |   edge on (about 150), and open the other way (900)                |               |
 * | try T: the marks step to bright 300 apart, then flare together     | 5615 to 6815  |
 * | lamp 6 lights at the bottom right, holds (`HOVER_STILL` 7415)      | 6815 to 8015  |
 * | the runway's edge lights come on outward, 80 apart                 | 8015 to 8715  |
 * | lights step down, the marks wipe                                   | 8715 to 9115  |
 * | the mitten reaches the top left corner (400) and flicks the sheet  | 9115 to 10565 |
 * |   corner over corner back to S0 (150, 900)                         |               |
 * | rest                                                               | 10565 to 10815|
 *
 * A flick turns the sheet over about an axis through lamp 5: each lamp's distance from the axis scales
 * by the cosine. The cosine is stepped evenly in time (the angle eases out toward edge on), so the rows
 * close in one row at a time; edge on, the far lamps lie on the axis lamps and the sheet is drawn as
 * its edge. Digits never mirror.
 */
import { Beats, Canvas, asciiLine, cellGlow, cruise, haloCells, lerp, place, quadInOut, scroll, within, wrap, type Tone } from '#lib/scene.js';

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
const wiresOf = (n: number) => WIRES.filter(([a, b]) => a === n || b === n).length;

/** A grid point's cell in the core. */
const cellOf = (p: V): V => ({ x: CX + p.x * SX, y: CY + p.y * SY });
const SLOT: Record<number, V> = Object.fromEntries(LAMPS.map((n) => [n, cellOf(S0[n])]));
const round = (p: V): V => ({ x: Math.round(p.x), y: Math.round(p.y) });
const keyOf = (p: V) => `${p.x},${p.y}`;

/**
 * Where each lamp lies in the knot, in core cells: left of its slot, where the gust skids it, with
 * the rows shuffled so the wires cross. Lamp 5 lies on the knot's far side, well away from the middle.
 */
const KNOT: Record<number, V> = {
	6: { x: 1, y: 3 },
	1: { x: 6, y: 2 },
	3: { x: 12, y: 7 },
	7: { x: 0, y: 7 },
	5: { x: 2, y: 5 },
	4: { x: 7, y: 6 },
	9: { x: 2, y: 9 },
	2: { x: 6, y: 8 },
	8: { x: 9, y: 4 }
};

/** Glow levels for `Canvas.light`, one per step. */
const FAINT = 0.2;
const LIT = 0.5;
const BRIGHT = 0.9;
const FLARE = 1.2;

/** The rows and columns the mitten may move through: inside the core, off the fog and the runway. */
const TOP = 2;
const BOTTOM = 10;

const STEPS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))).filter((d) => d.x || d.y);
/** What a cell next to a drawn one costs a trip: the mitten keeps a cell clear of the wires where it can. */
const CROWDED = 4;
/** And next to a number tag or a mark's number, more: the mitten beside a digit reads as text (`8V`). */
const TAGGED = 12;

/**
 * The mitten's way from one cell to another through the empty cells of the picture (`taken` holds
 * the drawn ones), one cell per step in any of eight directions, keeping clear of the wires where the
 * open tarmac allows: a hand that goes round the knot instead of across it. Returns the cells and the
 * way's cost (its steps, and `CROWDED` more for each cell beside a drawn one).
 */
function route(from: V, to: V, taken: Set<string>, tags: Set<string>): { path: V[]; cost: number } {
	const inside = (q: V) => q.x >= 0 && q.x < core.cols && q.y >= TOP && q.y <= BOTTOM;
	const cost = new Map<string, number>([[keyOf(from), 0]]);
	const back = new Map<string, string>();
	const open = [from];
	while (open.length) {
		open.sort((a, b) => cost.get(keyOf(a))! - cost.get(keyOf(b))!);
		const p = open.shift()!;
		if (p.x === to.x && p.y === to.y) break;
		for (const d of STEPS) {
			const q = { x: p.x + d.x, y: p.y + d.y };
			const k = keyOf(q);
			const end = q.x === to.x && q.y === to.y;
			if (!inside(q) || (taken.has(k) && !end)) continue;
			const near = (set: Set<string>) => !end && STEPS.some((e) => set.has(keyOf({ x: q.x + e.x, y: q.y + e.y })));
			const c = cost.get(keyOf(p))! + 1 + (near(taken) ? CROWDED : 0) + (near(tags) ? TAGGED : 0);
			if (c >= (cost.get(k) ?? Infinity)) continue;
			cost.set(k, c);
			back.set(k, keyOf(p));
			open.push(q);
		}
	}
	if (!cost.has(keyOf(to))) throw new Error(`the mitten finds no way from ${keyOf(from)} to ${keyOf(to)}`);
	const path: V[] = [];
	for (let k: string | undefined = keyOf(to); k; k = back.get(k)) {
		const [x, y] = k.split(',').map(Number);
		path.unshift({ x, y });
	}
	return { path, cost: cost.get(keyOf(to))! };
}

/** The cells of the number tags with the lamps at `pos`. */
const tagCells = (pos: Record<number, V>) => new Set(LAMPS.map((n) => keyOf(round(pos[n]))));

/** A move's pace: about 55 ms a cell, never under 400, so even a short one reads as travel. */
const CELL_MS = 55;
const MOVE_MIN = 400;
/**
 * A loaded move (a lamp dragged by the mitten or pulled by its wires) is timed by its cells as an
 * empty trip is, and never capped, so it is never quicker than an empty trip over as many cells.
 */
const loadedMs = (cells: number) => Math.max(MOVE_MIN, cells * CELL_MS);
/** A trip's length: as a loaded move's, but never over 900, so a long way round does not drag on. */
const tripMs = (path: V[]) => Math.min(900, loadedMs(path.length - 1));
/** A move speeds up and slows down over this long at each end, at an even speed between. */
const TRIP_RAMP = 120;

/**
 * A move's length in cells, a diagonal step counting one as on a trip: summed over fine steps along
 * it, each the larger of its column and row change, so an arc's lift counts where it outruns the
 * columns.
 */
function cellsAlong(at: (k: number) => V): number {
	let cells = 0;
	let prev = at(0);
	for (let i = 1; i <= 240; i++) {
		const p = at(i / 240);
		cells += Math.max(Math.abs(p.x - prev.x), Math.abs(p.y - prev.y));
		prev = p;
	}
	return Math.round(cells);
}

/** The mitten's cell `u` ms into a trip: an even pace between short ramps, so it never darts. */
const along = (path: V[], u: number): V => path[Math.round(cruise(u, tripMs(path), TRIP_RAMP) * (path.length - 1))];

/** The cells the lamps and their wires take with the lamps at `pos` (core cells). */
function drawnCells(pos: Record<number, V>): Set<string> {
	const out = new Set<string>();
	for (const [a, b] of WIRES) for (const c of asciiLine(round(pos[a]), round(pos[b]))) out.add(keyOf(c));
	for (const n of LAMPS) out.add(keyOf(round(pos[n])));
	return out;
}

/** A move on an arc that lifts `lift` rows at its middle. */
function arc(a: V, b: V, k: number, lift: number): V {
	return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - Math.sin(Math.PI * k) * lift };
}

// ---- Idle ----

type IdleBeat = { kind: 'rattle' | 'light' | 'pulls' | 'home' | 'centre' | 'spark' | 'flare' | 'down' | 'gust' | 'rest' };
const idle = new Beats<IdleBeat>();

const TUG = 100;
const GLIDE_LAG = 100;
/** The corners in the order the mitten pulls them, each from the knot's outside: the right ones first, then the left. */
const CORNERS = [8, 3, 6, 9];
const MITTEN_HOME: V = { x: 19, y: 2 };

interface Pull {
	lamp: number;
	/** The mitten's way to the lamp, and the cell beside the lamp it grips from. */
	path: V[];
	hand: V;
	trip: number;
	tug: number;
	drag: number;
	/** The drag's length, by the cells it steps through. */
	dragMs: number;
	land: number;
	/** How high the drag arcs, in rows: up to 1.5, never so high the mitten would reach the fog. */
	lift: number;
}

/**
 * The pulls, laid out from the knot: each trip is routed on the picture as it stands when the trip
 * starts (with any edge lamp still gliding drawn at every step of its glide), and the mitten grips
 * from the free side of the lamp that faces its slot.
 */
const PULLS: Pull[] = [];
const GLIDE_AT: Record<number, number> = {};
/** An edge lamp's glide, by the cells it steps through. */
const GLIDE_MS: Record<number, number> = Object.fromEntries([1, 7, 4, 2].map((e) => [e, loadedMs(cellsAlong((k) => arc(KNOT[e], SLOT[e], k, 0)))]));
let HOME_PATH: V[] = [];
const PULLS_MS = (() => {
	const placed = new Set<number>();
	const gliding: number[] = [];
	const layout = (k: number) => Object.fromEntries(LAMPS.map((n) => [n, placed.has(n) ? (gliding.includes(n) ? arc(KNOT[n], SLOT[n], k, 0) : SLOT[n]) : KNOT[n]]));
	const taken = () => {
		const out = new Set<string>();
		for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const c of drawnCells(layout(k))) out.add(c);
		return out;
	};
	const tags = () => {
		const out = new Set<string>();
		for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const c of tagCells(layout(k))) out.add(c);
		return out;
	};
	let at = 0;
	let mitten = MITTEN_HOME;
	for (const n of CORNERS) {
		const cells = taken();
		const to = { x: SLOT[n].x - KNOT[n].x, y: (SLOT[n].y - KNOT[n].y) * 2 };
		const hands = [-1, 0, 1]
			.flatMap((x) => [-1, 0, 1].map((y) => ({ x, y })))
			.filter((h) => h.x || h.y)
			.sort((a, b) => b.x * to.x + b.y * to.y - (a.x * to.x + a.y * to.y));
		// The free side with the cheapest way there, a side turned from the slot counting as a few more steps.
		let best: { path: V[]; hand: V; score: number } | null = null;
		hands.forEach((h, rank) => {
			const grip = { x: KNOT[n].x + h.x, y: KNOT[n].y + h.y };
			const rest = { x: SLOT[n].x + h.x, y: SLOT[n].y + h.y };
			// The mitten lets go outside the square, so it is never shut in by the wires that follow.
			const outside = rest.x < SLOT[6].x || rest.x > SLOT[8].x || rest.y < SLOT[6].y || rest.y > SLOT[8].y;
			if (cells.has(keyOf(grip)) || grip.y < TOP || grip.y > BOTTOM || grip.x < 0 || !outside || rest.y < TOP || rest.y > BOTTOM || rest.x < 0 || rest.x >= core.cols) return;
			try {
				const r = route(mitten, grip, cells, tags());
				const score = r.cost + 3 * rank;
				if (!best || score < best.score) best = { path: r.path, hand: h, score };
			} catch {
				return;
			}
		});
		if (!best) throw new Error(`the mitten cannot reach lamp ${n}`);
		const { path, hand } = best as { path: V[]; hand: V };
		const trip = at;
		const tug = trip + tripMs(path);
		const drag = tug + TUG;
		const tugBy = tugOf(KNOT[n], SLOT[n]);
		const back = { x: KNOT[n].x + tugBy.x, y: KNOT[n].y + tugBy.y };
		const lift = Math.max(0, Math.min(1.5, Math.min(back.y, SLOT[n].y) + Math.min(0, hand.y) - TOP - 0.49));
		const dragMs = loadedMs(cellsAlong((k) => arc(back, SLOT[n], k, lift)));
		const land = drag + dragMs;
		PULLS.push({ lamp: n, path, hand, trip, tug, drag, dragMs, land, lift });
		placed.add(n);
		gliding.length = 0;
		for (const e of [1, 7, 4, 2])
			if (!placed.has(e) && WIRES.filter(([a, b]) => a === e || b === e).every(([a, b]) => (a === e ? b : a) === 5 || placed.has(a === e ? b : a))) {
				GLIDE_AT[e] = land + GLIDE_LAG;
				placed.add(e);
				gliding.push(e);
			}
		mitten = { x: SLOT[n].x + hand.x, y: SLOT[n].y + hand.y };
		at = land;
	}
	HOME_PATH = route(mitten, MITTEN_HOME, taken(), tags()).path;
	return at;
})();

const RATTLE_AT = idle.push(400, { kind: 'rattle' });
const LIGHT_AT = idle.push(800, { kind: 'light' });
const PULLS_AT = idle.push(PULLS_MS, { kind: 'pulls' });
const HOME_AT = idle.push(Math.max(tripMs(HOME_PATH), ...Object.keys(GLIDE_MS).map((e) => GLIDE_AT[+e] + GLIDE_MS[+e] - PULLS_MS)), { kind: 'home' });
/** Lamp 5 drawn in by its wires: a glide, timed by its cells like the others. */
const CENTRE_MS = loadedMs(cellsAlong((k) => arc(KNOT[5], SLOT[5], k, 0)));
const CENTRE_AT = idle.push(CENTRE_MS, { kind: 'centre' });
const SPARK_AT = idle.push(600, { kind: 'spark' });
const FLARE_AT = idle.hold(900, { kind: 'flare' });
const DOWN_AT = idle.push(500, { kind: 'down' });
const GUST_AT = idle.push(1100, { kind: 'gust' });
idle.push(300, { kind: 'rest' });

export const PERIOD = idle.length;
/** At rest: the square laid out, its rim lit, lamp 5 flaring in the middle. */
export const STILL = idle.held;

/** The rim lamps light by how many wires they have, the corners (two) before the edges (three), left to right in each. */
const RIM = LAMPS.filter((n) => n !== 5).sort((a, b) => wiresOf(a) - wiresOf(b) || KNOT[a].x - KNOT[b].x);
const LIGHT_GAP = 80;
/** The pause between the corners and the edges, so the two groups read apart. */
const GROUP_GAP = 100;
const lightOn = (n: number) => LIGHT_AT + 40 + RIM.indexOf(n) * LIGHT_GAP + (wiresOf(n) > 2 ? GROUP_GAP : 0);
const DOWN_GAP = 45;
/** The lamps step down in the order the eye last saw them: the rim around, then 5. */
const DOWN_ORDER = [6, 1, 3, 4, 8, 2, 9, 7];

/** The gust's front, blowing right to left like the fog: from two columns past the core to well past its left edge. */
const GUST_MS = 1100;
const GUST_SPAN = 34;
const GUST_FROM = core.cols + 2;
const frontAt = (t: number) => GUST_FROM - (GUST_SPAN * (t - GUST_AT)) / GUST_MS;
/** The gust's streaks: a row and how far each trails the front (none on row 2, the mitten's home row). */
const STREAKS: [number, number][] = [
	[3, 6],
	[4, 3],
	[5, 8],
	[6, 0],
	[7, 5],
	[8, 2],
	[9, 7],
	[10, 4]
];
const LAG: Record<number, number> = Object.fromEntries(STREAKS);
/** A lamp skids when its row's streak reaches its column, the gust on screen as the cause. */
const skidAt = (n: number) => GUST_AT + ((GUST_FROM + LAG[SLOT[n].y] - SLOT[n].x) * GUST_MS) / GUST_SPAN;
const skidMs = (n: number) => 250 + 35 * Math.max(Math.abs(KNOT[n].x - SLOT[n].x), 2 * Math.abs(KNOT[n].y - SLOT[n].y));

/** One cell back from a drag, the way it came from. */
function tugOf(from: V, to: V): V {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	return { x: -Math.sign(dx), y: Math.abs(dy) * 2 >= Math.abs(dx) ? -Math.sign(dy) : 0 };
}

/** A lamp's cell (unrounded) at idle time `t`. */
function idlePos(n: number, t: number): V {
	if (t >= skidAt(n)) return arc(SLOT[n], KNOT[n], quadInOut(within(t, skidAt(n), skidMs(n))), 0);
	const pull = PULLS.find((p) => p.lamp === n);
	if (pull) {
		const tug = tugOf(KNOT[n], SLOT[n]);
		const back = { x: KNOT[n].x + tug.x, y: KNOT[n].y + tug.y };
		const u = t - PULLS_AT;
		if (u < pull.tug) return KNOT[n];
		if (u < pull.drag) return arc(KNOT[n], back, quadInOut(within(u, pull.tug, TUG)), 0);
		return arc(back, SLOT[n], cruise(u - pull.drag, pull.dragMs, TRIP_RAMP), pull.lift);
	}
	if (n === 5) return arc(KNOT[5], SLOT[5], cruise(t - CENTRE_AT, CENTRE_MS, TRIP_RAMP), 0);
	return arc(KNOT[n], SLOT[n], cruise(t - PULLS_AT - GLIDE_AT[n], GLIDE_MS[n], TRIP_RAMP), 0);
}

/** A lamp's glow level at idle time `t`, 0 when dark. */
function idleLight(n: number, t: number): number {
	if (n === 5) {
		const u = t - FLARE_AT;
		const steps: [number, number][] = [
			[0, FAINT],
			[60, LIT],
			[140, BRIGHT],
			[220, FLARE],
			[700, BRIGHT],
			[850, LIT],
			[DOWN_AT + 360 - FLARE_AT, FAINT],
			[DOWN_AT + 480 - FLARE_AT, 0]
		];
		let level = 0;
		for (const [at, l] of steps) if (u >= at) level = l;
		return level;
	}
	const on = lightOn(n);
	const off = DOWN_AT + DOWN_ORDER.indexOf(n) * DOWN_GAP;
	if (t < on) return 0;
	if (t < on + 120) return FAINT;
	if (t < off) return LIT;
	if (t < off + 120) return FAINT;
	return 0;
}

/** Where the mitten is at idle time `t`, and whether it grips. */
function idleMitten(t: number): { at: V; grip: boolean } {
	const u = t - PULLS_AT;
	let rest = MITTEN_HOME;
	for (const p of PULLS) {
		if (u < p.trip) return { at: rest, grip: false };
		if (u < p.tug) return { at: along(p.path, u - p.trip), grip: false };
		if (u < p.land) {
			const l = round(idlePos(p.lamp, t));
			return { at: { x: l.x + p.hand.x, y: l.y + p.hand.y }, grip: true };
		}
		rest = { x: SLOT[p.lamp].x + p.hand.x, y: SLOT[p.lamp].y + p.hand.y };
	}
	if (t < HOME_AT) return { at: rest, grip: false };
	return { at: along(HOME_PATH, t - HOME_AT), grip: false };
}

// ---- Hover ----

type HoverBeat = { kind: 'marks' | 'try' | 'move' | 'reveal' | 'lights' | 'back' | 'rest' };
const hover = new Beats<HoverBeat>();

/** The tug before a move, and the move itself. */
const H_TUG = 150;
const SWING = 900;
/** A flick: the rows close in, sit edge on this long, and open the other way. */
const EDGE_HOLD = 30;
const HALF = (SWING - EDGE_HOLD) / 2;
/** The cosine under which the far lamps lie on the axis and the sheet is drawn as its edge. */
const EDGE_ON = 1 / 6;

/** A flip's axis, and how far its tug lifts the gripped edge from the axis (a share: about a cell more). */
type Move = { kind: 'turn' } | { kind: 'flip'; normal: V; lift: number };
const DIAGONAL = { x: Math.SQRT1_2, y: Math.SQRT1_2 };

/** The rim of the square clockwise from the top left, in grid units: the path a quarter turn marches. */
const RIM_PATH: V[] = [
	{ x: -1, y: -1 },
	{ x: 0, y: -1 },
	{ x: 1, y: -1 },
	{ x: 1, y: 0 },
	{ x: 1, y: 1 },
	{ x: 0, y: 1 },
	{ x: -1, y: 1 },
	{ x: -1, y: 0 }
];
const rimAt = (s: number): V => {
	const i = Math.floor(s);
	const a = RIM_PATH[wrap(i, 8)];
	const b = RIM_PATH[wrap(i + 1, 8)];
	return { x: lerp(a.x, b.x, s - i), y: lerp(a.y, b.y, s - i) };
};
const rimIndex = (p: V) => RIM_PATH.findIndex((q) => q.x === p.x && q.y === p.y);

/**
 * A point turned over: its distance along `normal` scaled by `c`, and by `lift` more on the gripped
 * side (`side`, the sign of the gripped lamp's distance).
 */
function flipPoint(p: V, normal: V, c: number, lift: number, side: number): V {
	const d = p.x * normal.x + p.y * normal.y;
	const k = d * side > 0 ? c * (1 + lift) : c;
	return { x: p.x + d * (k - 1) * normal.x, y: p.y + d * (k - 1) * normal.y };
}
const distance = (p: V, normal: V) => p.x * normal.x + p.y * normal.y;

/** The sheet after a move, on the grid. */
function after(sheet: Record<number, V>, move: Move): Record<number, V> {
	return Object.fromEntries(
		LAMPS.map((n) => {
			const p = move.kind === 'turn' ? { x: -sheet[n].y, y: sheet[n].x } : flipPoint(sheet[n], move.normal, -1, 0, 1);
			return [n, round(p)];
		})
	);
}

/** The moves: the lamp the mitten grips, the side it holds from, and the sheet's change. */
const MOVE_LIST: { grip: number; hand: V; move: Move }[] = [
	{ grip: 6, hand: { x: 0, y: -1 }, move: { kind: 'turn' } },
	{ grip: 9, hand: { x: -1, y: 0 }, move: { kind: 'flip', normal: { x: 0, y: 1 }, lift: 0.34 } },
	{ grip: 8, hand: { x: -1, y: 0 }, move: { kind: 'flip', normal: DIAGONAL, lift: 0.2 } }
];
const SHEETS = [S0];
for (const m of MOVE_LIST) SHEETS.push(after(SHEETS.at(-1)!, m.move));

/** The cell a flick's tug lifts lamp `n` to: its edge a row further from the axis. */
function tugCell(i: number, n: number): V {
	const { grip, move } = MOVE_LIST[i];
	if (move.kind === 'turn') return n === grip ? { x: SLOT[grip].x - 1, y: SLOT[grip].y } : cellOf(SHEETS[i][n]);
	const side = Math.sign(distance(SHEETS[i][grip], move.normal));
	return cellOf(flipPoint(SHEETS[i][n], move.normal, 1, move.lift, side));
}

/**
 * Where each move leaves the mitten: let go at the end of a turn, and at the top of a flick's tug,
 * where it springs back a cell as it flicks, so it never stands beside a tag in its row.
 */
function releaseOf(i: number): V {
	const { grip, hand, move } = MOVE_LIST[i];
	const at = move.kind === 'turn' ? cellOf(SHEETS[i + 1][grip]) : round(tugCell(i, grip));
	const k = move.kind === 'turn' ? 1 : 2;
	return { x: at.x + k * hand.x, y: at.y + k * hand.y };
}

/** The mitten's place at the hover loop's start: where the last flick lets it go. */
const H_HOME = releaseOf(MOVE_LIST.length - 1);

/** The painted marks: the lamp each wants, its slot, and the side it stands on (a pointer, then the number). */
const MARKS = [
	{ lamp: 1, slot: { x: 1, y: 0 }, side: 1 },
	{ lamp: 2, slot: { x: -1, y: 0 }, side: -1 },
	{ lamp: 3, slot: { x: 1, y: -1 }, side: 1 }
];
const markCells = (k: number) => {
	const m = MARKS[k];
	const c = cellOf(m.slot);
	return [
		{ x: c.x + 2 * m.side, y: c.y, ch: m.side > 0 ? '<' : '>', i: 0 },
		{ x: c.x + 3 * m.side, y: c.y, ch: String(m.lamp), i: 1 }
	];
};

/** Each move's trip, routed on the sheet as it lies when the trip starts, around the painted marks. */
const TRIPS: V[][] = MOVE_LIST.map(({ grip, hand }, i) => {
	const pos = Object.fromEntries(LAMPS.map((n) => [n, cellOf(SHEETS[i][n])]));
	const taken = drawnCells(pos);
	const tags = tagCells(pos);
	MARKS.forEach((_, k) => markCells(k).forEach((c) => (taken.add(keyOf(c)), tags.add(keyOf(c)))));
	const from = i === 0 ? H_HOME : releaseOf(i - 1);
	const g = cellOf(SHEETS[i][grip]);
	return route(from, { x: g.x + hand.x, y: g.y + hand.y }, taken, tags).path;
});
const moveMs = (i: number) => tripMs(TRIPS[i]) + H_TUG + SWING;

const MARKS_AT = hover.push(400, { kind: 'marks' });
const TRY0_AT = hover.push(700, { kind: 'try' });
const TURN_AT = hover.push(moveMs(0), { kind: 'move' });
const TRY1_AT = hover.push(1300, { kind: 'try' });
const FLIP_AT = hover.push(moveMs(1), { kind: 'move' });
const TRY2_AT = hover.push(1200, { kind: 'try' });
const REVEAL_AT = hover.hold(1200, { kind: 'reveal' });
const LIGHTS_AT = hover.push(700, { kind: 'lights' });
const BACK_AT = hover.push(400, { kind: 'back' });
const UNFLIP_AT = hover.push(moveMs(2), { kind: 'move' });
hover.push(250, { kind: 'rest' });
const MOVE_AT = [TURN_AT, FLIP_AT, UNFLIP_AT];

export const HOVER = hover.length;
/** Under reduced motion, hovered: the sheet the right way round, all three marks bright, lamp 6 lit. */
export const HOVER_STILL = hover.held;

/** A flick's cosine (stepped evenly, so each row takes as long as the next) and its lift, `u` ms into the swing. */
function flickPose(u: number, lift: number): { c: number; lift: number } {
	if (u < HALF) {
		const k = u / HALF;
		return { c: 1 - k, lift: lift * (1 - k) };
	}
	if (u < HALF + EDGE_HOLD) return { c: 0, lift: 0 };
	return { c: -Math.min(1, (u - HALF - EDGE_HOLD) / HALF), lift: 0 };
}

interface SheetPose {
	/** Each lamp's cell in the core, unrounded. */
	at: Record<number, V>;
	/** Edge on: the sheet's edge to draw, and the lamps on it. */
	edge: { from: V; to: V; glyph?: string; on: Set<number> } | null;
	mitten: { at: V; grip: boolean };
}

function hoverSheet(h: number): SheetPose {
	let mitten = { at: H_HOME, grip: false };
	const cells = (sheet: Record<number, V>) => Object.fromEntries(LAMPS.map((n) => [n, cellOf(sheet[n])]));
	for (let i = 0; i < MOVE_LIST.length; i++) {
		const { grip, hand, move } = MOVE_LIST[i];
		const sheet = SHEETS[i];
		const at = MOVE_AT[i];
		const trip = TRIPS[i];
		const tripEnd = at + tripMs(trip);
		if (h < at) return { at: cells(sheet), edge: null, mitten };
		if (h < tripEnd) return { at: cells(sheet), edge: null, mitten: { at: along(trip, h - at), grip: false } };
		if (h < tripEnd + H_TUG + SWING) {
			const u = h - tripEnd;
			const handOf = (p: V) => ({ x: Math.round(p.x) + hand.x, y: Math.round(p.y) + hand.y });
			if (move.kind === 'turn') {
				// The tug pulls the gripped lamp a cell back; the march carries it on and lets the tug go.
				const tug = u < H_TUG ? quadInOut(u / H_TUG) : 1 - quadInOut(within(u, H_TUG, 200));
				const k = quadInOut(within(u, H_TUG, SWING));
				const pos = Object.fromEntries(
					LAMPS.map((n) => {
						if (n === 5) return [n, cellOf(sheet[5])];
						const p = cellOf(rimAt(rimIndex(sheet[n]) + 2 * k));
						return [n, n === grip ? { x: p.x - tug, y: p.y } : p];
					})
				);
				return { at: pos, edge: null, mitten: { at: handOf(pos[grip]), grip: true } };
			}
			// A flick: the tug lifts the gripped edge, the mitten lets go at its top, and the sheet turns over.
			const pose = u < H_TUG ? { c: 1, lift: move.lift * quadInOut(u / H_TUG) } : flickPose(u - H_TUG, move.lift);
			const side = Math.sign(distance(sheet[grip], move.normal));
			const pos = Object.fromEntries(LAMPS.map((n) => [n, cellOf(flipPoint(sheet[n], move.normal, pose.c, pose.lift, side))]));
			let edge: SheetPose['edge'] = null;
			if (Math.abs(pose.c) < EDGE_ON) {
				const on = new Set(LAMPS.filter((n) => Math.abs(distance(sheet[n], move.normal)) < 1e-6));
				const ends = [...on].map((n) => cellOf(sheet[n])).sort((a, b) => a.x - b.x);
				edge = { from: ends[0], to: ends.at(-1)!, glyph: move.normal.x === 0 ? '=' : undefined, on };
			}
			return { at: pos, edge, mitten: u < H_TUG ? { at: handOf(pos[grip]), grip: true } : { at: releaseOf(i), grip: false } };
		}
		mitten = { at: releaseOf(i), grip: false };
	}
	return { at: cells(SHEETS.at(-1)!), edge: null, mitten };
}

const TYPE_GAP = 40;
const MARK_GAP = 120;
/** The marks' glyphs wipe in the reverse of typing. */
const WIPE_AT = BACK_AT + 60;

type Look = { tone: Tone; glow?: 0 | 1 | 2 | 3 | 4; wrong: boolean };

/** How mark `k` looks at hover time `h`: lit violet, bright when it holds, flaring, or red with an `x`. */
function markLook(k: number, h: number): Look {
	const violet = (glow?: 2 | 3 | 4): Look => ({ tone: 'violet', glow, wrong: false });
	const red: Look = { tone: 'red', wrong: true };
	const flare = TRY2_AT + 900;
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

/** Lamp 3's red blink while the third mark misses, as glow levels over ms into the blink. */
function blinkLevel(u: number): number {
	if (u < 0) return 0;
	if (u < 60) return FAINT;
	if (u < 400) return LIT;
	if (u < 460) return FAINT;
	return 0;
}

/** Lamp 6's light at its true place: up to bright, held, then out as the lights go. */
function revealLevel(h: number): number {
	const u = h - REVEAL_AT;
	if (u < 0) return 0;
	if (h >= BACK_AT + 120) return 0;
	if (h >= BACK_AT) return FAINT;
	if (u < 60) return FAINT;
	if (u < 140) return LIT;
	return BRIGHT;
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
 * `dim` while slack and `mid` once taut; edge on, the sheet's edge instead.
 */
function wireCells(t: number, hoverAt: number | null): { x: number; y: number; ch: string; tone: Tone }[] {
	const out: { x: number; y: number; ch: string; tone: Tone }[] = [];
	const line = (p: V, q: V, tone: Tone, glyph?: string) => {
		for (const c of asciiLine(p, q)) out.push({ x: c.x, y: c.y, ch: glyph ?? c.ch, tone });
	};
	if (hoverAt !== null) {
		const pose = hoverSheet(hoverAt);
		if (pose.edge) line(pose.edge.from, pose.edge.to, 'mid', pose.edge.glyph);
		else for (const [a, b] of WIRES) line(round(pose.at[a]), round(pose.at[b]), 'mid');
		return out;
	}
	const pos = Object.fromEntries(LAMPS.map((n) => [n, idlePos(n, t)]));
	const still = (n: number) => Math.abs(pos[n].x - SLOT[n].x) < 1e-6 && Math.abs(pos[n].y - SLOT[n].y) < 1e-6;
	/** Wires the wind bows at the loop's start: the row their middle is pushed to. */
	const bow = new Map<string, number>();
	if (t >= RATTLE_AT + 80 && t < RATTLE_AT + 260) bow.set('1-6', 1);
	if (t >= RATTLE_AT + 200 && t < RATTLE_AT + 380) bow.set('7-9', -1);
	for (const [a, b] of WIRES) {
		const pa = round(pos[a]);
		const pb = round(pos[b]);
		const tone: Tone = still(a) && still(b) ? 'mid' : 'dim';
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
const WIRE_GLYPHS = new Set(['-', '|', '/', '\\', '=']);

export function frame(t: number, grid: { cols: number; rows: number }, hoverAt: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const set = (x: number, y: number, ch: string, tone: Tone, glow?: 0 | 1 | 2 | 3 | 4) => canvas.set(ox + x, oy + y, ch, tone, glow);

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
			lamps[n] = pose.at[n];
			lights[n] = { level: 0, tone: 'warm' };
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
	if (hoverAt === null && t >= SPARK_AT && t < SPARK_AT + 600) {
		for (const e of [1, 7, 4, 2]) {
			const path = asciiLine(SLOT[e], SLOT[5]).slice(1, -1);
			const i = Math.min(path.length - 1, Math.floor(((t - SPARK_AT) / 600) * path.length));
			set(path[i].x, path[i].y, '*', 'warm');
		}
	}

	// The painted marks, beside the square, typed on and wiped off glyph by glyph.
	if (hoverAt !== null) {
		const glyphs = MARKS.flatMap((_, k) => markCells(k).map((c) => ({ ...c, k })));
		glyphs.forEach((g, order) => {
			const typed = MARKS_AT + 40 + g.k * MARK_GAP + g.i * TYPE_GAP;
			const wiped = WIPE_AT + (glyphs.length - 1 - order) * TYPE_GAP;
			if (hoverAt < typed || hoverAt >= wiped) return;
			const look = markLook(g.k, hoverAt);
			set(g.x, g.y, g.i === 1 && look.wrong ? 'x' : g.ch, look.tone, look.glow);
		});
	}

	// The lamps: dark tags in `dim`, lit ones glowing. Edge on, only the ones on the axis show (the
	// rest lie on them); a lamp never stands beside another in its row, where two tags would read as
	// one number. A lit lamp's halo lights the wires next to it in its own tone.
	const shown: V[] = [];
	const order = [...LAMPS].sort((a, b) => Number(edge?.on.has(b) ?? 0) - Number(edge?.on.has(a) ?? 0));
	for (const n of order) {
		if (edge && !edge.on.has(n)) continue;
		const p = round(lamps[n]);
		if (shown.some((q) => q.y === p.y && Math.abs(q.x - p.x) <= 1)) continue;
		shown.push(p);
		const { level, tone } = lights[n];
		if (level > 0) {
			canvas.light(ox + p.x, oy + p.y, String(n), level, tone);
			cellGlow(level, tone).rings.forEach((ring, r) => {
				for (const [dx, dy] of haloCells(r + 1)) {
					const x = ox + p.x + dx;
					const y = oy + p.y + dy;
					const ch = canvas.lines[y]?.[x];
					if (ch && WIRE_GLYPHS.has(ch) && canvas.tones[y][x] === 'mid') canvas.set(x, y, ch, ring.tone, ring.step);
				}
			});
		} else set(p.x, p.y, String(n), 'dim');
	}

	// The ground crew's mitten: `V` on its way, `w` gripping a lamp.
	const m = round(mitten.at);
	set(m.x, m.y, mitten.grip ? 'w' : 'V', 'text');

	return canvas.frame();
}
