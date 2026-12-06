import { orient } from '#lib/replay/index.js';
import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 6's airfield as a pure fold of the trace: where every lamp is at every step. A lamp is in the
 * heap (the tangle), on a depth band (part 1), in a socket of the lattice (part 2), or not on the field
 * at all. Positions are worked out from that by `layout`, in world cells, so the same fold serves every
 * stage size.
 *
 * Lamps are known by their key: the lamp's number on the example, and on the developer's input the two
 * letter code the traced copy gives it (the order it first came up in the manual), never a number.
 */

export type Pose = orient.Pose;

export const NONE = 0;
export const HEAP = 1;
export const BAND = 2;
export const GRID = 3;

export interface FieldState {
	/** Per lamp: NONE, HEAP, BAND or GRID, and its band and seat, or its socket (x, y). */
	kind: Uint8Array;
	a: Int16Array;
	b: Int16Array;
	/** Per lamp on a band: the lamp it was pulled out along the wire from (line 46), or -1. */
	from: Int16Array;
	/** Seats filled per depth band. */
	fill: number[];
	/** How many of `Model.edges` the manual has named so far in this parse. */
	wires: number;
	/** The lattice's pose on the field, in the code's coordinates. */
	pose: Pose;
	/** The lamp the code holds now, or -1. */
	focus: number;
	/** The socket frame is on the tarmac. */
	sockets: boolean;
	/** The marker pads are struck. */
	pads: boolean;
	/** Lamps 1, 2 and 3, once the code found them in the grid (line 91). */
	markers: number[];
	/** The socket the code looks at (`here`, or the edge column's next socket), or null. */
	cursor: { x: number; y: number } | null;
	/** The orientation card the code tries now (93, 94), and the winner (103 on). */
	card: number;
	winner: number;
}

export interface Candidate {
	pose: Pose;
	turn: number;
	mirror: boolean;
	name: string;
	/** What line 94 found: each anchor checked in turn, `all` stopping at the first miss. */
	checks: boolean[] | null;
}

export interface Model {
	n: number;
	size: number;
	keys: string[];
	index: Map<string, number>;
	/** Every wire once, in the order the manual names them. */
	edges: [number, number][];
	/** Each lamp's wires, by lamp. */
	neighbours: number[][];
	states: FieldState[];
	anchors: { light: number; x: number; y: number }[];
	target: number | null;
	/** Where lamps 1, 2 and 3 lie in the grid the code built, in grid coordinates. */
	finds: { light: number; x: number; y: number }[];
	candidates: Candidate[];
	/** The deepest band (part 1's result). */
	deepest: number;
}

/** Two letter lamp codes, as `code` in the traced copy writes them. */
const CODE = 2;

const pairs = (s: string): string[] => {
	const out: string[] = [];
	for (let i = 0; i + CODE <= s.length; i += CODE) out.push(s.slice(i, i + CODE));
	return out;
};

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

const asKeys = (v: unknown): string[] => (typeof v === 'string' ? pairs(v) : Array.isArray(v) ? v.map(String) : []);

const point = (v: unknown): { x: number; y: number } | null => {
	if (!v || typeof v !== 'object') return null;
	const p = v as Record<string, unknown>;
	return typeof p.x === 'number' && typeof p.y === 'number' ? { x: p.x, y: p.y } : null;
};

const ORIGIN: Pose = { orientation: orient.IDENTITY, offset: { x: 0, y: 0 } };

function poseOf(d: Record<string, unknown>): Pose {
	const turn = Number(d.turn ?? 0);
	const mirror = d.mirror === true;
	return { orientation: orient.orientation(turn, mirror), offset: point(d.transform) ?? { x: 0, y: 0 } };
}

const cache = new WeakMap<readonly StageStep[], Model>();

/** The fold over a whole joined run, computed once per run. */
export function model(steps: readonly StageStep[]): Model {
	const hit = cache.get(steps);
	if (hit) return hit;
	const m = build(steps);
	cache.set(steps, m);
	return m;
}

function build(steps: readonly StageStep[]): Model {
	// First pass: every lamp and wire, in manual order (the first parse names them all).
	const keys: string[] = [];
	const index = new Map<string, number>();
	const lamp = (k: string) => {
		let i = index.get(k);
		if (i === undefined) {
			i = keys.length;
			index.set(k, i);
			keys.push(k);
		}
		return i;
	};
	const edges: [number, number][] = [];
	const seen = new Set<string>();
	/** Per parse step: the lamps and wire count after it. */
	const wire = (a: number, b: number) => {
		const k = a < b ? `${a} ${b}` : `${b} ${a}`;
		if (seen.has(k)) return;
		seen.add(k);
		edges.push([a, b]);
	};
	let size = 0;
	const anchors: Model['anchors'] = [];
	let target: number | null = null;
	const finds: Model['finds'] = [];
	const candidates: Candidate[] = [];
	for (const s of steps) {
		const d = s.data ?? {};
		if (s.line === 29 && s.part === 1) {
			if (typeof d.edges === 'string') {
				const codes = pairs(d.edges);
				for (let i = 0; i + 1 < codes.length; i += 2) wire(lamp(codes[i]), lamp(codes[i + 1]));
			} else if (d.source != null) {
				const src = lamp(String(d.source));
				for (const t of asKeys(d.targets)) wire(src, lamp(t));
			}
		}
		if (s.line === 54 && typeof d.size === 'number') size = d.size;
		if ((s.line === 83 || s.line === 84) && Array.isArray(d.anchors)) {
			for (const a of d.anchors as number[][]) anchors.push({ light: a[0], x: a[1], y: a[2] });
			target = typeof d.target === 'number' ? d.target : null;
		}
		if (s.line === 91 && Array.isArray(d.finds)) for (const f of d.finds as number[][]) finds.push({ light: f[0], x: f[1], y: f[2] });
		if (s.line === 93) candidates.push({ pose: poseOf(d), turn: Number(d.turn), mirror: d.mirror === true, name: String(d.orientation ?? ''), checks: null });
		if (s.line === 94) {
			const c = candidates[Number(d.index)];
			if (c) c.checks = Array.isArray(d.checks) ? (d.checks as boolean[]) : null;
		}
	}
	const n = keys.length;
	if (!size) size = Math.round(Math.sqrt(n));
	const neighbours: number[][] = Array.from({ length: n }, () => []);
	for (const [a, b] of edges) {
		neighbours[a].push(b);
		neighbours[b].push(a);
	}

	// Second pass: the fold.
	const bands = Math.ceil(size / 2);
	let st: FieldState = {
		kind: new Uint8Array(n),
		a: new Int16Array(n),
		b: new Int16Array(n),
		from: new Int16Array(n).fill(-1),
		fill: new Array(bands).fill(0),
		wires: 0,
		pose: ORIGIN,
		focus: -1,
		sockets: false,
		pads: false,
		markers: [],
		cursor: null,
		card: -1,
		winner: -1
	};
	const states: FieldState[] = [];
	let lastNext = -1;
	let lastTried = -1;
	let edgeY = 0;
	let here: { x: number; y: number } | null = null;
	let deepest = 0;
	const clone = (s: FieldState): FieldState => ({ ...s, kind: s.kind.slice(), a: s.a.slice(), b: s.b.slice(), from: s.from.slice(), fill: s.fill.slice(), markers: s.markers.slice() });
	const toHeap = (i: number) => {
		if (i >= 0 && st.kind[i] === NONE) st.kind[i] = HEAP;
	};
	const toBand = (i: number, depth: number) => {
		if (i < 0) return;
		st.kind[i] = BAND;
		st.a[i] = depth;
		st.b[i] = st.fill[depth]++;
		deepest = Math.max(deepest, depth);
	};
	const toGrid = (i: number, x: number, y: number) => {
		if (i < 0) return;
		st.kind[i] = GRID;
		st.a[i] = x;
		st.b[i] = y;
	};
	const id = (v: unknown) => (v == null ? -1 : (index.get(String(v)) ?? -1));
	/** The wires named so far: every wire whose both lamps are on the field, in manual order. */
	const wiresUpTo = () => {
		let k = 0;
		while (k < edges.length && st.kind[edges[k][0]] !== NONE && st.kind[edges[k][1]] !== NONE) k++;
		return k;
	};

	steps.forEach((s, i) => {
		const d = s.data ?? {};
		const prev = i > 0 ? steps[i - 1] : null;
		st = clone(st);
		if (prev && prev.part !== s.part) {
			st.focus = -1;
			st.cursor = null;
		}
		switch (s.line) {
			case 29:
				if (typeof d.edges === 'string') {
					for (const k of pairs(d.edges)) toHeap(id(k));
					st.wires = wiresUpTo();
				} else if ('links.size' in d) {
					// The second parse of an example: one step a line, its lamps and wires dropping in at once.
					toHeap(id(d.source));
					for (const t of asKeys(d.targets)) toHeap(id(t));
					st.wires = wiresUpTo();
				}
				break;
			case 30:
				// The source and its targets drop into the heap, their wires with them.
				if (prev?.line === 29) {
					toHeap(id(prev.data?.source));
					for (const t of asKeys(prev.data?.targets)) toHeap(id(t));
					st.wires = wiresUpTo();
				}
				break;
			case 40:
				if (typeof d.edge === 'string') for (const k of pairs(d.edge)) toBand(id(k), 0);
				else {
					st.focus = id(d.lamp);
					if (Number(d['links.getValue(it).size']) < 4) toBand(st.focus, 0);
				}
				break;
			case 41:
				st.focus = -1;
				break;
			case 43:
				if (typeof d.added === 'string') {
					st.focus = -1;
					// Three letters a lamp: its code, then its depth as one letter.
					for (let k = 0; k + 3 <= d.added.length; k += 3) toBand(id(d.added.slice(k, k + 2)), LETTERS.indexOf(d.added[k + 2]));
				} else st.focus = id(d.lamp);
				break;
			case 44:
				lastNext = id(d.lamp);
				break;
			case 46:
				toBand(lastNext, Number(d['depth[next]']));
				if (lastNext >= 0) st.from[lastNext] = st.focus;
				break;
			case 50:
				st.focus = id(d.lamp);
				break;
			case 83:
			case 84:
				// Part 2 is a new call: the bands switch off and the tarmac is dark again.
				st.kind.fill(NONE);
				st.from.fill(-1);
				st.fill.fill(0);
				st.wires = 0;
				st.focus = -1;
				st.pads = true;
				break;
			case 55:
				st.sockets = true;
				break;
			case 60:
				if ('grid[0, 0]' in d) {
					toGrid(lastTried, 0, 0);
					st.focus = -1;
				} else {
					lastTried = id(d.lamp);
					st.focus = lastTried;
				}
				st.cursor = { x: 0, y: 0 };
				edgeY = 1;
				break;
			case 61:
				st.cursor = { x: 0, y: Number(d.y) };
				break;
			case 62:
				if (typeof d.cells === 'string') {
					for (const k of pairs(d.cells)) toGrid(id(k), 0, edgeY++);
					st.cursor = { x: 0, y: edgeY - 1 };
				} else {
					toGrid(id(d.lamp), 0, Number(d.y));
					edgeY = Number(d.y) + 1;
				}
				st.focus = -1;
				break;
			case 65:
				if (typeof d.cells === 'string') {
					// A chunk of whole columns, the last of them column x, each filled top to bottom.
					const x = Number(d.x);
					const codes = pairs(d.cells);
					const first = x - Math.ceil(codes.length / size) + 1;
					codes.forEach((k, j) => toGrid(id(k), first + Math.floor(j / size), j % size));
					st.cursor = { x, y: size - 1 };
				} else st.cursor = { x: Number(d.x), y: 0 };
				break;
			case 67:
				here = point(d.here);
				st.cursor = here;
				break;
			case 70:
				if (typeof d.cells === 'string') {
					const x = Number(d.x);
					pairs(d.cells).forEach((k, j) => toGrid(id(k), x, Number(d.from) + j));
					st.cursor = { x, y: size - 1 };
				} else if (here) toGrid(id(d.lamp), here.x, here.y);
				break;
			case 73:
				st.cursor = null;
				break;
			case 91:
				st.markers = finds.map((f) => lampAt(st, f.x, f.y));
				// `firstPosition` is where lamp 1 must lie: the sheet slides there along the guide, unturned
				// (as the first card lays it), so every try then turns it in place beside the pads.
				if (candidates[0]) st.pose = candidates[0].pose;
				break;
			case 93:
				st.card = Number(d.index);
				break;
			case 94:
				st.card = Number(d.index);
				st.pose = poseOf(d);
				break;
			case 103:
				st.card = Number(d.index);
				st.winner = Number(d.index);
				st.pose = poseOf(d);
				{
					const at = point(d.at);
					st.focus = at ? lampAt(st, at.x, at.y) : -1;
				}
				break;
		}
		states.push(st);
	});
	return { n, size, keys, index, edges, neighbours, states, anchors, target, finds, candidates, deepest };
}

/** The lamp in socket (x, y), or -1. */
export function lampAt(st: FieldState, x: number, y: number): number {
	for (let i = 0; i < st.kind.length; i++) if (st.kind[i] === GRID && st.a[i] === x && st.b[i] === y) return i;
	return -1;
}

/** A small seeded shuffle, so the heap is the same knot on every seek. */
function shuffle(n: number, seed: number): Int32Array {
	const out = new Int32Array(n);
	for (let i = 0; i < n; i++) out[i] = i;
	let s = seed >>> 0 || 1;
	for (let i = n - 1; i > 0; i--) {
		s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
		const j = s % (i + 1);
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** World geometry for one stage shape: where the heap, the bands, the lattice and the pads stand, in cells. */
export interface Layout {
	/** Cells between two neighbouring lamps of the lattice. */
	gap: number;
	/** The heap's centre and radius. */
	heap: { x: number; y: number; r: number };
	spot: (i: number) => { x: number; y: number };
	/** Inclusive world bounds, padded to the stage's shape. */
	bounds: { minX: number; minY: number; maxX: number; maxY: number };
	/** Rectangles the camera frames (world cells): x, y, w, h. */
	frame: Record<'part1' | 'build' | 'pads' | 'aim' | 'deal' | 'orient', Box>;
	/** The frame for the grid lying in `pose`, with the pads: the camera follows the sheet over the field. */
	sheet: (pose: Pose) => Box;
	/** Where the depth tags stand, right of the lattice (world x), one beside each band's top row. */
	rulerX: number;
	/** Half a pad's side, in cells: a lamp's socket on the example, a landing square a few lamps wide on the developer's input. */
	padR: number;
	/** The box round the pads' centres, in world cells. */
	padBox: Box;
}

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

const union = (...boxes: Box[]): Box => {
	const x0 = Math.min(...boxes.map((b) => b.x));
	const y0 = Math.min(...boxes.map((b) => b.y));
	const x1 = Math.max(...boxes.map((b) => b.x + b.w));
	const y1 = Math.max(...boxes.map((b) => b.y + b.h));
	return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** The box round two boxes. */
export const hull = (a: Box, b: Box): Box => union(a, b);

export const pad = (b: Box, m: number): Box => ({ x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m });

/**
 * The grid chapter's frame, with room past the lattice's far side so its last row (heap above) or
 * column (heap left), where the cursor works, stands inside the middle 60% of the view, never in the
 * outer fifth.
 */
const inner = (b: Box, tall: boolean, side: number): Box =>
	tall ? { ...b, h: Math.max(b.h, (side - b.y) / 0.78) } : { ...b, w: Math.max(b.w, (side - b.x) / 0.78) };

/** A box grown about its centre to an aspect (width over height). */
const toAspect = (b: Box, aspect: number): Box => {
	if (b.w / b.h < aspect) {
		const w = b.h * aspect;
		return { ...b, x: b.x - (w - b.w) / 2, w };
	}
	const h = b.w / aspect;
	return { ...b, y: b.y - (h - b.h) / 2, h };
};

/** The square a pose lays the size by size lattice on, in world cells. */
export function poseBox(pose: Pose, size: number, gap: number): Box {
	const pts = [
		{ x: 0, y: 0 },
		{ x: size - 1, y: 0 },
		{ x: 0, y: size - 1 },
		{ x: size - 1, y: size - 1 }
	].map((p) => orient.place(pose, p));
	const xs = pts.map((p) => p.x * gap);
	const ys = pts.map((p) => p.y * gap);
	return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

/** The screen room, in px, the depth tag column always keeps right of the lattice: a folded tag (`20`) and its gap. */
export const TAG_ROOM = 22;
/** The same for a whole tag, `depth 20`, on a wide stage. */
export const TAG_ROOM_FULL = 46;
/** The screen room, in px, past a pad's edge for its tag and, beyond it, the target's tag. */
export const PAD_ROOM = 40;

/**
 * `cap` is the largest whole px cell the board may take: a board that already showed smaller cells
 * keeps them and grows by more cells instead (see `Field`), so a refit never jumps the picture.
 */
export function layout(m: Model, mine: boolean, narrow: boolean, aspect: number, body: { w: number; h: number } = { w: 0, h: 0 }, cap = Infinity): Layout {
	const gap = mine ? 2 : 3;
	const side = (m.size - 1) * gap;
	// The heap: a sunflower of spots, as dense as the lamps allow, each lamp on a seeded spot.
	const r = mine ? Math.sqrt(m.n / 0.55 / Math.PI) : gap * 1.7;
	const away = r + gap * (mine ? 4 : 1.4);
	// The heap stands beside the lattice in a wide box and above it in a tall one; a phone's field box
	// is often wider than tall, so the box's shape decides, not the screen's.
	const tall = aspect < 1 || (narrow && aspect < 1.1);
	const heap = tall ? { x: side / 2, y: -away, r } : { x: -away, y: side / 2, r };
	const order = shuffle(Math.max(1, m.n), mine ? 6 : 2026);
	const golden = Math.PI * (3 - Math.sqrt(5));
	const spot = (i: number) => {
		// The example seeds its spot from the lamp's number, the developer's input from its arrival.
		const j = order[mine ? i : (Number(m.keys[i]) - 1 + m.n) % m.n] ?? i;
		const rr = r * Math.sqrt((j + 0.5) / m.n);
		const th = j * golden;
		return { x: heap.x + rr * Math.cos(th), y: heap.y + rr * Math.sin(th) };
	};
	const heapBox: Box = { x: heap.x - r, y: heap.y - r, w: 2 * r, h: 2 * r };
	const lattice: Box = { x: 0, y: 0, w: side, h: side };
	const pads: Box[] = m.anchors.map((a) => ({ x: a.x * gap, y: a.y * gap, w: 0, h: 0 }));
	const padBox = pads.length ? union(...pads) : lattice;
	const cands = m.candidates.length ? union(...m.candidates.map((c) => poseBox(c.pose, m.size, gap))) : lattice;
	// The example's lamps carry numbers, so its frames sit close round them.
	const margin = mine ? gap * 2 : gap;
	const padR = mine ? 2.6 : gap * 0.55;
	const cand0 = m.candidates.length ? poseBox(m.candidates[0].pose, m.size, gap) : lattice;
	// The depth tags stand in a column right of the lattice: part 1's frame keeps room for them.
	const rulerX = side + gap * 0.7;
	/**
	 * The tags are text of a fixed size in px, so the room they need in cells depends on how big a cell
	 * is on screen in the frame that shows them, which depends on the room: a few rounds of the same fit
	 * `Field` makes (whole px cells times the camera's zoom) settle it. The depth column keeps room for a
	 * folded tag; the pads keep room on every side for their tags and the target's, so none is cut.
	 */
	let ruler: Box = { x: side, y: 0, w: gap * (mine ? 5 : 1.8), h: 0 };
	const padArea = pad(padBox, gap * 1.6);
	if (body.w > 0 && body.h > 0) {
		for (let k = 0; k < 6; k++) {
			const all = toAspect(pad(union(heapBox, lattice, ruler, padArea, cands), margin * 1.5), aspect);
			const W = Math.ceil(all.x + all.w) - Math.floor(all.x) + 1;
			const H = Math.ceil(all.y + all.h) - Math.floor(all.y) + 1;
			const cell = Math.max(1, Math.min(40, Math.floor(Math.min(body.w / W, body.h / H))));
			const pxOf = (f: Box) => cell * Math.max(1, Math.min(W / f.w, H / f.h));
			// A wide stage keeps room for the whole tag (`depth 20`), a phone for the number alone.
			const room = body.w >= 400 ? TAG_ROOM_FULL : TAG_ROOM;
			ruler = { ...ruler, w: Math.max(ruler.w, gap * 0.7 + room / pxOf(pad(union(heapBox, lattice, ruler), margin))) };
		}
	}
	/**
	 * Two things framed together only while that keeps them close (the example's pads lie some twenty
	 * lattice widths away, where its numbered bulbs would shrink to specks); else the second alone, and
	 * the camera glides between them.
	 */
	const near = (a: Box, b: Box): Box => {
		const u = union(a, b);
		return Math.max(u.w, u.h) <= 2.2 * Math.max(a.w, a.h, b.w, b.h, gap * 4) ? u : b;
	};
	const frame = {
		part1: pad(union(heapBox, lattice, ruler), margin),
		build: inner(pad(union(heapBox, lattice), margin), tall, side),
		pads: pad(near(lattice, padArea), margin),
		// The sheet slides from the origin to the pads: the frame holds both ends, so it never leaves view.
		aim: pad(union(lattice, padArea, cand0), margin),
		deal: pad(union(padArea, cands), margin),
		/**
		 * The example's tries, close up: every pose the cards lay the grid in, with the pads, and a bulb's
		 * half and a little air round them. The pads lie inside the poses' reach, so one still frame holds
		 * the grid in every try with its numbers readable; `Field` adds the room the pad tags take.
		 */
		orient: pad(union(cands, padBox), gap * 0.36)
	};
	const sheet = (pose: Pose): Box => pad(union(poseBox(pose, m.size, gap), padArea), margin);
	let all = toAspect(pad(union(heapBox, lattice, ruler, padArea, cands), margin * 1.5), aspect);
	// A fifth more board on every side than any frame needs: the camera then never stands against the
	// board's edge (where it is held to the board's centre and size), so a refit of the board, which
	// moves its centre, never moves the picture.
	all = { x: all.x - all.w * 0.2, y: all.y - all.h * 0.2, w: all.w * 1.4, h: all.h * 1.4 };
	if (body.w > 0 && body.h > 0) {
		// `Grid2D` draws whole px cells: a board of 141 cells in a 280 px box gets 1 px cells and fills
		// half of it. Grown to the box's width in whole cells, the board fills the box and the camera's
		// zoom gives the cells their size.
		const cell = Math.max(1, Math.min(40, cap, Math.floor(Math.min(body.w / all.w, body.h / all.h))));
		// A few cells short: the bounds round out to whole cells on both sides and count both ends, and
		// a board that needs the box's last px drops to the smaller cells when the box is a hair smaller.
		const w = Math.max(all.w, Math.floor(body.w / cell) - 4);
		const h = Math.max(all.h, Math.floor(body.h / cell) - 4);
		all = { x: all.x - (w - all.w) / 2, y: all.y - (h - all.h) / 2, w, h };
	}
	const bounds = { minX: Math.floor(all.x), minY: Math.floor(all.y), maxX: Math.ceil(all.x + all.w), maxY: Math.ceil(all.y + all.h) };
	return { gap, heap, spot, bounds, frame, sheet, rulerX, padR, padBox };
}

/** Where seat `k` of depth band `d` stands on the size by size square, in grid coordinates: round the square from its top left corner. */
export function seat(size: number, d: number, k: number): { x: number; y: number } {
	const L = size - 1 - 2 * d;
	if (L <= 0) return { x: d, y: d };
	const side = Math.floor(k / L) % 4;
	const o = k % L;
	switch (side) {
		case 0:
			return { x: d + o, y: d };
		case 1:
			return { x: d + L, y: d + o };
		case 2:
			return { x: d + L - o, y: d + L };
		default:
			return { x: d, y: d + L - o };
	}
}

/** Where lamp `i` rests in state `st`, in world cells, or null when it is off the field. */
export function restAt(m: Model, lay: Layout, st: FieldState, i: number): { x: number; y: number } | null {
	switch (st.kind[i]) {
		case HEAP:
			return lay.spot(i);
		case BAND: {
			const p = seat(m.size, st.a[i], st.b[i]);
			return { x: p.x * lay.gap, y: p.y * lay.gap };
		}
		case GRID: {
			const p = orient.place(st.pose, { x: st.a[i], y: st.b[i] });
			return { x: p.x * lay.gap, y: p.y * lay.gap };
		}
		default:
			return null;
	}
}

/** The cool ramp a depth band takes, outside in: deep, cool, mid, ice. */
export function bandTone(d: number, deepest: number): string {
	const ramp = ['--cool-c', '--cool-a', '--cool-mid', '--cool-b'];
	if (deepest <= 0) return ramp[0];
	return ramp[Math.min(3, Math.round((d / deepest) * 3))];
}
