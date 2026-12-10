import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 10's run read back from its steps: the regions the parse cut out of the input, and the lake as
 * it stands at any step (searches, beams, heat, ghost states, robots, the ledger's numbers). The
 * renderers draw from this, so seeking to any step shows the same lake.
 */

/** A tile, as the trace writes it: `[x, y]` in its region. */
export type XY = [number, number];

/** One region of the input: its size and, on an example, its rows. */
export interface Region {
	id: number;
	w: number;
	h: number;
	/** The map's rows; null on the developer's input, whose maze is the input. */
	rows: string[] | null;
}

/** Where each region stands on the one board the lake draws, and the board's size, in tiles. */
export interface Packing {
	w: number;
	h: number;
	at: { x: number; y: number }[];
}

const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
const isXY = (v: unknown): v is XY => Array.isArray(v) && v.length === 2 && typeof v[0] === 'number';
const xys = (v: unknown): XY[] => (Array.isArray(v) ? v.filter(isXY) : []);
export const same = (a: XY, b: XY) => a[0] === b[0] && a[1] === b[1];
export const tileKey = (region: number, p: XY) => `${region}:${p[0]},${p[1]}`;

/** The regions as the first parse read them (both parts parse the same input). */
/**
 * Kept per run, so every step hands the same regions back: a renderer's layout and its hundreds of
 * characters derived from them then stay put, instead of being rebuilt (and every character redrawn)
 * on each step, which stalled the page long enough for the camera to move in leaps.
 */
const regionsKept = new WeakMap<readonly StageStep[], Region[]>();

export function regionsOf(steps: readonly StageStep[]): Region[] {
	let out = regionsKept.get(steps);
	if (!out) regionsKept.set(steps, (out = readRegions(steps)));
	return out;
}

function readRegions(steps: readonly StageStep[]): Region[] {
	const out: Region[] = [];
	for (const s of steps) {
		if (s.line !== 23) continue;
		if (s.part !== steps[0]?.part) break;
		const id = num(s.data.region) ?? 0;
		let r = out[id];
		if (!r) {
			const size = String(s.data.block ?? '1×1').split('×').map(Number);
			r = out[id] = { id, w: num(s.data.w) ?? size[0] ?? 1, h: num(s.data.h) ?? size[1] ?? 1, rows: typeof s.data.row === 'string' ? [] : null };
		}
		if (r.rows && typeof s.data.row === 'string') r.rows.push(s.data.row);
	}
	return out;
}

/** The gap between regions on the board, in tiles. */
export const GAP = 2;

/**
 * The regions packed into rows on one board, choosing how many go in a row so the tiles come out as
 * large as the box allows: side by side on a wide stage, stacked on a phone.
 */
export function pack(regions: readonly Region[], boxW: number, boxH: number): Packing {
	let best: Packing & { cell: number } = { w: 1, h: 1, at: [], cell: -1 };
	for (let perRow = 1; perRow <= Math.max(1, regions.length); perRow++) {
		const at: { x: number; y: number }[] = [];
		let y = 0;
		let w = 0;
		for (let i = 0; i < regions.length; i += perRow) {
			const row = regions.slice(i, i + perRow);
			let x = 0;
			for (const r of row) {
				at[r.id] = { x, y };
				x += r.w + GAP;
			}
			w = Math.max(w, x - GAP);
			y += Math.max(...row.map((r) => r.h)) + GAP;
		}
		const h = Math.max(1, y - GAP);
		const cell = Math.min(boxW / Math.max(1, w), boxH / h);
		if (cell > best.cell + 1e-6) best = { w: Math.max(1, w), h, at, cell };
	}
	return { w: best.w, h: best.h, at: best.at };
}

/** A search from one robot in part 1, as far as its rings have come. */
export interface Search {
	region: number;
	robot: XY | null;
	/** The rings lit so far, ring `d` at index `d`. */
	rings: XY[][];
	queued: XY[];
	stoppedAt: XY | null;
	/** Tiles the whole search reached (the developer's input has only this). */
	tiles: number;
}

/** A robot's chip in the ledger: its search's length, or on the developer's input the tiles it searched. */
export interface Chip {
	robot: XY | null;
	stopDistance: number | null | undefined;
	tiles: number | null;
}

/** What part 2's search shows of a popped state, or of the broadcast playing back. */
export interface Popped {
	cost: number | null;
	estimate: number | null;
	level: number | null;
	popped: number;
	home: number;
	n: number;
	/** The developer's input: `estimate` as a share of the start's, in percent. */
	share: number | null;
}

/** One move of the radio's first broadcast tried in full: where each robot is headed. */
export interface Trial {
	direction: string;
	start: XY[];
	/** Where `newRobots` has put each robot so far, by its start tile's index. */
	placed: (XY | null)[];
	blocked: boolean[];
	robot: number;
	nextSpot: XY | null;
	changed: boolean;
	/** Line 70 has made `newRobots`: an empty outline stands at each robot until the loop fills it. */
	outlined: boolean;
	/** 87 left a new state, 86 fizzled, null while it runs. */
	ended: 86 | 87 | null;
}

/** The lake as it stands after one step. */
export interface World {
	part: number;
	/** Rows stamped by this part's parse, by region (`regions[r].h` when done). */
	stamped: number[];
	active: number;
	search: Search | null;
	/** Tiles earlier searches reached, by region, drawn as a faint ghost. */
	trails: Set<string>;
	beams: { region: number; path: XY[] }[];
	chips: Chip[][];
	sums: (number | null | undefined)[];
	/** Robots counted by region (the developer's input). */
	robots: XY[][];
	counts: number[];
	/** Part 2: each tile's distance home, as merged so far. */
	heat: Map<string, number>;
	/** Part 2: the flood from one hatch, its rings and how many of its tiles have merged. */
	flood: { region: number; shelter: XY | null; rings: XY[][]; tiles: number } | null;
	floodDone: number[];
	/** Part 2: hatches flooded so far, and the tiles their searches reached together, by region. */
	floods: number[];
	reached: number[];
	/** Part 2: the tiles the finished map holds (`stepsToShelter.size`), by region. */
	mapped: (number | null)[];
	/** Hatches lit, by key. */
	lit: Set<string>;
	start: XY[][];
	/** The robots as the replay shows them in each region: the newest popped state, or the broadcast so far. */
	shown: XY[][];
	/** The newest chunks of popped states, newest last, each a list of states. */
	ghosts: { region: number; states: XY[][]; popped: number }[];
	popped: (Popped | null)[];
	trial: Trial | null;
	/** Ghost states the first broadcast left, region 0. */
	tried: XY[][];
	moves: number[];
	stopDistance: (number | null | undefined)[];
	/** Regions whose broadcast has brought every robot home. */
	home: Set<number>;
	result: number | null | undefined;
}

/** How many chunks of popped states stay on screen as ghosts. */
export const GHOSTS = 3;

function empty(part: number, regions: readonly Region[]): World {
	const n = regions.length;
	const robots = regions.map((r) => {
		const out: XY[] = [];
		r.rows?.forEach((row, y) => [...row].forEach((ch, x) => ch === '@' && out.push([x, y])));
		return out;
	});
	return {
		part,
		stamped: regions.map(() => 0),
		active: 0,
		search: null,
		trails: new Set(),
		beams: [],
		chips: regions.map(() => []),
		sums: regions.map(() => undefined),
		robots,
		counts: robots.map((r) => r.length),
		heat: new Map(),
		flood: null,
		floodDone: regions.map(() => 0),
		floods: regions.map(() => 0),
		reached: regions.map(() => 0),
		mapped: regions.map(() => null),
		lit: new Set(),
		start: regions.map(() => []),
		shown: robots.map((r) => r.slice()),
		ghosts: [],
		popped: Array.from({ length: n }, () => null),
		trial: null,
		tried: [],
		moves: regions.map(() => 0),
		stopDistance: regions.map(() => undefined),
		home: new Set(),
		result: undefined
	};
}

/** How far apart the kept worlds stand, in steps: a world is folded from the nearest one before it. */
const KEY = 24;

/** Per run: where each step's part starts, and the worlds kept after every `KEY`th step. */
const kept = new WeakMap<readonly StageStep[], { starts: number[]; frames: Map<number, World> }>();

function keptFor(steps: readonly StageStep[]) {
	let c = kept.get(steps);
	if (!c) {
		const starts: number[] = [];
		steps.forEach((s, i) => starts.push(i > 0 && steps[i - 1].part === s.part ? starts[i - 1] : i));
		c = { starts, frames: new Map() };
		kept.set(steps, c);
	}
	return c;
}

/** The kept world after step `j` (`j % KEY === KEY - 1`), folded once from the kept world before it. */
function keyframe(steps: readonly StageStep[], regions: readonly Region[], j: number): World {
	const c = keptFor(steps);
	const have = c.frames.get(j);
	if (have) return have;
	const start = c.starts[j];
	const prev = j - KEY;
	const w = prev >= start ? structuredClone(keyframe(steps, regions, prev)) : empty(steps[j].part, regions);
	for (let i = Math.max(start, prev + 1); i <= j; i++) apply(w, steps[i]);
	c.frames.set(j, w);
	return w;
}

/**
 * The lake after step `upto` (or before the first step, at -1): a fold over the steps of that step's
 * part, from the nearest kept world, so a step costs the same at the end of a long run as at its start.
 */
export function worldAt(steps: readonly StageStep[], regions: readonly Region[], upto: number): World {
	const end = Math.min(upto, steps.length - 1);
	if (end < 0) return empty(steps[0]?.part ?? 1, regions);
	const start = keptFor(steps).starts[end];
	const j = end - ((end + 1) % KEY);
	const w = j >= start ? structuredClone(keyframe(steps, regions, j)) : empty(steps[end].part, regions);
	for (let i = j >= start ? j + 1 : start; i <= end; i++) apply(w, steps[i]);
	return w;
}

function apply(w: World, s: StageStep) {
	const d = s.data;
	const region = num(d.region) ?? w.active;
	if (s.line !== 57 || 'popped' in d) w.active = region;
	switch (s.line) {
		case 23:
			w.stamped[region] = num(d.y) !== null ? num(d.y)! + 1 : (num(d.h) ?? 0);
			break;
		case 25:
			if (typeof d.robots === 'number') w.counts[region] = d.robots;
			else w.robots[region] = xys(d.robots);
			if (w.part === 1) w.chips[region] = Array.from({ length: w.counts[region] ?? w.robots[region].length }, (_, i) => ({ robot: w.robots[region][i] ?? null, stopDistance: undefined, tiles: null }));
			break;
		case 30: {
			const robot = isXY(d.robot) ? d.robot : null;
			const fresh = !w.search || w.search.region !== region || (robot && w.search.robot && !same(robot, w.search.robot)) || (!robot && num(d.distance) === null);
			if (fresh) {
				if (w.search) for (const ring of w.search.rings) for (const p of ring) w.trails.add(tileKey(w.search.region, p));
				w.search = { region, robot, rings: [], queued: [], stoppedAt: null, tiles: num(d.tiles) ?? 0 };
			}
			const dist = num(d.distance);
			if (dist !== null) w.search!.rings[dist] = xys(d.ring);
			if (isXY(d.stoppedAt)) w.search!.stoppedAt = d.stoppedAt;
			w.search!.queued = xys(d.queued);
			w.search!.tiles = num(d.tiles) ?? 0;
			break;
		}
		case 31: {
			const chips = w.chips[region] ?? [];
			const robot = isXY(d.robot) ? d.robot : null;
			const i = robot ? chips.findIndex((c) => c.robot && same(c.robot, robot)) : chips.findIndex((c) => c.stopDistance === undefined);
			const chip = chips[i >= 0 ? i : chips.findIndex((c) => c.stopDistance === undefined)];
			if (chip) {
				chip.stopDistance = num(d.stopDistance);
				chip.tiles = w.search?.tiles ?? null;
			}
			const path = xys(d.path);
			if (path.length) w.beams.push({ region, path });
			break;
		}
		case 34:
			if (w.search) for (const ring of w.search.rings) for (const p of ring) w.trails.add(tileKey(w.search.region, p));
			w.search = null;
			w.sums[region] = num(d.sumOf);
			break;
		case 36:
		case 91:
			w.result = num(d.result);
			break;
		case 41:
			if (isXY(d.shelter)) w.lit.add(tileKey(region, d.shelter));
			w.flood = { region, shelter: isXY(d.shelter) ? d.shelter : null, rings: [], tiles: 0 };
			w.floods[region] = (w.floods[region] ?? 0) + 1;
			break;
		case 42:
			if (w.flood) {
				w.flood.rings = Array.isArray(d.rings) ? d.rings.map(xys) : [];
				w.flood.tiles = num(d.tiles) ?? 0;
			}
			w.reached[region] = (w.reached[region] ?? 0) + (num(d.tiles) ?? 0);
			break;
		case 43:
			if (isXY(d.point)) {
				const k = tileKey(region, d.point);
				const kept = num(d['steps[point]']);
				if (kept !== null) w.heat.set(k, kept);
			}
			// Tiles merged on an example; hatches merged whole on the developer's input.
			w.floodDone[region] = (w.floodDone[region] ?? 0) + 1;
			break;
		case 50:
			w.flood = null;
			w.mapped[region] = num(d['stepsToShelter.size']);
			break;
		case 53:
			if (Array.isArray(d['Robots(robots.toSet())'])) w.start[region] = xys(d['Robots(robots.toSet())']);
			w.shown[region] = w.start[region].length ? align(w.robots[region] ?? [], w.start[region]) : w.shown[region];
			w.popped[region] = { cost: 0, estimate: null, level: null, popped: 0, home: 0, n: w.counts[region] ?? w.start[region].length, share: null };
			break;
		case 57:
			if ('popped' in d) {
				w.tried = [];
				const states = Array.isArray(d.states) ? d.states.map(xys) : [];
				// A popped state is a guess the search weighs, not a move: it shows as ghosts, and the robots
				// stay where they stand until the winning broadcast plays back.
				if (states.length) {
					w.ghosts.push({ region, states, popped: num(d.popped) ?? 0 });
					if (w.ghosts.length > GHOSTS) w.ghosts.shift();
				}
				w.trial = null;
				w.popped[region] = { cost: num(d.cost), estimate: num(d['fewestStillNeeded(state)']), level: num(d.level), popped: num(d.popped) ?? 0, home: num(d.home) ?? 0, n: num(d.n) ?? 0, share: num(d.estimate) };
			} else {
				const start = xys(d['state.robots']);
				w.trial = { direction: String(d.direction ?? ''), start, placed: start.map(() => null), blocked: start.map(() => false), robot: -1, nextSpot: null, changed: false, outlined: false, ended: null };
			}
			break;
		case 70:
			if (w.trial) w.trial.outlined = true;
			break;
		case 71:
		case 84:
			if (w.trial) w.trial.changed = d.changed === true;
			break;
		case 73:
		case 74:
			if (w.trial && isXY(d.robot)) {
				w.trial.robot = w.trial.start.findIndex((p) => same(p, d.robot as XY));
				if (isXY(d.nextSpot)) w.trial.nextSpot = d.nextSpot;
			}
			break;
		case 78:
			if (w.trial && w.trial.robot >= 0) {
				w.trial.placed[w.trial.robot] = w.trial.start[w.trial.robot];
				w.trial.blocked[w.trial.robot] = true;
			}
			break;
		case 83:
			if (w.trial && w.trial.robot >= 0 && isXY(d.nextSpot)) w.trial.placed[w.trial.robot] = d.nextSpot;
			break;
		case 86:
		case 87:
			if (w.trial) {
				w.trial.ended = s.line;
				if (s.line === 87) w.tried.push(w.trial.placed.map((p, i) => p ?? w.trial!.start[i]));
			}
			break;
		case 58:
			w.trial = null;
			w.ghosts = w.ghosts.filter((g) => g.region !== region);
			if (Array.isArray(d['state.robots'])) w.shown[region] = align(w.shown[region] ?? [], xys(d['state.robots']));
			w.moves[region] = num(d.move) ?? w.moves[region];
			w.popped[region] = w.popped[region] ? { ...w.popped[region]!, home: num(d.home) ?? w.popped[region]!.home } : null;
			if ('stopDistance' in d) {
				w.stopDistance[region] = num(d.stopDistance);
				w.home.add(region);
			}
			break;
	}
}

/**
 * `next` reordered so each robot keeps the place in the list of the robot nearest it in `prev`, so a
 * renderer that draws robot `i` as one sprite sees each robot glide its own way, never swap with another.
 */
export function align(prev: readonly XY[], next: readonly XY[]): XY[] {
	if (prev.length !== next.length) return next.slice();
	const pairs: { i: number; j: number; d: number }[] = [];
	prev.forEach((p, i) => next.forEach((q, j) => pairs.push({ i, j, d: Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) })));
	pairs.sort((a, b) => a.d - b.d || a.i - b.i || a.j - b.j);
	const out: (XY | undefined)[] = prev.map(() => undefined);
	const taken = new Set<number>();
	for (const { i, j } of pairs) {
		if (out[i] || taken.has(j)) continue;
		out[i] = next[j];
		taken.add(j);
	}
	return out as XY[];
}

/** The hatches of a region, from its rows. */
export function hatchesOf(r: Region): XY[] {
	const out: XY[] = [];
	r.rows?.forEach((row, y) => [...row].forEach((ch, x) => ch === 'S' && out.push([x, y])));
	return out;
}
